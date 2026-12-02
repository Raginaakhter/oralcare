"use client";

import { useState } from "react";
import Link from "next/link";
import { adminNotificationsApi, type AdminNotificationKind, type BroadcastAudience, type BroadcastChannel } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { Loader, Pagination, btn, inputCls, useAdminAction } from "../AdminShell";
import { BellIcon, ChatIcon, ClientOnly, ErrorBox, SendIcon, Tabs } from "../DemoKit";
import { CartIcon, MailIcon, ReturnIcon, StarIcon, TagIcon, WalletIcon } from "@/components/icons";
import { NOTIFICATIONS_CHANGED } from "../NotificationBell";

const KIND: Record<AdminNotificationKind, { label: string; icon: React.ReactNode; tone: string }> = {
  order: { label: "Orders", icon: <CartIcon className="h-4 w-4" />, tone: "bg-violet-100 text-violet-700" },
  stock: { label: "Stock", icon: <TagIcon className="h-4 w-4" />, tone: "bg-amber-100 text-amber-700" },
  review: { label: "Reviews", icon: <StarIcon className="h-4 w-4" />, tone: "bg-pink-100 text-pink-700" },
  return: { label: "Returns", icon: <ReturnIcon className="h-4 w-4" />, tone: "bg-sky-100 text-sky-700" },
  payment: { label: "Payments", icon: <WalletIcon className="h-4 w-4" />, tone: "bg-rose-100 text-rose-700" },
  support: { label: "Support", icon: <ChatIcon />, tone: "bg-teal-100 text-teal-700" },
  system: { label: "System", icon: <BellIcon />, tone: "bg-slate-100 text-slate-700" },
};

const CHANNELS: { value: BroadcastChannel; label: string; icon: React.ReactNode; note?: string }[] = [
  { value: "email", label: "Email", icon: <MailIcon className="h-4 w-4" /> },
  { value: "push", label: "In-app", icon: <BellIcon /> },
  { value: "sms", label: "SMS", icon: <ChatIcon />, note: "No SMS provider connected yet" },
];
const AUDIENCES: { value: BroadcastAudience; label: string }[] = [
  { value: "all_customers", label: "All customers" },
  { value: "recent_buyers", label: "Recent buyers" },
  { value: "no_orders", label: "Customers with no orders" },
  { value: "newsletter", label: "Newsletter subscribers (email only)" },
];
const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.value, a.label])) as Record<BroadcastAudience, string>;

const changed = () => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));

function NotificationsBody() {
  const run = useAdminAction();
  const [tab, setTab] = useState<"inbox" | "broadcast">("inbox");
  const [kind, setKind] = useState<"all" | AdminNotificationKind>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [bPage, setBPage] = useState(1);
  const inbox = useAsync(
    () => adminNotificationsApi.list({ kind: kind === "all" ? undefined : kind, unreadOnly: unreadOnly || undefined, page, limit: 30 }),
    [kind, unreadOnly, page]
  );
  const history = useAsync(() => adminNotificationsApi.broadcasts({ page: bPage, limit: 10 }), [bPage], tab === "broadcast");

  const [channel, setChannel] = useState<BroadcastChannel>("email");
  const [audience, setAudience] = useState<BroadcastAudience>("all_customers");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const unread = inbox.data?.unreadCount ?? 0;
  const byKind = inbox.data?.unreadByKind;

  const markRead = async (id: string) => {
    const r = await run(() => adminNotificationsApi.markRead(id));
    if (r) {
      inbox.setData((d) =>
        d
          ? {
              ...d,
              items: d.items.map((n) => (n._id === id ? { ...n, read: true } : n)),
              unreadCount: Math.max(0, d.unreadCount - 1),
            }
          : d
      );
      changed();
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Notifications" }]}
        title="Notifications"
        description="Store alerts for staff, and broadcasts to customers."
        actions={
          tab === "inbox" && unread > 0 ? (
            <button
              onClick={async () => {
                if (await run(() => adminNotificationsApi.markAllRead(), (r) => r.message ?? "All marked as read")) {
                  void inbox.reload();
                  changed();
                }
              }}
              className={btn.secondary}
            >
              Mark all read
            </button>
          ) : null
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "inbox", label: "Alerts", count: unread },
          { value: "broadcast", label: "Broadcast to customers" },
        ]}
      />

      {tab === "inbox" ? (
        <div className="mt-4">
          {inbox.error && <ErrorBox error={inbox.error} onRetry={inbox.reload} />}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(["all", ...Object.keys(KIND)] as ("all" | AdminNotificationKind)[]).map((k) => (
              <button
                key={k}
                onClick={() => {
                  setKind(k);
                  setPage(1);
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${kind === k ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
              >
                {k === "all" ? "All" : KIND[k].label}
                {k !== "all" && byKind?.[k] ? <span className="ml-1 text-rose-500">{byKind[k]}</span> : null}
              </button>
            ))}
            <label className="ml-auto inline-flex items-center gap-2 text-xs font-bold text-slate-600">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => {
                  setUnreadOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-brand"
              />
              Unread only
            </label>
          </div>
          <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
            {inbox.loading && !inbox.data ? (
              <Loader />
            ) : (
              <ul className="divide-y divide-slate-100">
                {inbox.data?.items.map((n) => {
                  const k = KIND[n.kind] ?? KIND.system;
                  const body = (
                    <>
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${k.tone}`}>{k.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm ${n.read ? "font-semibold text-slate-700" : "font-black text-slate-900"}`}>{n.title}</span>
                          {!n.read && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                        </div>
                        <p className="text-xs text-slate-500">{n.body}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                      </div>
                    </>
                  );
                  return (
                    <li key={n._id} className={n.read ? "" : "bg-cyan-50/40"}>
                      <div className="flex items-start gap-3 px-5 py-4">
                        {n.href ? (
                          <Link href={n.href} onClick={() => !n.read && void markRead(n._id)} className="flex min-w-0 flex-1 items-start gap-3 hover:opacity-80">
                            {body}
                          </Link>
                        ) : (
                          <div className="flex min-w-0 flex-1 items-start gap-3">{body}</div>
                        )}
                        {!n.read && (
                          <button onClick={() => void markRead(n._id)} className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-100">
                            Mark read
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
                {inbox.data && !inbox.data.items.length && <li className="p-10 text-center text-sm text-slate-500">No alerts.</li>}
              </ul>
            )}
            {inbox.data && inbox.data.totalPages > 1 && (
              <Pagination page={inbox.data.page} totalPages={inbox.data.totalPages} total={inbox.data.total} onChange={setPage} />
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const fd = new FormData(form);
              setSending(true);
              const r = await run(
                () =>
                  adminNotificationsApi.sendBroadcast({
                    title: String(fd.get("title")).trim(),
                    message: message.trim(),
                    link: String(fd.get("link") ?? "").trim() || undefined,
                    channel,
                    audience,
                  }),
                (res) => res.message ?? "Broadcast sent"
              );
              setSending(false);
              if (r) {
                form.reset();
                setMessage("");
                setBPage(1);
                void history.reload();
              }
            }}
            className="h-fit space-y-4 rounded-2xl bg-white p-5 ring-1 ring-slate-200/70"
          >
            <h2 className="text-base font-black text-slate-900">Compose broadcast</h2>
            <div className="grid grid-cols-3 gap-2">
              {CHANNELS.map((c) => (
                <button
                  type="button"
                  key={c.value}
                  onClick={() => setChannel(c.value)}
                  title={c.note}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-3 text-xs font-bold transition ${
                    channel === c.value ? "border-brand bg-brand-soft text-brand-dark" : "border-slate-200 text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {c.icon}
                  {c.label}
                </button>
              ))}
            </div>
            {channel === "sms" && <p className="text-xs text-amber-700">No SMS provider is connected, so SMS broadcasts will be refused by the server.</p>}
            <label className="block text-xs font-bold text-slate-700">
              Audience
              <select value={audience} onChange={(e) => setAudience(e.target.value as BroadcastAudience)} className={`${inputCls} mt-1.5`}>
                {AUDIENCES.map((a) => (
                  <option key={a.value} value={a.value} disabled={a.value === "newsletter" && channel !== "email"}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              {channel === "email" ? "Subject" : "Title"}
              <input name="title" required minLength={2} maxLength={200} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Message
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                minLength={2}
                rows={channel === "email" ? 6 : 3}
                maxLength={2000}
                className={`${inputCls} mt-1.5 h-auto py-2`}
              />
              <span className="mt-1 block text-right text-[11px] font-normal text-slate-500">{message.length}/2000</span>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Link (optional)
              <input name="link" maxLength={2048} placeholder="https://…" className={`${inputCls} mt-1.5`} />
            </label>
            <button disabled={sending || (audience === "newsletter" && channel !== "email")} className={`${btn.primary} w-full justify-center`}>
              <SendIcon /> {sending ? "Sending…" : "Send broadcast"}
            </button>
          </form>

          <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200/70">
            <h2 className="border-b border-slate-100 px-5 py-4 text-base font-black text-slate-900">Recent broadcasts</h2>
            {history.error && <ErrorBox error={history.error} onRetry={history.reload} />}
            {history.loading && !history.data ? (
              <Loader />
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.data?.items.map((b) => (
                  <li key={b._id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-slate-900">{b.title}</div>
                        <p className="line-clamp-2 text-xs text-slate-500">{b.message}</p>
                      </div>
                      <StatusPill tone={b.status === "sent" ? "success" : b.status === "failed" ? "danger" : "info"}>{b.status}</StatusPill>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                      <span className="font-bold uppercase text-slate-700">{b.channel === "push" ? "in-app" : b.channel}</span>
                      <span>{AUDIENCE_LABEL[b.audience] ?? b.audience}</span>
                      <span>
                        {b.sent}/{b.recipients} sent{b.failed ? ` · ${b.failed} failed` : ""}
                      </span>
                      {typeof b.opened === "number" && b.channel === "push" && <span>{b.opened} opened</span>}
                      <span>{formatDateTime(b.sentAt ?? b.createdAt)}</span>
                    </div>
                  </li>
                ))}
                {history.data && !history.data.items.length && <li className="p-10 text-center text-sm text-slate-500">No broadcasts sent yet.</li>}
              </ul>
            )}
            {history.data && history.data.totalPages > 1 && (
              <Pagination page={history.data.page} totalPages={history.data.totalPages} total={history.data.total} onChange={setBPage} />
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <ClientOnly>
      <NotificationsBody />
    </ClientOnly>
  );
}
