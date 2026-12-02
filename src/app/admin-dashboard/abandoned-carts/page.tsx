"use client";

import { useState } from "react";
import { adminAbandonedCartsApi, type AbandonedCart, type CartState } from "@/lib/api";
import { formatDateTime, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination, btn, inputCls, useAdminAction } from "../AdminShell";
import { Avatar, ClientOnly, ClockIcon, ErrorBox, SearchBox, SendIcon, StatCard, TableCard, Tabs, td, th, theadRow, useDebounced } from "../DemoKit";
import { CartIcon, CheckBadgeIcon, WalletIcon } from "@/components/icons";

const STATE: Record<CartState, { label: string; tone: "warning" | "info" | "success" | "neutral" }> = {
  open: { label: "Abandoned", tone: "warning" },
  reminded: { label: "Reminded", tone: "info" },
  recovered: { label: "Recovered", tone: "success" },
  lost: { label: "Lost", tone: "neutral" },
};

function AbandonedBody() {
  const run = useAdminAction();
  const [tab, setTab] = useState<"all" | CartState>("all");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const [remindFor, setRemindFor] = useState<AbandonedCart | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const list = useAsync(() => adminAbandonedCartsApi.list({ state: tab === "all" ? undefined : tab, search, page, limit: 20 }), [tab, search, page]);
  const counts = list.data?.counts ?? { open: 0, reminded: 0, recovered: 0, lost: 0 };
  const openValue = (list.data?.items ?? []).filter((c) => c.state === "open" || c.state === "reminded").reduce((s, c) => s + c.value, 0);
  const tried = counts.reminded + counts.recovered;

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Abandoned Carts" }]}
        title="Abandoned Carts"
        description={`Signed-in customers who left items in their cart for over ${list.data?.idleMinutes ?? 60} minutes. Send a reminder email to win them back.`}
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="amber" icon={<CartIcon className="h-4 w-4" />} label="Abandoned" value={String(counts.open)} sub="not reminded yet" />
        <StatCard tone="pink" icon={<WalletIcon className="h-4 w-4" />} label="Value at risk" value={formatPriceBDT(openValue)} sub="open + reminded, this page" />
        <StatCard tone="teal" icon={<CheckBadgeIcon className="h-4 w-4" />} label="Recovered" value={formatPriceBDT(list.data?.recoveredValue)} sub={`${counts.recovered} carts`} />
        <StatCard tone="violet" icon={<ClockIcon />} label="Recovery rate" value={tried ? `${Math.round((counts.recovered / tried) * 100)}%` : "—"} sub="of reminded carts" />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          tabs={[{ value: "all", label: "All" }, ...(Object.keys(STATE) as CartState[]).map((s) => ({ value: s, label: STATE[s].label, count: counts[s] }))]}
        />
        <TableCard
          toolbar={
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder="Customer, email, phone…"
            />
          }
          footer={
            list.data && list.data.totalPages > 1 ? (
              <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />
            ) : null
          }
        >
          {list.loading && !list.data ? (
            <Loader />
          ) : (
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Customer</th>
                  <th className={th}>Items</th>
                  <th className={`${th} text-right`}>Value</th>
                  <th className={th}>Last active</th>
                  <th className={th}>Status</th>
                  <th className={`${th} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data?.items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className={td}>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.customer} className="h-8 w-8" />
                        <div>
                          <div className="font-semibold text-slate-800">{c.customer}</div>
                          <div className="text-xs text-slate-500">{c.contact}</div>
                          {c.phone && <div className="text-xs text-slate-500">{c.phone}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={`${td} text-xs text-slate-600`}>
                      {c.items.slice(0, 3).map((i, n) => (
                        <div key={n} className="truncate">
                          {i.name} × {i.qty}
                        </div>
                      ))}
                      {c.items.length > 3 && <div className="text-slate-400">+{c.items.length - 3} more</div>}
                    </td>
                    <td className={`${td} text-right font-black text-slate-900`}>{formatPriceBDT(c.value)}</td>
                    <td className={`${td} text-xs text-slate-500`}>
                      {formatDateTime(c.lastActive)}
                      {c.reminders > 0 && <div>{c.reminders} reminder(s) · last {formatDateTime(c.lastRemindedAt)}</div>}
                    </td>
                    <td className={td}>
                      <StatusPill tone={STATE[c.state].tone}>{STATE[c.state].label}</StatusPill>
                      {c.recovered?.orderNumber && <div className="mt-1 text-xs font-bold text-brand-dark">{c.recovered.orderNumber}</div>}
                    </td>
                    <td className={`${td} text-right`}>
                      {(c.state === "open" || c.state === "reminded") && (
                        <button
                          onClick={() => {
                            setRemindFor(c);
                            setMessage("");
                          }}
                          className={btn.secondary}
                        >
                          <SendIcon /> Remind
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {list.data && !list.data.items.length && <EmptyRow colSpan={6}>No carts here.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
      </div>

      {remindFor && (
        <Modal title={`Remind ${remindFor.customer}`} onClose={() => setRemindFor(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSending(true);
              const r = await run(() => adminAbandonedCartsApi.remind(remindFor.id, message.trim() || undefined), (res) => res.message ?? "Reminder sent");
              setSending(false);
              if (r) {
                setRemindFor(null);
                void list.reload();
              }
            }}
            className="space-y-3"
          >
            <p className="text-sm text-slate-600">
              Emails <strong>{remindFor.contact ?? "the customer"}</strong> their cart ({formatPriceBDT(remindFor.value)}). One reminder per cart every 12 hours.
            </p>
            <label className="block text-xs font-bold text-slate-700">
              Extra message (optional)
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={1000} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRemindFor(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={sending} className={btn.brand}>
                {sending ? "Sending…" : "Send reminder"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function AbandonedCartsPage() {
  return (
    <ClientOnly>
      <AbandonedBody />
    </ClientOnly>
  );
}
