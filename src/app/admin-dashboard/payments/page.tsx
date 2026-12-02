"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatDateTime, formatPriceBDT } from "@/lib/format";
import { AdminHeader, DownloadIcon, StatusPill } from "../AdminHeader";
import { EmptyRow, Modal, btn } from "../AdminShell";
import { ChartCard, DonutChart, AreaChart, CHART } from "../Charts";
import {
  CardIcon,
  ClockIcon,
  PreviewNotice,
  SearchBox,
  SelectBox,
  StatCard,
  TableCard,
  Tabs,
  td,
  th,
  theadRow,
  ClientOnly,
  NoData,
} from "../DemoKit";
import { WalletIcon, ReturnIcon } from "@/components/icons";

type Method = "bkash" | "nagad" | "rocket" | "sslcommerz" | "cod";
type TxStatus = "success" | "pending" | "failed" | "refunded";
type Tx = {
  id: string;
  order: string;
  customer: string;
  phone: string;
  method: Method;
  amount: number;
  fee: number;
  status: TxStatus;
  trxId: string;
  at: string;
};

const METHOD: Record<Method, { label: string; color: string }> = {
  bkash: { label: "bKash", color: "#e2136e" },
  nagad: { label: "Nagad", color: "#f7941d" },
  rocket: { label: "Rocket", color: "#8c3494" },
  sslcommerz: { label: "Card / SSLCommerz", color: "#2563eb" },
  cod: { label: "Cash on Delivery", color: "#0d9488" },
};

const TONE: Record<TxStatus, "success" | "warning" | "danger" | "accent"> = {
  success: "success",
  pending: "warning",
  failed: "danger",
  refunded: "accent",
};

// Filled from GET /admin/payments once that endpoint exists.
const TXS: Tx[] = [];
const TREND: { date: string; value: number }[] = [];

function PaymentsPageBody() {
  const [tab, setTab] = useState<"all" | TxStatus>("all");
  const [method, setMethod] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Tx | null>(null);

  const rows = useMemo(
    () =>
      TXS.filter(
        (t) =>
          (tab === "all" || t.status === tab) &&
          (method === "all" || t.method === method) &&
          (!q || `${t.id} ${t.order} ${t.customer} ${t.phone} ${t.trxId}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [tab, method, q]
  );

  const sum = (f: (t: Tx) => boolean) => TXS.filter(f).reduce((s, t) => s + t.amount, 0);
  const byMethod = (Object.keys(METHOD) as Method[]).map((m) => ({
    label: METHOD[m].label,
    value: sum((t) => t.method === m && t.status === "success"),
    color: METHOD[m].color,
    display: formatPriceBDT(sum((t) => t.method === m && t.status === "success")),
  }));
  const count = (s: TxStatus) => TXS.filter((t) => t.status === s).length;

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Payments" }]}
        title="Payments & Transactions"
        description="Every payment attempt across bKash, Nagad, Rocket, cards and cash on delivery."
        actions={
          <button className={btn.secondary}>
            <DownloadIcon /> Export CSV
          </button>
        }
      />
      <PreviewNotice what="payment transactions" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Collected" value={formatPriceBDT(sum((t) => t.status === "success"))} sub={`${count("success")} successful payments`} />
        <StatCard tone="amber" icon={<ClockIcon />} label="Pending" value={formatPriceBDT(sum((t) => t.status === "pending"))} sub={`${count("pending")} awaiting confirmation`} />
        <StatCard tone="pink" icon={<CardIcon />} label="Failed" value={String(count("failed"))} sub="payment attempts" />
        <StatCard tone="violet" icon={<ReturnIcon className="h-4 w-4" />} label="Refunded" value={formatPriceBDT(sum((t) => t.status === "refunded"))} sub="sent back to customers" href="/admin-dashboard/returns" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard title="Daily collections" subtitle="Last 14 days (৳)">
          <AreaChart data={TREND} label="Collected" color={CHART.teal} />
        </ChartCard>
        <ChartCard title="By payment method" subtitle="Successful payments" accent="from-pink-500 to-amber-400">
          {byMethod.some((p) => p.value > 0) ? (
            <DonutChart parts={byMethod.filter((p) => p.value > 0)} centerLabel="Total" centerValue={formatPriceBDT(sum((t) => t.status === "success"))} />
          ) : (
            <NoData>No payments yet.</NoData>
          )}
        </ChartCard>
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "all", label: "All", count: TXS.length },
            { value: "success", label: "Successful", count: count("success") },
            { value: "pending", label: "Pending", count: count("pending") },
            { value: "failed", label: "Failed", count: count("failed") },
            { value: "refunded", label: "Refunded", count: count("refunded") },
          ]}
        />
        <TableCard
          toolbar={
            <>
              <SearchBox value={q} onChange={setQ} placeholder="Transaction, order, phone, TrxID…" />
              <SelectBox
                label="Payment method"
                value={method}
                onChange={setMethod}
                options={[{ value: "all", label: "All methods" }, ...(Object.keys(METHOD) as Method[]).map((m) => ({ value: m, label: METHOD[m].label }))]}
              />
            </>
          }
        >
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className={theadRow}>
                <th className={th}>Transaction</th>
                <th className={th}>Order</th>
                <th className={th}>Customer</th>
                <th className={th}>Method</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={th}>Status</th>
                <th className={th}>Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((t) => (
                <tr key={t.id} onClick={() => setOpen(t)} className="cursor-pointer hover:bg-slate-50">
                  <td className={td}>
                    <div className="font-bold text-slate-900">{t.id}</div>
                    <div className="font-mono text-[11px] text-slate-500">{t.trxId}</div>
                  </td>
                  <td className={td}>
                    <Link href={`/admin-dashboard/orders?search=${t.order}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-brand-dark hover:underline">
                      {t.order}
                    </Link>
                  </td>
                  <td className={td}>
                    <div className="font-semibold text-slate-800">{t.customer}</div>
                    <div className="text-xs text-slate-500">{t.phone}</div>
                  </td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: METHOD[t.method].color }} />
                      {METHOD[t.method].label}
                    </span>
                  </td>
                  <td className={`${td} text-right font-black text-slate-900`}>{formatPriceBDT(t.amount)}</td>
                  <td className={td}>
                    <StatusPill tone={TONE[t.status]}>{t.status}</StatusPill>
                  </td>
                  <td className={`${td} text-xs text-slate-500`}>{formatDateTime(t.at)}</td>
                </tr>
              ))}
              {!rows.length && <EmptyRow colSpan={7}>No transactions match these filters.</EmptyRow>}
            </tbody>
          </table>
        </TableCard>
      </div>

      {open && (
        <Modal title={`Transaction ${open.id}`} onClose={() => setOpen(null)}>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Order", open.order],
              ["Customer", open.customer],
              ["Phone", open.phone],
              ["Method", METHOD[open.method].label],
              ["Gateway TrxID", open.trxId],
              ["Date", formatDateTime(open.at)],
              ["Amount", formatPriceBDT(open.amount)],
              ["Gateway fee", formatPriceBDT(open.fee)],
              ["Net received", formatPriceBDT(open.amount - open.fee)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{k}</dt>
                <dd className="mt-0.5 font-bold text-slate-900">{v}</dd>
              </div>
            ))}
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</dt>
              <dd className="mt-1">
                <StatusPill tone={TONE[open.status]}>{open.status}</StatusPill>
              </dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {open.status === "pending" && <button className={btn.secondary}>Verify with gateway</button>}
            {open.status === "success" && <button className={btn.danger}>Issue refund</button>}
            <button onClick={() => setOpen(null)} className={btn.brand}>
              Done
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  return (
    <ClientOnly>
      <PaymentsPageBody />
    </ClientOnly>
  );
}
