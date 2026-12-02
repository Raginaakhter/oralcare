"use client";

import { useMemo, useState } from "react";
import { formatDateTime, formatPriceBDT } from "@/lib/format";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { EmptyRow, Modal, btn, inputCls, useAdminToast } from "../AdminShell";
import { ClientOnly, NoData, PreviewNotice, SearchBox, StatCard, TableCard, Tabs, td, th, theadRow, ClockIcon } from "../DemoKit";
import { CheckBadgeIcon, ReturnIcon, TruckIcon, WalletIcon } from "@/components/icons";

type SFStatus = "not_sent" | "in_review" | "pending" | "delivered" | "partial_delivered" | "cancelled" | "hold";
type Row = { order: string; customer: string; phone: string; address: string; cod: number; consignment?: string; tracking?: string; status: SFStatus; updated: string; charge: number };

const STATUS: Record<SFStatus, { label: string; tone: "neutral" | "info" | "warning" | "success" | "accent" | "danger" }> = {
  not_sent: { label: "Not sent", tone: "neutral" },
  in_review: { label: "In review", tone: "info" },
  pending: { label: "Pending", tone: "warning" },
  delivered: { label: "Delivered", tone: "success" },
  partial_delivered: { label: "Partial delivered", tone: "accent" },
  cancelled: { label: "Cancelled / Returned", tone: "danger" },
  hold: { label: "Hold", tone: "warning" },
};


const SEED: Row[] = [];

function SteadfastBody() {
  const toast = useAdminToast();
  const [rows] = useState(SEED);
  const [tab, setTab] = useState<"all" | SFStatus>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [returnFor, setReturnFor] = useState<Row | null>(null);
  const connected = false;

  const shown = useMemo(
    () => rows.filter((r) => (tab === "all" || r.status === tab) && (!q || `${r.order} ${r.customer} ${r.phone} ${r.tracking ?? ""} ${r.consignment ?? ""}`.toLowerCase().includes(q.toLowerCase()))),
    [rows, tab, q]
  );
  const count = (s: SFStatus) => rows.filter((r) => r.status === s).length;
  const notSent = shown.filter((r) => r.status === "not_sent");
  const codPending = rows.filter((r) => ["in_review", "pending", "hold"].includes(r.status)).reduce((s, r) => s + r.cod, 0);
  const delivered = rows.filter((r) => r.status === "delivered");

  const send = (orders: string[]) => {
    if (!orders.length) return toast("Select orders that are not sent yet", "info");
    // Courier API is intentionally not connected yet.
    toast("Steadfast isn't connected yet — nothing was sent", "error");
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Steadfast Courier" }]}
        title="Steadfast Courier"
        description="Send orders to Steadfast, track consignments and reconcile COD payouts."
        actions={
          <>
            <button onClick={() => toast("Steadfast isn't connected yet — nothing was synced", "error")} className={btn.secondary}>
              ↻ Sync status
            </button>
            <button onClick={() => send(sel)} className={btn.primary}>
              <TruckIcon className="h-3.5 w-3.5" /> Send selected ({sel.length})
            </button>
          </>
        }
      />
      <PreviewNotice what="Steadfast Courier" />

      <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl bg-gradient-to-r from-teal-600 to-cyan-700 p-5 text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-xl font-black ring-1 ring-white/25">SF</div>
        <div className="flex-1">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70">Steadfast account</div>
          <div className="text-lg font-black">{connected ? "Connected" : "Not connected"}</div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold uppercase tracking-wider text-white/70">Current balance</div>
          <div className="text-2xl font-black">—</div>
        </div>
        <a href="/admin-dashboard/settings" className="rounded-full bg-white px-4 py-2 text-xs font-bold text-teal-700">
          API settings
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="slate" icon={<ClockIcon />} label="Ready to send" value={String(count("not_sent"))} sub="confirmed orders" />
        <StatCard tone="amber" icon={<TruckIcon className="h-4 w-4" />} label="With courier" value={String(count("in_review") + count("pending") + count("hold"))} sub={`${formatPriceBDT(codPending)} COD`} />
        <StatCard tone="teal" icon={<CheckBadgeIcon className="h-4 w-4" />} label="Delivered" value={String(delivered.length)} sub={`${formatPriceBDT(delivered.reduce((s, r) => s + r.cod, 0))} collected`} />
        <StatCard tone="pink" icon={<ReturnIcon className="h-4 w-4" />} label="Returned" value={String(count("cancelled"))} sub={rows.length ? `${Math.round((count("cancelled") / rows.length) * 100)}% return rate` : "return rate —"} />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[{ value: "all" as const, label: "All", count: rows.length }, ...(Object.keys(STATUS) as SFStatus[]).map((s) => ({ value: s, label: STATUS[s].label, count: count(s) }))]}
        />
        <TableCard
          toolbar={
            <>
              <SearchBox value={q} onChange={setQ} placeholder="Order, phone, consignment, tracking…" />
              {notSent.length > 0 && (
                <button onClick={() => setSel(notSent.map((r) => r.order))} className="text-xs font-bold text-brand-dark hover:underline">
                  Select all not sent ({notSent.length})
                </button>
              )}
            </>
          }
        >
          <table className="w-full min-w-[1000px] text-sm">
            <thead>
              <tr className={theadRow}>
                <th className="w-10 px-4 py-3" />
                <th className={th}>Order</th>
                <th className={th}>Recipient</th>
                <th className={`${th} text-right`}>COD</th>
                <th className={th}>Consignment</th>
                <th className={th}>Status</th>
                <th className={th}>Updated</th>
                <th className={`${th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((r) => (
                <tr key={r.order} className="hover:bg-slate-50">
                  <td className="px-4 py-4">
                    {r.status === "not_sent" && (
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.order}`}
                        checked={sel.includes(r.order)}
                        onChange={(e) => setSel((s) => (e.target.checked ? [...s, r.order] : s.filter((x) => x !== r.order)))}
                        className="h-4 w-4 accent-brand"
                      />
                    )}
                  </td>
                  <td className={`${td} font-bold text-slate-900`}>{r.order}</td>
                  <td className={td}>
                    <div className="font-semibold text-slate-800">{r.customer}</div>
                    <div className="text-xs text-slate-500">
                      {r.phone} · {r.address}
                    </div>
                  </td>
                  <td className={`${td} text-right font-bold`}>{r.cod ? formatPriceBDT(r.cod) : <span className="text-xs text-slate-400">Prepaid</span>}</td>
                  <td className={td}>
                    {r.consignment ? (
                      <>
                        <div className="font-mono text-xs font-bold text-slate-800">#{r.consignment}</div>
                        <div className="font-mono text-[11px] text-slate-500">{r.tracking}</div>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className={td}>
                    <StatusPill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</StatusPill>
                  </td>
                  <td className={`${td} text-xs text-slate-500`}>{formatDateTime(r.updated)}</td>
                  <td className={td}>
                    <div className="flex justify-end gap-1">
                      {r.status === "not_sent" ? (
                        <button onClick={() => send([r.order])} className={btn.brand}>
                          Send
                        </button>
                      ) : (
                        <>
                          {r.tracking && (
                            <button
                              onClick={() => {
                                void navigator.clipboard?.writeText(r.tracking!);
                                toast(`Tracking code ${r.tracking} copied`, "success");
                              }}
                              className={btn.secondary}
                            >
                              Copy tracking
                            </button>
                          )}
                          {r.status === "delivered" && (
                            <button onClick={() => setReturnFor(r)} className={btn.secondary}>
                              Return
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!shown.length && <EmptyRow colSpan={8}>Nothing here.</EmptyRow>}
            </tbody>
          </table>
        </TableCard>
      </div>

      <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
        <div className="flex items-center gap-2">
          <WalletIcon className="h-4 w-4 text-teal-600" />
          <h2 className="text-base font-black text-slate-900">COD payouts</h2>
        </div>
        <div className="mt-3">
          <NoData>No payouts yet.</NoData>
        </div>
      </section>

      {returnFor && (
        <Modal title={`Return request · ${returnFor.order}`} onClose={() => setReturnFor(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setReturnFor(null);
              toast("Steadfast isn't connected yet — no return request was sent", "error");
            }}
            className="space-y-3"
          >
            <p className="text-sm text-slate-600">
              Consignment <strong>#{returnFor.consignment}</strong> — {returnFor.customer}
            </p>
            <label className="block text-xs font-bold text-slate-700">
              Reason
              <textarea required rows={3} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReturnFor(null)} className={btn.secondary}>
                Cancel
              </button>
              <button className={btn.brand}>Request return</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function SteadfastPage() {
  return (
    <ClientOnly>
      <SteadfastBody />
    </ClientOnly>
  );
}
