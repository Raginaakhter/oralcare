"use client";

import { useState } from "react";
import Link from "next/link";
import { adminSettingsApi, assetUrl, uploadsApi, type SettingsSection, type StoreSettings } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { AdminHeader } from "../AdminHeader";
import { Loader, btn, inputCls, useAdminAction } from "../AdminShell";
import { ClientOnly, ErrorBox, Switch } from "../DemoKit";

/** Payment gateways and COD are left out of this screen for now (not connected from the dashboard). */
type Editable = Exclude<SettingsSection, "payments">;
const SECTIONS: { key: Editable | "payments"; label: string; desc: string }[] = [
  { key: "general", label: "General", desc: "Store name, contact, branding" },
  { key: "checkout", label: "Checkout & Tax", desc: "Order rules and VAT" },
  { key: "notifications", label: "Email & SMS", desc: "Senders and customer emails" },
  { key: "seo", label: "SEO & Social", desc: "Meta tags, share image" },
  { key: "integrations", label: "Integrations", desc: "Analytics, pixel, chat" },
  { key: "maintenance", label: "Maintenance", desc: "Close the store temporarily" },
  { key: "payments", label: "Payment methods", desc: "Not connected here yet" },
];

const CUSTOMER_EVENTS: { key: string; label: string }[] = [
  { key: "order_placed", label: "Order placed" },
  { key: "order_confirmed", label: "Order confirmed" },
  { key: "order_shipped", label: "Order shipped" },
  { key: "order_out_for_delivery", label: "Out for delivery" },
  { key: "order_delivered", label: "Order delivered" },
  { key: "order_cancelled", label: "Order cancelled" },
  { key: "order_refunded", label: "Refund issued" },
];

function Field({
  label,
  hint,
  value,
  onChange,
  type = "text",
  ...p
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  label: string;
  hint?: string;
  value: string | number | null | undefined;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-xs font-bold text-slate-700">
      {label}
      <input {...p} type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={`${inputCls} mt-1.5`} />
      {hint && <span className="mt-1 block text-[11px] font-normal text-slate-500">{hint}</span>}
    </label>
  );
}
function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200/70">
      <h2 className="text-base font-black text-slate-900">{title}</h2>
      {desc && <p className="mt-0.5 text-xs text-slate-500">{desc}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}
const grid = "grid gap-4 sm:grid-cols-2";
const n = (v: string) => (v.trim() === "" ? 0 : Number(v));

function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const run = useAdminAction();
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-4 rounded-xl border border-dashed border-slate-300 p-4">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-[10px] font-black text-slate-400">
        {/* eslint-disable-next-line @next/next/no-img-element -- served by the backend origin */}
        {value ? <img src={assetUrl(value)} alt="" className="h-full w-full object-contain" /> : "None"}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-bold text-slate-800">{label}</div>
        <div className="flex gap-3 text-xs font-bold">
          <label className="cursor-pointer text-brand-dark hover:underline">
            {busy ? "Uploading…" : value ? "Replace…" : "Upload…"}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={busy}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setBusy(true);
                const r = await run(() => uploadsApi.content(f));
                setBusy(false);
                if (r) onChange(r.url);
              }}
            />
          </label>
          {value && (
            <button type="button" onClick={() => onChange("")} className="text-rose-600 hover:underline">
              Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SettingsBody() {
  const settings = useAsync(() => adminSettingsApi.get(), []);
  const [section, setSection] = useState<Editable | "payments">("general");

  return (
    <div className="mx-auto w-full max-w-6xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Settings" }]}
        title="Store Settings"
        description="Configure how the store looks, sells, and talks to customers. Each section saves on its own."
      />

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-2 ring-1 ring-slate-200/70 lg:sticky lg:top-24 lg:h-fit lg:flex-col">
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={`shrink-0 rounded-xl px-3 py-2.5 text-left transition ${section === s.key ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-50"}`}
            >
              <div className="text-sm font-bold">{s.label}</div>
              <div className={`hidden text-[11px] lg:block ${section === s.key ? "text-white/60" : "text-slate-500"}`}>{s.desc}</div>
            </button>
          ))}
        </nav>

        <div>
          {settings.loading && !settings.data ? (
            <Loader />
          ) : settings.error || !settings.data ? (
            <ErrorBox error={settings.error ?? "Could not load settings"} onRetry={settings.reload} />
          ) : section === "payments" ? (
            <Card title="Payment methods" desc="bKash, Nagad, Rocket, card gateways and cash on delivery.">
              <p className="text-sm text-slate-600">
                Payment settings are not connected from the dashboard yet, so nothing is shown or saved here. Checkout keeps using the server&apos;s current payment setup.
              </p>
            </Card>
          ) : (
            <SectionForm
              key={section}
              section={section}
              initial={settings.data[section]}
              onSaved={(v) => settings.setData((s) => (s ? { ...s, [section]: v } : s))}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function SectionForm<S extends Editable>({ section, initial, onSaved }: { section: S; initial: StoreSettings[S]; onSaved: (v: StoreSettings[S]) => void }) {
  const run = useAdminAction();
  const [d, setD] = useState<StoreSettings[S]>(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(initial);
  /** Shallow merge into the draft (nested objects are spread by the caller). */
  const set = (p: Partial<StoreSettings[S]>) => setD((cur) => ({ ...cur, ...p }));

  const save = async () => {
    setSaving(true);
    // These fields have a strict format on the server; an empty value means "keep what is saved".
    const body = { ...(d as Record<string, unknown>) };
    for (const k of ["primaryColor", "accentColor", "currency", "orderNumberPrefix"]) if (body[k] === "") delete body[k];
    const r = await run(() => adminSettingsApi.save(section, body as never), "Settings saved");
    setSaving(false);
    if (r) {
      setD(r.data);
      onSaved(r.data);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-6"
    >
      {section === "general" && <General d={d as StoreSettings["general"]} set={set as (p: Partial<StoreSettings["general"]>) => void} />}
      {section === "checkout" && <Checkout d={d as StoreSettings["checkout"]} set={set as (p: Partial<StoreSettings["checkout"]>) => void} />}
      {section === "notifications" && (
        <Notifications d={d as StoreSettings["notifications"]} set={set as (p: Partial<StoreSettings["notifications"]>) => void} />
      )}
      {section === "seo" && <Seo d={d as StoreSettings["seo"]} set={set as (p: Partial<StoreSettings["seo"]>) => void} />}
      {section === "integrations" && (
        <Integrations d={d as StoreSettings["integrations"]} set={set as (p: Partial<StoreSettings["integrations"]>) => void} />
      )}
      {section === "maintenance" && (
        <Maintenance d={d as StoreSettings["maintenance"]} set={set as (p: Partial<StoreSettings["maintenance"]>) => void} />
      )}

      <div className="sticky bottom-4 flex justify-end gap-2 rounded-2xl bg-white/90 p-3 ring-1 ring-slate-200/70 backdrop-blur">
        <button type="button" disabled={!dirty || saving} onClick={() => setD(initial)} className={btn.secondary}>
          Discard
        </button>
        <button disabled={!dirty || saving} className={btn.brand}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function General({ d, set }: { d: StoreSettings["general"]; set: (p: Partial<StoreSettings["general"]>) => void }) {
  return (
    <>
      <Card title="Store profile">
        <div className={grid}>
          <Field label="Store name" maxLength={120} value={d.storeName} onChange={(v) => set({ storeName: v })} />
          <Field label="Legal business name" maxLength={200} value={d.legalName} onChange={(v) => set({ legalName: v })} />
          <Field label="Support email" type="email" value={d.supportEmail} onChange={(v) => set({ supportEmail: v })} />
          <Field label="Support phone / WhatsApp" maxLength={40} value={d.supportPhone} onChange={(v) => set({ supportPhone: v })} />
          <Field label="Trade licence no." maxLength={80} value={d.tradeLicenseNo} onChange={(v) => set({ tradeLicenseNo: v })} />
          <Field label="BIN (VAT registration)" maxLength={80} value={d.binNumber} onChange={(v) => set({ binNumber: v })} />
        </div>
        <label className="block text-xs font-bold text-slate-700">
          Store address
          <textarea rows={2} maxLength={500} value={d.address ?? ""} onChange={(e) => set({ address: e.target.value })} className={`${inputCls} mt-1.5 h-auto py-2`} />
        </label>
      </Card>
      <Card title="Branding">
        <div className={grid}>
          <ImageField label="Logo" value={d.logo ?? ""} onChange={(v) => set({ logo: v })} />
          <ImageField label="Favicon" value={d.favicon ?? ""} onChange={(v) => set({ favicon: v })} />
          <Field label="Primary colour" type="color" value={d.primaryColor || "#0d9488"} onChange={(v) => set({ primaryColor: v })} />
          <Field label="Accent colour" type="color" value={d.accentColor || "#4f46e5"} onChange={(v) => set({ accentColor: v })} />
        </div>
      </Card>
      <Card title="Localisation">
        <div className={grid}>
          <Field label="Currency (3-letter code)" maxLength={3} value={d.currency} onChange={(v) => set({ currency: v.toUpperCase() })} />
          <Field label="Time zone" maxLength={60} value={d.timezone} onChange={(v) => set({ timezone: v })} />
          <label className="block text-xs font-bold text-slate-700">
            Default language
            <select value={d.language} onChange={(e) => set({ language: e.target.value as "en" | "bn" })} className={`${inputCls} mt-1.5`}>
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
            </select>
          </label>
        </div>
      </Card>
    </>
  );
}

function Checkout({ d, set }: { d: StoreSettings["checkout"]; set: (p: Partial<StoreSettings["checkout"]>) => void }) {
  return (
    <>
      <Card title="Order rules">
        <div className={grid}>
          <Field label="Minimum order amount (৳)" type="number" min={0} value={d.minOrderAmount} onChange={(v) => set({ minOrderAmount: n(v) })} />
          <Field label="Order number prefix" maxLength={8} hint="Letters and digits, up to 8" value={d.orderNumberPrefix} onChange={(v) => set({ orderNumberPrefix: v.toUpperCase() })} />
          <Field label="Auto-cancel unpaid online orders after (hours)" type="number" min={0} max={720} step="any" value={d.autoCancelUnpaidHours} onChange={(v) => set({ autoCancelUnpaidHours: n(v) })} />
          <Field label="Return window (days)" type="number" min={0} max={365} value={d.returnWindowDays} onChange={(v) => set({ returnWindowDays: n(v) })} />
        </div>
        <Switch checked={d.allowGuestCheckout} onChange={(v) => set({ allowGuestCheckout: v })} label="Allow guest checkout" description="Customers can order without creating an account." />
        <Switch checked={d.requirePhoneOtpForCod} onChange={(v) => set({ requirePhoneOtpForCod: v })} label="Require phone OTP for COD orders" description="Reduces fake orders." />
        <Switch checked={d.allowCancellationRequests} onChange={(v) => set({ allowCancellationRequests: v })} label="Let customers request cancellation" />
      </Card>
      <Card title="VAT & tax" desc="Used by the VAT report.">
        <Switch checked={d.vat.enabled} onChange={(v) => set({ vat: { ...d.vat, enabled: v } })} label="Charge VAT" />
        <div className={grid}>
          <Field label="VAT rate (%)" type="number" min={0} max={100} step="0.5" value={d.vat.rate} onChange={(v) => set({ vat: { ...d.vat, rate: n(v) } })} />
          <label className="block text-xs font-bold text-slate-700">
            Prices entered
            <select
              value={d.vat.pricesIncludeVat ? "incl" : "excl"}
              onChange={(e) => set({ vat: { ...d.vat, pricesIncludeVat: e.target.value === "incl" } })}
              className={`${inputCls} mt-1.5`}
            >
              <option value="incl">Including VAT</option>
              <option value="excl">Excluding VAT</option>
            </select>
          </label>
        </div>
      </Card>
    </>
  );
}

function Notifications({ d, set }: { d: StoreSettings["notifications"]; set: (p: Partial<StoreSettings["notifications"]>) => void }) {
  const email = d.email;
  const sms = d.sms;
  return (
    <>
      <Card title="Email sender" desc="Passwords are stored encrypted and shown masked. Leave the mask as it is to keep the saved one.">
        <div className={grid}>
          <Field label="From name" maxLength={120} value={email.fromName} onChange={(v) => set({ email: { ...email, fromName: v } })} />
          <Field label="From email" type="email" value={email.fromEmail} onChange={(v) => set({ email: { ...email, fromEmail: v } })} />
          <Field label="SMTP host" maxLength={200} value={email.smtpHost} onChange={(v) => set({ email: { ...email, smtpHost: v } })} />
          <Field
            label="SMTP port"
            type="number"
            min={1}
            max={65535}
            value={email.smtpPort}
            onChange={(v) => set({ email: { ...email, smtpPort: v.trim() ? Number(v) : null } })}
          />
          <Field label="SMTP user" maxLength={200} value={email.smtpUser} onChange={(v) => set({ email: { ...email, smtpUser: v } })} />
          <Field label="SMTP password" type="password" autoComplete="new-password" value={email.smtpPassword} onChange={(v) => set({ email: { ...email, smtpPassword: v } })} />
        </div>
      </Card>
      <Card title="SMS provider">
        <div className={grid}>
          <label className="block text-xs font-bold text-slate-700">
            Provider
            <select value={sms.provider} onChange={(e) => set({ sms: { ...sms, provider: e.target.value as typeof sms.provider } })} className={`${inputCls} mt-1.5`}>
              <option value="">None</option>
              <option value="ssl_wireless">SSL Wireless</option>
              <option value="bulksmsbd">BulkSMSBD</option>
              <option value="alpha_sms">Alpha SMS</option>
            </select>
          </label>
          <Field label="Sender ID" maxLength={40} value={sms.senderId} onChange={(v) => set({ sms: { ...sms, senderId: v } })} />
          <Field label="API key" type="password" autoComplete="new-password" value={sms.apiKey} onChange={(v) => set({ sms: { ...sms, apiKey: v } })} />
        </div>
      </Card>
      <Card title="Customer emails" desc="Which order updates customers receive. Edit their text under Notification Email → Templates.">
        <div className={grid}>
          {CUSTOMER_EVENTS.map((ev) => (
            <Switch
              key={ev.key}
              checked={d.customerEvents?.[ev.key] ?? false}
              onChange={(v) => set({ customerEvents: { ...d.customerEvents, [ev.key]: v } })}
              label={ev.label}
            />
          ))}
        </div>
      </Card>
      <Card title="Staff alerts">
        <Field
          label="New-order alert email"
          type="email"
          hint="More recipients can be added under Notification Email."
          value={d.staff.newOrderAlertEmail}
          onChange={(v) => set({ staff: { ...d.staff, newOrderAlertEmail: v } })}
        />
        <Switch checked={d.staff.lowStockAlerts} onChange={(v) => set({ staff: { ...d.staff, lowStockAlerts: v } })} label="Low-stock alerts" />
        <Switch checked={d.staff.dailySummary} onChange={(v) => set({ staff: { ...d.staff, dailySummary: v } })} label="Daily sales summary" />
        <Link href="/admin-dashboard/notification-email" className="inline-block text-xs font-bold text-brand-dark hover:underline">
          Manage recipients and templates →
        </Link>
      </Card>
    </>
  );
}

function Seo({ d, set }: { d: StoreSettings["seo"]; set: (p: Partial<StoreSettings["seo"]>) => void }) {
  const social = d.social;
  return (
    <>
      <Card title="Search engines">
        <Field label="Home page title" maxLength={160} value={d.homeTitle} onChange={(v) => set({ homeTitle: v })} />
        <label className="block text-xs font-bold text-slate-700">
          Meta description
          <textarea rows={2} maxLength={320} value={d.metaDescription ?? ""} onChange={(e) => set({ metaDescription: e.target.value })} className={`${inputCls} mt-1.5 h-auto py-2`} />
          <span className="mt-1 block text-right text-[11px] font-normal text-slate-500">{(d.metaDescription ?? "").length}/320</span>
        </label>
        <Field label="Keywords" maxLength={500} hint="Comma separated" value={d.keywords} onChange={(v) => set({ keywords: v })} />
        <ImageField label="Share image (Facebook / WhatsApp preview)" value={d.shareImage ?? ""} onChange={(v) => set({ shareImage: v })} />
        <Switch checked={d.allowIndexing} onChange={(v) => set({ allowIndexing: v })} label="Allow search engines to index the store" />
        <Switch checked={d.autoSitemap} onChange={(v) => set({ autoSitemap: v })} label="Generate sitemap automatically" />
      </Card>
      <Card title="Social profiles" desc="Full URLs, e.g. https://facebook.com/yourpage">
        <div className={grid}>
          {(["facebook", "instagram", "youtube", "tiktok"] as const).map((k) => (
            <Field key={k} label={k[0].toUpperCase() + k.slice(1)} type="url" value={social[k]} onChange={(v) => set({ social: { ...social, [k]: v } })} />
          ))}
        </div>
      </Card>
    </>
  );
}

function Integrations({ d, set }: { d: StoreSettings["integrations"]; set: (p: Partial<StoreSettings["integrations"]>) => void }) {
  return (
    <Card title="Tracking & chat">
      <div className={grid}>
        <Field label="Google Analytics 4 ID" maxLength={40} placeholder="G-XXXXXXX" value={d.ga4Id} onChange={(v) => set({ ga4Id: v })} />
        <Field label="Google Tag Manager ID" maxLength={40} placeholder="GTM-XXXXXX" value={d.gtmId} onChange={(v) => set({ gtmId: v })} />
        <Field label="Facebook Pixel ID" maxLength={40} value={d.facebookPixelId} onChange={(v) => set({ facebookPixelId: v })} />
        <Field label="Facebook Conversions API token" type="password" autoComplete="new-password" value={d.facebookCapiToken} onChange={(v) => set({ facebookCapiToken: v })} />
        <Field label="Messenger page ID" maxLength={60} value={d.messengerPageId} onChange={(v) => set({ messengerPageId: v })} />
        <Field label="WhatsApp number" maxLength={30} placeholder="+8801…" value={d.whatsappNumber} onChange={(v) => set({ whatsappNumber: v })} />
      </div>
      <Switch checked={d.cloudinaryOptimisation} onChange={(v) => set({ cloudinaryOptimisation: v })} label="Cloudinary image optimisation" />
    </Card>
  );
}

function Maintenance({ d, set }: { d: StoreSettings["maintenance"]; set: (p: Partial<StoreSettings["maintenance"]>) => void }) {
  return (
    <Card title="Maintenance mode" desc="Shows a message to shoppers instead of the store. Staff can still use the dashboard.">
      <Switch checked={d.enabled} onChange={(v) => set({ enabled: v })} label="Store is in maintenance" />
      <label className="block text-xs font-bold text-slate-700">
        Message for shoppers
        <textarea rows={3} maxLength={1000} value={d.message ?? ""} onChange={(e) => set({ message: e.target.value })} className={`${inputCls} mt-1.5 h-auto py-2`} />
      </label>
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <ClientOnly>
      <SettingsBody />
    </ClientOnly>
  );
}
