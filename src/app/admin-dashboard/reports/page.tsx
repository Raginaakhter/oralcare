"use client";

import { useMemo, useState } from "react";
import { adminOrdersApi, adminReportsApi } from "@/lib/api";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, DownloadIcon, StatusPill } from "../AdminHeader";
import { Loader, btn, useAdminAction } from "../AdminShell";
import { AreaChart, BarList, CHART, ChartCard, ColumnChart } from "../Charts";
import { ChartIcon, ClientOnly, ErrorBox, FileIcon, PrinterIcon, SelectBox, StatCard, TableCard, td, th, theadRow } from "../DemoKit";
import { CartIcon, TagIcon, UserIcon, WalletIcon } from "@/components/icons";

type ReportKey = "sales" | "products" | "customers" | "tax" | "inventory";
const REPORTS: { key: ReportKey; label: string; desc: string; icon: React.ReactNode }[] = [
  { key: "sales", label: "Sales", desc: "Revenue, orders, AOV by day", icon: <WalletIcon className="h-4 w-4" /> },
  { key: "products", label: "Products", desc: "Best sellers and units sold", icon: <TagIcon className="h-4 w-4" /> },
  { key: "customers", label: "Customers", desc: "New vs returning, top buyers", icon: <UserIcon className="h-4 w-4" /> },
  { key: "tax", label: "VAT & Tax", desc: "Taxable sales and VAT collected", icon: <FileIcon /> },
  { key: "inventory", label: "Inventory", desc: "Stock alerts and value", icon: <CartIcon className="h-4 w-4" /> },
];

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
];

/** Sales and product figures come from GET /admin/orders/analytics; stock alerts from the product APIs. */
function ReportsBody() {
  const run = useAdminAction();
  const [report, setReport] = useState<ReportKey>("sales");
  const [range, setRange] = useState("30");

  const period = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - Number(range) * 86_400_000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [range]);
  const analytics = useAsync(() => adminOrdersApi.analytics(period), [period.from, period.to]);
  const customers = useAsync(() => adminReportsApi.customers({ ...period, top: 10 }), [period.from, period.to], report === "customers");
  const tax = useAsync(() => adminReportsApi.tax(period), [period.from, period.to], report === "tax");
  const inventory = useAsync(() => adminReportsApi.inventoryValue({ top: 10 }), [], report === "inventory");
  const exportType = report === "inventory" ? "inventory" : report;
  const doExport = (format: "csv" | "xlsx") => run(() => adminReportsApi.export(exportType, { ...period, format }));

  const a = analytics.data;
  const revenue = (a?.daily ?? []).map((d) => ({ date: d.date, value: d.revenue }));
  const orders = (a?.daily ?? []).map((d) => ({ date: d.date, value: d.orders }));

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Reports" }]}
        title="Reports"
        description="Sales and product reports from your real orders."
        actions={
          <>
            <SelectBox label="Date range" value={range} onChange={setRange} options={RANGES} />
            <button onClick={() => void doExport("csv")} className={btn.secondary}>
              <DownloadIcon /> CSV
            </button>
            <button onClick={() => void doExport("xlsx")} className={btn.secondary}>
              <DownloadIcon /> Excel
            </button>
            <button onClick={() => window.print()} className={btn.secondary}>
              <PrinterIcon /> Print
            </button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {REPORTS.map((r) => (
          <button
            key={r.key}
            onClick={() => setReport(r.key)}
            className={`rounded-2xl p-4 text-left ring-1 transition ${
              report === r.key ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-200/70 hover:ring-brand"
            }`}
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${report === r.key ? "bg-white/15" : "bg-slate-100"}`}>{r.icon}</span>
            <div className="mt-2 text-sm font-black">{r.label}</div>
            <div className={`text-[11px] ${report === r.key ? "text-white/70" : "text-slate-500"}`}>{r.desc}</div>
          </button>
        ))}
      </div>

      {(report === "sales" || report === "products") && analytics.loading && <Loader />}
      {(report === "sales" || report === "products") && analytics.error && (
        <p className="rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{analytics.error}</p>
      )}

      {report === "sales" && a && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Gross sales" value={formatPriceBDT(a.totals.grossRevenue)} sub={`${formatPriceBDT(a.totals.paidRevenue)} paid`} />
            <StatCard tone="violet" icon={<CartIcon className="h-4 w-4" />} label="Orders" value={a.totals.orders.toLocaleString()} />
            <StatCard tone="sky" icon={<ChartIcon />} label="Avg. order value" value={formatPriceBDT(a.totals.averageOrderValue)} />
            <StatCard tone="pink" icon={<TagIcon className="h-4 w-4" />} label="Discounts" value={formatPriceBDT(a.totals.discounts)} sub={`${formatPriceBDT(a.totals.shippingCollected)} delivery collected`} />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <ChartCard title="Revenue" subtitle="৳ per day">
              <AreaChart data={revenue} label="Revenue" color={CHART.teal} />
            </ChartCard>
            <ChartCard title="Orders" subtitle="Orders per day" accent="from-violet-500 to-indigo-500">
              <ColumnChart data={orders} label="Orders" color={CHART.violet} />
            </ChartCard>
          </div>
          <div className="mt-6">
            <TableCard>
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className={theadRow}>
                    <th className={th}>Date</th>
                    <th className={`${th} text-right`}>Orders</th>
                    <th className={`${th} text-right`}>Revenue</th>
                    <th className={`${th} text-right`}>AOV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...a.daily].reverse().map((d) => (
                    <tr key={d.date}>
                      <td className={`${td} text-slate-700`}>{new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                      <td className={`${td} text-right`}>{d.orders}</td>
                      <td className={`${td} text-right font-bold`}>{formatPriceBDT(d.revenue)}</td>
                      <td className={`${td} text-right text-slate-600`}>{d.orders ? formatPriceBDT(d.revenue / d.orders) : "—"}</td>
                    </tr>
                  ))}
                  {!a.daily.length && (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-500">
                        No orders in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </TableCard>
          </div>
        </>
      )}

      {report === "products" && a && (
        <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
          <ChartCard title="Top sellers by revenue" accent="from-sky-400 to-blue-600">
            <BarList
              rows={a.topProducts.slice(0, 6).map((p) => ({ label: p.productName, value: p.revenue, display: formatPriceBDT(p.revenue), sub: `${p.quantity} units`, color: CHART.blue }))}
              empty="No products sold in this period."
            />
          </ChartCard>
          <TableCard>
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Product</th>
                  <th className={`${th} text-right`}>Units</th>
                  <th className={`${th} text-right`}>Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {a.topProducts.map((p) => (
                  <tr key={p.productId}>
                    <td className={`${td} font-semibold text-slate-800`}>{p.productName}</td>
                    <td className={`${td} text-right`}>{p.quantity}</td>
                    <td className={`${td} text-right font-bold`}>{formatPriceBDT(p.revenue)}</td>
                  </tr>
                ))}
                {!a.topProducts.length && (
                  <tr>
                    <td colSpan={3} className="px-6 py-12 text-center text-sm text-slate-500">
                      No products sold in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </TableCard>
        </div>
      )}

      {report === "customers" && (
        <>
          {customers.loading && !customers.data && <Loader />}
          {customers.error && <ErrorBox error={customers.error} onRetry={customers.reload} />}
          {customers.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard tone="teal" icon={<UserIcon className="h-4 w-4" />} label="Buyers" value={String(customers.data.totals.buyers)} sub={`${customers.data.totals.totalCustomers} customers total`} />
                <StatCard tone="sky" icon={<UserIcon className="h-4 w-4" />} label="New buyers" value={String(customers.data.totals.newBuyers)} sub={`${customers.data.totals.newSignups} new sign-ups`} />
                <StatCard tone="violet" icon={<UserIcon className="h-4 w-4" />} label="Returning buyers" value={String(customers.data.totals.returningBuyers)} sub={`${customers.data.totals.repeatPurchaseRate}% repeat rate`} />
                <StatCard tone="pink" icon={<WalletIcon className="h-4 w-4" />} label="Avg. spend / buyer" value={formatPriceBDT(customers.data.totals.averageSpendPerBuyer)} sub={`${customers.data.totals.averageOrdersPerBuyer} orders each`} />
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.6fr]">
                <ChartCard title="Revenue: new vs returning" accent="from-sky-400 to-blue-600">
                  <BarList
                    rows={[
                      { label: "New buyers", value: customers.data.totals.revenueFromNew, display: formatPriceBDT(customers.data.totals.revenueFromNew), color: CHART.blue },
                      { label: "Returning buyers", value: customers.data.totals.revenueFromReturning, display: formatPriceBDT(customers.data.totals.revenueFromReturning), color: CHART.violet },
                    ]}
                    empty="No sales in this period."
                  />
                </ChartCard>
                <TableCard>
                  <table className="w-full min-w-[600px] text-sm">
                    <thead>
                      <tr className={theadRow}>
                        <th className={th}>Top buyer</th>
                        <th className={`${th} text-right`}>Orders</th>
                        <th className={`${th} text-right`}>Spent</th>
                        <th className={th}>Last order</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customers.data.topBuyers.map((b) => (
                        <tr key={b.customerId}>
                          <td className={td}>
                            <div className="font-semibold text-slate-800">{b.name}</div>
                            <div className="text-xs text-slate-500">{b.email ?? b.phone}</div>
                          </td>
                          <td className={`${td} text-right`}>{b.orders}</td>
                          <td className={`${td} text-right font-bold`}>{formatPriceBDT(b.spent)}</td>
                          <td className={`${td} text-xs text-slate-500`}>
                            {formatDate(b.lastOrderAt)} <StatusPill tone={b.type === "new" ? "info" : "accent"}>{b.type}</StatusPill>
                          </td>
                        </tr>
                      ))}
                      {!customers.data.topBuyers.length && (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-500">
                            No buyers in this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </TableCard>
              </div>
            </>
          )}
        </>
      )}

      {report === "tax" && (
        <>
          {tax.loading && !tax.data && <Loader />}
          {tax.error && <ErrorBox error={tax.error} onRetry={tax.reload} />}
          {tax.data && (
            <>
              {!tax.data.vatEnabled && (
                <p className="mb-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  VAT is turned off in Settings → Checkout &amp; Tax, so no VAT is counted.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard tone="slate" icon={<FileIcon />} label="Orders" value={String(tax.data.totals.orders)} />
                <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Taxable sales" value={formatPriceBDT(tax.data.totals.taxableSales)} />
                <StatCard
                  tone="pink"
                  icon={<FileIcon />}
                  label="VAT collected"
                  value={formatPriceBDT(tax.data.totals.vatCollected)}
                  sub={`${tax.data.vatRate}% · prices ${tax.data.pricesIncludeVat ? "include" : "exclude"} VAT`}
                />
                <StatCard tone="sky" icon={<ChartIcon />} label="Net sales" value={formatPriceBDT(tax.data.totals.netSales)} />
              </div>
              <div className="mt-6">
                <TableCard>
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className={theadRow}>
                        <th className={th}>Date</th>
                        <th className={`${th} text-right`}>Orders</th>
                        <th className={`${th} text-right`}>Taxable sales</th>
                        <th className={`${th} text-right`}>VAT</th>
                        <th className={`${th} text-right`}>Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...tax.data.daily].reverse().map((d) => (
                        <tr key={d.date}>
                          <td className={`${td} text-slate-700`}>{formatDate(d.date)}</td>
                          <td className={`${td} text-right`}>{d.orders}</td>
                          <td className={`${td} text-right`}>{formatPriceBDT(d.taxableSales)}</td>
                          <td className={`${td} text-right font-bold`}>{formatPriceBDT(d.vat)}</td>
                          <td className={`${td} text-right text-slate-600`}>{formatPriceBDT(d.netSales)}</td>
                        </tr>
                      ))}
                      {!tax.data.daily.length && (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">
                            No orders in this period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </TableCard>
                {tax.data.note && <p className="mt-3 text-xs text-slate-500">{tax.data.note}</p>}
              </div>
            </>
          )}
        </>
      )}

      {report === "inventory" && (
        <>
          {inventory.loading && !inventory.data && <Loader />}
          {inventory.error && <ErrorBox error={inventory.error} onRetry={inventory.reload} />}
          {inventory.data && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  tone="slate"
                  icon={<TagIcon className="h-4 w-4" />}
                  label="Stock value (cost)"
                  value={formatPriceBDT(inventory.data.totals.costValue)}
                  sub={`${inventory.data.totals.units.toLocaleString()} units · ${inventory.data.totals.products} products`}
                />
                <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Stock value (retail)" value={formatPriceBDT(inventory.data.totals.retailValue)} sub={`${formatPriceBDT(inventory.data.totals.potentialProfit)} potential profit`} />
                <StatCard tone="amber" icon={<CartIcon className="h-4 w-4" />} label="Low stock" value={String(inventory.data.totals.lowStock)} href="/admin-dashboard/inventory" />
                <StatCard tone="pink" icon={<CartIcon className="h-4 w-4" />} label="Out of stock" value={String(inventory.data.totals.outOfStock)} href="/admin-dashboard/inventory" />
              </div>
              {inventory.data.totals.productsWithoutCost > 0 && (
                <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800 ring-1 ring-amber-200">
                  {inventory.data.totals.productsWithoutCost} product(s) have no cost price, so the cost value is understated.
                </p>
              )}
              <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.6fr]">
                <ChartCard title="Stock value by category" accent="from-amber-400 to-orange-500">
                  <BarList
                    rows={inventory.data.byCategory.map((c) => ({
                      label: c.category,
                      value: c.costValue,
                      display: formatPriceBDT(c.costValue),
                      sub: `${c.units} units`,
                      color: CHART.teal,
                    }))}
                    empty="No stock."
                  />
                </ChartCard>
                <TableCard>
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className={theadRow}>
                        <th className={th}>Product</th>
                        <th className={`${th} text-right`}>Stock</th>
                        <th className={`${th} text-right`}>Cost value</th>
                        <th className={`${th} text-right`}>Retail value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inventory.data.topByValue.map((p) => (
                        <tr key={p.productId}>
                          <td className={td}>
                            <div className="font-semibold text-slate-800">{p.productName}</div>
                            <div className="text-xs text-slate-500">{[p.sku, p.category].filter(Boolean).join(" · ")}</div>
                          </td>
                          <td className={`${td} text-right`}>{p.stock}</td>
                          <td className={`${td} text-right font-bold`}>{formatPriceBDT(p.costValue)}</td>
                          <td className={`${td} text-right text-slate-600`}>{formatPriceBDT(p.retailValue)}</td>
                        </tr>
                      ))}
                      {!inventory.data.topByValue.length && (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-500">
                            No products in stock.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </TableCard>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <ClientOnly>
      <ReportsBody />
    </ClientOnly>
  );
}
