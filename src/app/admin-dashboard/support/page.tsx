"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { adminContactApi, type ContactPriority, type ContactSource, type ContactStatus, type ContactTicket } from "@/lib/api";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { Loader, Pagination, btn, useAdminAction } from "../AdminShell";
import { Avatar, ChatIcon, ClientOnly, ClockIcon, ErrorBox, SearchBox, SendIcon, StatCard, Tabs, useDebounced } from "../DemoKit";
import { CheckBadgeIcon, MailIcon, WhatsappIcon } from "@/components/icons";

const SOURCE: Record<ContactSource, string> = { contact_form: "Contact form", email: "Email", whatsapp: "WhatsApp", order: "Order help" };
const STATE_TONE: Record<ContactStatus, "warning" | "info" | "success"> = { open: "warning", pending: "info", resolved: "success" };
const PRIO_TONE = { low: "neutral", normal: "info", high: "danger" } as const;

function SupportBody() {
  const run = useAdminAction();
  const [tab, setTab] = useState<"all" | ContactStatus>("all");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);

  const list = useAsync(
    () => adminContactApi.list({ status: tab === "all" ? undefined : tab, search, page, limit: 20 }),
    [tab, search, page]
  );
  const detail = useAsync(() => (activeId ? adminContactApi.get(activeId) : Promise.resolve(null)), [activeId]);
  const active = detail.data ?? null;
  const counts = list.data?.counts ?? { open: 0, pending: 0, resolved: 0 };

  /** Put the updated ticket into the open conversation and refresh the inbox. */
  const applied = (t: ContactTicket | undefined) => {
    if (!t) return;
    detail.setData((cur) => (cur ? { ...cur, ...t, messages: t.messages ?? cur.messages } : t));
    void list.reload();
  };

  const patch = async (body: { status?: ContactStatus; priority?: ContactPriority }, msg: string) => {
    if (!active) return;
    const r = await run(() => adminContactApi.update(active._id, body), msg);
    applied(r?.data);
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Contact Messages" }]}
        title="Contact Messages"
        description="Messages from the storefront contact form, email, WhatsApp and order help in one inbox."
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="amber" icon={<ChatIcon />} label="Open" value={String(counts.open)} sub="need a reply" />
        <StatCard tone="sky" icon={<ClockIcon />} label="Waiting on customer" value={String(counts.pending)} />
        <StatCard tone="teal" icon={<CheckBadgeIcon className="h-4 w-4" />} label="Resolved" value={String(counts.resolved)} />
        <StatCard tone="violet" icon={<MailIcon className="h-4 w-4" />} label="All messages" value={String(counts.open + counts.pending + counts.resolved)} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[360px_1fr]">
        <div className="flex max-h-[680px] flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
          <div className="space-y-2 border-b border-slate-100 p-3">
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder="Ticket, name, email, subject…"
            />
            <Tabs
              value={tab}
              onChange={(v) => {
                setTab(v);
                setPage(1);
              }}
              tabs={[
                { value: "all", label: "All" },
                { value: "open", label: "Open", count: counts.open },
                { value: "pending", label: "Pending", count: counts.pending },
                { value: "resolved", label: "Done", count: counts.resolved },
              ]}
            />
          </div>
          <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {list.loading && !list.data && <Loader />}
            {list.data?.items.map((t) => (
              <li key={t._id}>
                <button
                  onClick={() => setActiveId(t._id)}
                  className={`flex w-full gap-3 px-4 py-3 text-left transition ${t._id === activeId ? "bg-cyan-50/70" : "hover:bg-slate-50"}`}
                >
                  <Avatar name={t.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">{t.name}</span>
                      <span className="shrink-0 text-[10px] text-slate-400">{t.ticketNumber}</span>
                    </div>
                    <div className="truncate text-xs font-semibold text-slate-700">{t.subject}</div>
                    {t.lastMessage && <div className="truncate text-[11px] text-slate-500">{t.lastMessage.text}</div>}
                    <div className="mt-1 flex gap-1.5">
                      <StatusPill tone={STATE_TONE[t.status]}>{t.status}</StatusPill>
                      {t.priority === "high" && <StatusPill tone="danger">urgent</StatusPill>}
                    </div>
                  </div>
                </button>
              </li>
            ))}
            {list.data && !list.data.items.length && <li className="p-8 text-center text-sm text-slate-500">No messages.</li>}
          </ul>
          {list.data && list.data.totalPages > 1 && (
            <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />
          )}
        </div>

        {activeId && detail.loading && !active ? (
          <div className="rounded-2xl bg-white ring-1 ring-slate-200/70">
            <Loader />
          </div>
        ) : detail.error ? (
          <ErrorBox error={detail.error} onRetry={detail.reload} />
        ) : active ? (
          <div className="flex max-h-[680px] flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-black text-slate-900">{active.subject}</h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                  <span>{active.name}</span>
                  <a href={`mailto:${active.email}`} className="hover:underline">
                    {active.email}
                  </a>
                  {active.phone && <span>{active.phone}</span>}
                  <span className="inline-flex items-center gap-1">
                    {active.source === "whatsapp" && <WhatsappIcon className="h-3 w-3" />}
                    {SOURCE[active.source]}
                  </span>
                  {active.orderNumber && <span className="font-bold text-brand-dark">{active.orderNumber}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Priority"
                  value={active.priority}
                  onChange={(e) => void patch({ priority: e.target.value as ContactPriority }, "Priority updated")}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700"
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                </select>
                <StatusPill tone={PRIO_TONE[active.priority]}>{active.priority}</StatusPill>
                {active.status !== "resolved" ? (
                  <button onClick={() => void patch({ status: "resolved" }, "Message resolved")} className={btn.secondary}>
                    Mark resolved
                  </button>
                ) : (
                  <button onClick={() => void patch({ status: "open" }, "Message reopened")} className={btn.secondary}>
                    Reopen
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-5">
              {(active.messages ?? []).map((m) => (
                <div key={m._id} className={`flex ${m.from === "staff" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.from === "staff" ? "bg-slate-900 text-white" : "bg-white text-slate-800 ring-1 ring-slate-200"}`}
                  >
                    {m.text}
                    <div className={`mt-1 text-[10px] ${m.from === "staff" ? "text-white/60" : "text-slate-400"}`}>
                      {m.byName ? `${m.byName} · ` : ""}
                      {formatDateTime(m.at)}
                      {m.from === "staff" && (m.emailed ? " · emailed" : " · not emailed")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reply.trim() || busy) return;
                setBusy(true);
                const r = await run(() => adminContactApi.reply(active._id, { message: reply.trim(), sendEmail }), (res) => res.message ?? "Reply sent");
                setBusy(false);
                if (r) {
                  setReply("");
                  applied(r.data);
                }
              }}
              className="border-t border-slate-100 p-4"
            >
              <div className="flex gap-2">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={2}
                  maxLength={5000}
                  placeholder="Write a reply…"
                  className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-brand focus:bg-white"
                />
                <button disabled={busy || !reply.trim()} className={`${btn.primary} self-end`}>
                  <SendIcon /> {busy ? "Sending…" : "Send"}
                </button>
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} className="h-4 w-4 accent-brand" />
                Email this reply to {active.email}
              </label>
            </form>
          </div>
        ) : (
          <div className="flex items-center justify-center rounded-2xl bg-white p-10 text-sm text-slate-500 ring-1 ring-slate-200/70">Select a message</div>
        )}
      </div>
    </div>
  );
}

export default function SupportPage() {
  return (
    <ClientOnly>
      <SupportBody />
    </ClientOnly>
  );
}
