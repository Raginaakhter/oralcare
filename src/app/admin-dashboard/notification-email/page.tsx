"use client";

import { useState } from "react";
import { adminNotificationEmailApi, type EmailTemplate, type NotificationRecipient, type StaffEvent } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, PlusIcon, StatusPill, TrashIcon } from "../AdminHeader";
import { Loader, btn, inputCls, useAdminAction } from "../AdminShell";
import { ClientOnly, ErrorBox, SendIcon, Tabs } from "../DemoKit";
import { MailIcon } from "@/components/icons";

const EVENTS: { key: StaffEvent; label: string; desc: string }[] = [
  { key: "new_order", label: "New order", desc: "Every order placed on the store" },
  { key: "cancel_request", label: "Cancellation", desc: "Customer asks to cancel" },
  { key: "return_request", label: "Return", desc: "Customer opens a return" },
  { key: "payment_failed", label: "Payment failed", desc: "Online payment did not complete" },
  { key: "low_stock", label: "Low stock", desc: "Product reaches its reorder point" },
  { key: "contact_message", label: "Contact msg", desc: "Contact form submission" },
  { key: "new_review", label: "New review", desc: "Review waiting for moderation" },
  { key: "new_pre_order", label: "Pre-order", desc: "New pre-order booking" },
  { key: "daily_summary", label: "Daily summary", desc: "Sales recap every night" },
];

function NotificationEmailBody() {
  const run = useAdminAction();
  const [tab, setTab] = useState<"recipients" | "templates">("recipients");
  const recipients = useAsync(() => adminNotificationEmailApi.recipients(), []);
  const templates = useAsync(() => adminNotificationEmailApi.templates(), [], tab === "templates");
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");

  const replace = (r: NotificationRecipient) => recipients.setData((all) => all?.map((x) => (x._id === r._id ? r : x)));

  const toggleEvent = async (r: NotificationRecipient, ev: StaffEvent) => {
    const events = r.events.includes(ev) ? r.events.filter((e) => e !== ev) : [...r.events, ev];
    const res = await run(() => adminNotificationEmailApi.updateRecipient(r._id, { events }));
    if (res) replace(res.data);
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Notification Email" }]}
        title="Notification Email"
        description="Choose which staff get emailed about store events, and edit the emails customers receive."
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "recipients", label: "Staff recipients", count: recipients.data?.length },
          { value: "templates", label: "Email templates", count: templates.data?.length },
        ]}
      />

      {tab === "recipients" ? (
        <div className="mt-4 space-y-4">
          {recipients.error && <ErrorBox error={recipients.error} onRetry={recipients.reload} />}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const email = newEmail.trim();
              if (!email) return;
              const r = await run(
                () => adminNotificationEmailApi.addRecipient({ email, name: newName.trim() || undefined, events: ["new_order"] }),
                `${email} added`
              );
              if (r) {
                setNewEmail("");
                setNewName("");
                recipients.setData((all) => [...(all ?? []), r.data]);
              }
            }}
            className="flex flex-wrap gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70"
          >
            <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="staff@example.com" className={`${inputCls} max-w-xs flex-1`} />
            <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={120} placeholder="Name (optional)" className={`${inputCls} max-w-[200px] flex-1`} />
            <button className={btn.primary}>
              <PlusIcon /> Add recipient
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200/70">
            {recipients.loading && !recipients.data ? (
              <Loader />
            ) : (
              <table className="w-full min-w-[1000px] text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3 text-left">Recipient</th>
                    {EVENTS.map((e) => (
                      <th key={e.key} className="px-2 py-3 text-center" title={e.desc}>
                        {e.label}
                      </th>
                    ))}
                    <th className="px-2 py-3 text-center">On</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recipients.data?.map((r) => (
                    <tr key={r._id} className={`hover:bg-slate-50 ${r.isActive ? "" : "opacity-60"}`}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                            <MailIcon className="h-4 w-4" />
                          </span>
                          <div>
                            <div className="font-bold text-slate-900">{r.name || r.email.split("@")[0]}</div>
                            <div className="text-xs text-slate-500">{r.email}</div>
                          </div>
                        </div>
                      </td>
                      {EVENTS.map((e) => (
                        <td key={e.key} className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`${e.label} for ${r.email}`}
                            checked={r.events.includes(e.key)}
                            onChange={() => void toggleEvent(r, e.key)}
                            className="h-4 w-4 accent-brand"
                          />
                        </td>
                      ))}
                      <td className="px-2 py-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Emails on for ${r.email}`}
                          checked={r.isActive}
                          onChange={async () => {
                            const res = await run(() => adminNotificationEmailApi.updateRecipient(r._id, { isActive: !r.isActive }));
                            if (res) replace(res.data);
                          }}
                          className="h-4 w-4 accent-brand"
                        />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          onClick={async () => {
                            if (!window.confirm(`Remove ${r.email}?`)) return;
                            if (await run(() => adminNotificationEmailApi.removeRecipient(r._id), "Recipient removed"))
                              recipients.setData((all) => all?.filter((x) => x._id !== r._id));
                          }}
                          aria-label="Remove"
                          className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                        >
                          <TrashIcon />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {recipients.data && !recipients.data.length && (
                    <tr>
                      <td colSpan={EVENTS.length + 3} className="px-6 py-10 text-center text-sm text-slate-500">
                        No recipients yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Changes save as soon as you tick a box. Emails are sent from the sender in{" "}
            <a href="/admin-dashboard/settings" className="font-bold text-brand-dark hover:underline">
              Settings → Email &amp; SMS
            </a>
            .
          </p>
        </div>
      ) : templates.loading && !templates.data ? (
        <Loader />
      ) : templates.error ? (
        <div className="mt-4">
          <ErrorBox error={templates.error} onRetry={templates.reload} />
        </div>
      ) : (
        <TemplateEditor
          templates={templates.data ?? []}
          onSaved={(t) => templates.setData((all) => all?.map((x) => (x.key === t.key ? t : x)))}
        />
      )}
    </div>
  );
}

function TemplateEditor({ templates, onSaved }: { templates: EmailTemplate[]; onSaved: (t: EmailTemplate) => void }) {
  const run = useAdminAction();
  const [key, setKey] = useState(templates[0]?.key ?? "");
  const tpl = templates.find((t) => t.key === key);
  const [draft, setDraft] = useState<{ key: string; subject: string; body: string; isActive: boolean } | null>(null);
  const cur = draft && draft.key === key ? draft : tpl ? { key: tpl.key, subject: tpl.subject, body: tpl.body, isActive: tpl.isActive } : null;
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState(false);

  if (!tpl || !cur) return <p className="mt-6 text-sm text-slate-500">No templates.</p>;
  const set = (p: Partial<typeof cur>) => setDraft({ ...cur, ...p });
  const dirty = cur.subject !== tpl.subject || cur.body !== tpl.body || cur.isActive !== tpl.isActive;

  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-[240px_1fr_1fr]">
      <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-2 ring-1 ring-slate-200/70 lg:h-fit lg:flex-col">
        {templates.map((t) => (
          <button
            key={t.key}
            onClick={() => {
              setKey(t.key);
              setDraft(null);
            }}
            className={`shrink-0 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${t.key === key ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-50"}`}
          >
            {t.label}
            {!t.isDefault && <span className="ml-1.5 text-[10px] font-normal opacity-70">edited</span>}
          </button>
        ))}
      </nav>
      <div className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
        <div className="flex items-center justify-between">
          <StatusPill tone={tpl.isDefault ? "neutral" : "info"}>{tpl.isDefault ? "Default text" : `Saved ${formatDateTime(tpl.updatedAt)}`}</StatusPill>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={cur.isActive} onChange={(e) => set({ isActive: e.target.checked })} className="h-4 w-4 accent-brand" />
            Send this email
          </label>
        </div>
        <label className="block text-xs font-bold text-slate-700">
          Subject
          <input value={cur.subject} maxLength={250} onChange={(e) => set({ subject: e.target.value })} className={`${inputCls} mt-1.5`} />
        </label>
        <label className="block text-xs font-bold text-slate-700">
          Body
          <textarea value={cur.body} maxLength={20000} onChange={(e) => set({ body: e.target.value })} rows={12} className={`${inputCls} mt-1.5 h-auto py-2 font-mono text-xs leading-relaxed`} />
        </label>
        <div>
          <div className="mb-1.5 text-[11px] font-bold text-slate-500">Insert variable</div>
          <div className="flex flex-wrap gap-1.5">
            {tpl.variables.map((v) => (
              <button key={v} type="button" onClick={() => set({ body: `${cur.body}${v}` })} className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 hover:bg-slate-200">
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            disabled={busy || !dirty || !cur.subject.trim() || !cur.body.trim()}
            onClick={async () => {
              setBusy(true);
              const r = await run(() => adminNotificationEmailApi.saveTemplate(tpl.key, { subject: cur.subject, body: cur.body, isActive: cur.isActive }), "Template saved");
              setBusy(false);
              if (r) {
                onSaved(r.data);
                setDraft(null);
              }
            }}
            className={btn.brand}
          >
            Save template
          </button>
          <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="Test to (default: you)" className={`${inputCls} h-9 max-w-[220px] flex-1`} />
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await run(
                () => adminNotificationEmailApi.testTemplate(tpl.key, { to: testTo.trim() || undefined, subject: cur.subject || undefined, body: cur.body || undefined }),
                (r) => r.message ?? "Test email sent"
              );
              setBusy(false);
            }}
            className={btn.secondary}
          >
            <SendIcon /> Send test
          </button>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200/70">
        <div className="border-b border-slate-200 bg-white px-5 py-3 text-xs text-slate-500">
          Preview · <span className="font-bold text-slate-900">{cur.subject}</span>
        </div>
        <div className="p-5">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <div className="mb-4 h-1.5 w-16 rounded-full bg-gradient-to-r from-teal-400 to-indigo-500" />
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">{cur.body || "Nothing written yet."}</pre>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">Variables like {"{{order_number}}"} are filled in when the email is sent. Use “Send test” to see it with sample data.</p>
        </div>
      </div>
    </div>
  );
}

export default function NotificationEmailPage() {
  return (
    <ClientOnly>
      <NotificationEmailBody />
    </ClientOnly>
  );
}
