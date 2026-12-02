"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { adminReportsApi } from "@/lib/api";
import { formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, DownloadIcon } from "../AdminHeader";
import { Loader, btn, useAdminAction } from "../AdminShell";
import { ChartIcon, ClientOnly, ErrorBox, NoData, PrinterIcon, SelectBox, StatCard } from "../DemoKit";
import { TagIcon, WalletIcon } from "@/components/icons";

type Period = "this_month" | "last_month" | "90" | "365";
const PERIODS: { value: Period; label: string }[] = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
];

function rangeOf(p: Period) {
  const now = new Date();
  if (p === "this_month") return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
  if (p === "last_month") return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1) };
  return { from: new Date(now.getTime() - Number(p) * 86_400_000), to: now };
}

const monthLabel = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString("en-US", { month: "short", year: "2-digit" });
};

function Line({ label, value, strong, negative, indent, tone }: { label: string; value: number; strong?: boolean; negative?: boolean; indent?: boolean; tone?: "good" | "bad" }) {
  return (
    <div className={`flex items-center justify-between py-2.5 ${strong ? "border-t border-slate-200 font-black text-slate-900" : "text-slate-600"} ${indent ? "pl-4 text-sm" : ""}`}>
      <span>{label}</span>
      <span className={tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-rose-600" : ""}>
        {negative && value ? "−" : value < 0 ? "−" : ""}
        {formatPriceBDT(Math.abs(value))}
      </span>
    </div>
  );
}

function ProfitLossBody() {
  const run = useAdminAction();
  const [period, setPeriod] = useState<Period>("this_month");
  const r = useMemo(() => rangeOf(period), [period]);
  const range = { from: r.from.toISOString(), to: r.to.toISOString() };
  const data = useAsync(() => adminReportsApi.profitLoss(range), [range.from, range.to]);
  const pl = data.data;
  const st = pl?.statement;
  const maxBar = pl ? Math.max(1, ...pl.monthly.map((m) => Math.max(m.revenue, Math.abs(m.netProfit)))) : 1;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Profit & Loss" }]}
        title="Profit & Loss"
        description="Sales minus cost of goods and business expenses. Cancelled, failed and returned orders are left out."
        actions={
          <>
            <SelectBox label="Period" value={period} onChange={(v) => setPeriod(v as Period)} options={PERIODS} />
            <button onClick={() => void run(() => adminReportsApi.export("profit-loss", { ...range, format: "xlsx" }))} className={btn.secondary}>
              <DownloadIcon /> Excel
            </button>
            <button onClick={() => window.print()} className={btn.secondary}>
              <PrinterIcon /> Print
            </button>
          </>
        }
      />

      {data.loading && !pl ? (
        <Loader />
      ) : data.error ? (
        <ErrorBox error={data.error} onRetry={data.reload} />
      ) : pl && st ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard tone="sky" icon={<WalletIcon className="h-4 w-4" />} label="Revenue" value={formatPriceBDT(st.totalRevenue)} sub={`${pl.orders} orders`} />
            <StatCard tone="violet" icon={<TagIcon className="h-4 w-4" />} label="Gross profit" value={formatPriceBDT(st.grossProfit)} sub={`${pl.margins.gross}% margin`} />
            <StatCard tone="pink" icon={<WalletIcon className="h-4 w-4" />} label="Expenses" value={formatPriceBDT(st.totalExpenses)} href="/admin-dashboard/expenses" />
            <StatCard tone="teal" icon={<ChartIcon />} label="Net profit" value={formatPriceBDT(st.netProfit)} sub={`${pl.margins.net}% margin`} />
          </div>

          {pl.costCoverage.unitsWithoutCost > 0 && (
            <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
              {pl.costCoverage.note ??
                `${pl.costCoverage.unitsWithoutCost} of ${pl.costCoverage.unitsSold} units sold have no cost price, so cost of goods is understated. Add cost prices on the products.`}
            </p>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <section className="rounded-3xl bg-white p-6 ring-1 ring-slate-200/70">
              <h2 className="text-base font-black text-slate-900">Statement</h2>
              <p className="text-xs text-slate-500">{PERIODS.find((p) => p.value === period)!.label}</p>
              <div className="mt-4">
                <Line label="Product sales" value={st.productSales} />
                <Line label="Discounts & coupons" value={st.discounts} negative indent />
                <Line label="Returns & refunds" value={st.refunds} negative indent />
                <Line label="Delivery charges collected" value={st.deliveryCollected} indent />
                <Line label="Total revenue" value={st.totalRevenue} strong />
                <Line label="Cost of goods sold" value={st.costOfGoodsSold} negative />
                <Line label="Gross profit" value={st.grossProfit} strong tone={st.grossProfit >= 0 ? "good" : "bad"} />
                <div className="mt-2 text-[10px] font-black uppercase tracking-wider text-slate-400">Operating expenses</div>
                {st.expenses.length ? (
                  st.expenses.map((e) => <Line key={e.category} label={e.label} value={e.amount} negative indent />)
                ) : (
                  <p className="py-2 pl-4 text-sm text-slate-400">No expenses recorded.</p>
                )}
                <Line label="Total expenses" value={st.totalExpenses} strong />
                <div
                  className={`mt-3 flex items-center justify-between rounded-2xl px-4 py-4 text-lg font-black ${st.netProfit >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}
                >
                  <span>Net profit</span>
                  <span>
                    {st.netProfit < 0 ? "−" : ""}
                    {formatPriceBDT(Math.abs(st.netProfit))}
                  </span>
                </div>
                {pl.inventoryPurchases > 0 && (
                  <p className="mt-3 text-xs text-slate-500">
                    Stock bought for resale this period: {formatPriceBDT(pl.inventoryPurchases)} (counted through cost of goods, not as an expense).
                  </p>
                )}
              </div>
            </section>

            <div className="space-y-6">
              <section className="rounded-3xl bg-white p-6 ring-1 ring-slate-200/70">
                <h3 className="text-base font-black text-slate-900">By month</h3>
                {pl.monthly.length ? (
                  <div className="mt-4 space-y-3">
                    {pl.monthly.map((m) => (
                      <div key={m.month} className="text-xs">
                        <div className="mb-1 flex justify-between">
                          <span className="font-bold text-slate-700">{monthLabel(m.month)}</span>
                          <span className={m.netProfit >= 0 ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>
                            {m.netProfit < 0 ? "−" : ""}
                            {formatPriceBDT(Math.abs(m.netProfit))} net
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100" title={`Revenue ${formatPriceBDT(m.revenue)}`}>
                          <div className="h-full rounded-full bg-sky-400" style={{ width: `${(m.revenue / maxBar) * 100}%` }} />
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" title={`Net profit ${formatPriceBDT(m.netProfit)}`}>
                          <div
                            className={`h-full rounded-full ${m.netProfit >= 0 ? "bg-emerald-500" : "bg-rose-500"}`}
                            style={{ width: `${(Math.abs(m.netProfit) / maxBar) * 100}%` }}
                          />
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {m.orders} orders · revenue {formatPriceBDT(m.revenue)} · cost {formatPriceBDT(m.cogs)} · expenses {formatPriceBDT(m.expenses)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4">
                    <NoData>No sales in this period.</NoData>
                  </div>
                )}
              </section>
              <section className="rounded-3xl bg-white p-6 text-sm text-slate-600 ring-1 ring-slate-200/70">
                <h3 className="font-black text-slate-900">How this is calculated</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                  <li>Sales, discounts, refunds and delivery income come from your orders.</li>
                  <li>Cost of goods uses the cost price saved on each order line (or the product&apos;s cost price for older orders).</li>
                  <li>
                    Expenses come from the{" "}
                    <Link href="/admin-dashboard/expenses" className="font-bold text-brand-dark hover:underline">
                      Expenses
                    </Link>{" "}
                    page.
                  </li>
                </ul>
              </section>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function ProfitLossPage() {
  return (
    <ClientOnly>
      <ProfitLossBody />
    </ClientOnly>
  );
}
