"use client";

import { useState } from "react";
import { adminShippingApi, type ShippingSettings, type ShippingZone } from "@/lib/api";
import { formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, PlusIcon, TrashIcon } from "../AdminHeader";
import { Loader, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { ClientOnly, ErrorBox, Switch, TableCard, td, th, theadRow } from "../DemoKit";

/** Loads GET /admin/shipping/settings and saves with PUT (the checkout uses these values). */
function DeliveryChargesBody() {
  const settings = useAsync(() => adminShippingApi.get(), []);
  if (settings.loading && !settings.data) return <Loader />;
  if (settings.error || !settings.data) return <ErrorBox error={settings.error ?? "Could not load delivery charges"} onRetry={settings.reload} />;
  return <Editor key={JSON.stringify(settings.data)} initial={settings.data} onSaved={(s) => settings.setData(s)} />;
}

type Override = { id: number; district: string; charge: number };

function Editor({ initial, onSaved }: { initial: ShippingSettings; onSaved: (s: ShippingSettings) => void }) {
  const run = useAdminAction();
  const toast = useAdminToast();
  const [zones, setZones] = useState<ShippingZone[]>(initial.zones);
  const [overrides, setOverrides] = useState<Override[]>(initial.districtOverrides.map((o, i) => ({ id: i, ...o })));
  const [freeOn, setFreeOn] = useState(!!initial.freeShippingThreshold);
  const [free, setFree] = useState(initial.freeShippingThreshold ?? 0);
  const [weight, setWeight] = useState(initial.includedWeightKg);
  const [codFee, setCodFee] = useState(initial.codChargePercent);
  const [saving, setSaving] = useState(false);
  const patch = (code: string, p: Partial<ShippingZone>) => setZones((all) => all.map((z) => (z.code === code ? { ...z, ...p } : z)));
  const num = (v: string) => Math.max(0, Number(v) || 0);

  const save = async () => {
    if (!zones.some((z) => z.isActive)) return toast("At least one zone must stay active", "error");
    if (zones.some((z) => z.estimatedDays.min > z.estimatedDays.max)) return toast("Delivery days: min must be ≤ max", "error");
    const clean = overrides.filter((o) => o.district.trim());
    if (clean.some((o) => o.district.trim().length < 2)) return toast("District names need at least 2 letters", "error");
    setSaving(true);
    const r = await run(
      () =>
        adminShippingApi.save({
          zones: zones.map((z) => ({
            code: z.code,
            name: z.name,
            description: z.description,
            charge: z.charge,
            perKg: z.perKg,
            estimatedDays: z.estimatedDays,
            codAvailable: z.codAvailable,
            isActive: z.isActive,
          })),
          districtOverrides: clean.map((o) => ({ district: o.district.trim(), charge: o.charge })),
          freeShippingThreshold: freeOn && free > 0 ? free : null,
          includedWeightKg: weight,
          codChargePercent: codFee,
        }),
      "Delivery charges saved"
    );
    setSaving(false);
    if (r) onSaved(r.data);
  };

  const first = zones.find((z) => z.isActive) ?? zones[0];
  const exampleWeight = 2;
  const exampleValue = 1500;
  const example =
    freeOn && free > 0 && exampleValue >= free
      ? 0
      : (first?.charge ?? 0) + Math.ceil(Math.max(0, exampleWeight - weight)) * (first?.perKg ?? 0) + (exampleValue * codFee) / 100;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Delivery Charges" }]}
        title="Delivery Charges"
        description="Delivery fees by zone, weight and district, plus free delivery. Checkout uses these values right away."
        actions={
          <button onClick={() => void save()} disabled={saving} className={btn.brand}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {zones.map((z) => (
          <div key={z.code} className={`rounded-2xl bg-white p-5 ring-1 transition ${z.isActive ? "ring-slate-200/70" : "opacity-60 ring-slate-200"}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <input
                  aria-label="Zone name"
                  value={z.name}
                  maxLength={80}
                  onChange={(e) => patch(z.code, { name: e.target.value })}
                  className="w-full rounded-md border border-transparent px-1 text-sm font-black text-slate-900 hover:border-slate-200 focus:border-brand focus:outline-none"
                />
                <input
                  aria-label="Zone description"
                  value={z.description ?? ""}
                  maxLength={300}
                  onChange={(e) => patch(z.code, { description: e.target.value })}
                  className="mt-0.5 w-full rounded-md border border-transparent px-1 text-[11px] text-slate-500 hover:border-slate-200 focus:border-brand focus:outline-none"
                />
              </div>
              <button
                role="switch"
                aria-checked={z.isActive}
                aria-label={`Enable ${z.name}`}
                onClick={() => patch(z.code, { isActive: !z.isActive })}
                className={`relative h-5 w-9 shrink-0 rounded-full transition ${z.isActive ? "bg-brand" : "bg-slate-300"}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${z.isActive ? "left-[18px]" : "left-0.5"}`} />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <label className="text-[11px] font-bold text-slate-600">
                Base charge (৳)
                <input type="number" min={0} value={z.charge} onChange={(e) => patch(z.code, { charge: num(e.target.value) })} className={`${inputCls} mt-1 h-9`} />
              </label>
              <label className="text-[11px] font-bold text-slate-600">
                Extra per kg (৳)
                <input type="number" min={0} value={z.perKg} onChange={(e) => patch(z.code, { perKg: num(e.target.value) })} className={`${inputCls} mt-1 h-9`} />
              </label>
              <label className="text-[11px] font-bold text-slate-600">
                Min days
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={z.estimatedDays.min}
                  onChange={(e) => patch(z.code, { estimatedDays: { ...z.estimatedDays, min: Math.min(60, num(e.target.value)) } })}
                  className={`${inputCls} mt-1 h-9`}
                />
              </label>
              <label className="text-[11px] font-bold text-slate-600">
                Max days
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={z.estimatedDays.max}
                  onChange={(e) => patch(z.code, { estimatedDays: { ...z.estimatedDays, max: Math.min(60, num(e.target.value)) } })}
                  className={`${inputCls} mt-1 h-9`}
                />
              </label>
              <label className="col-span-2 flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-600">
                <input type="checkbox" checked={z.codAvailable} onChange={(e) => patch(z.code, { codAvailable: e.target.checked })} className="h-4 w-4 accent-brand" />
                Cash on delivery available
              </label>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200/70">
          <h2 className="text-base font-black text-slate-900">Rules</h2>
          <Switch checked={freeOn} onChange={setFreeOn} label="Free delivery over an order value" description="Order value after discounts. Applies to every zone." />
          {freeOn && (
            <label className="block text-xs font-bold text-slate-700">
              Free delivery threshold (৳)
              <input type="number" min={1} value={free} onChange={(e) => setFree(num(e.target.value))} className={`${inputCls} mt-1.5`} />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-bold text-slate-700">
              Weight included in base (kg)
              <input type="number" min={0} step="0.5" value={weight} onChange={(e) => setWeight(num(e.target.value))} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              COD charge (% of order)
              <input type="number" min={0} max={100} step="0.5" value={codFee} onChange={(e) => setCodFee(Math.min(100, num(e.target.value)))} className={`${inputCls} mt-1.5`} />
            </label>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
            <div className="mb-1 font-black uppercase tracking-wider text-slate-500">Example</div>A {exampleWeight} kg COD order of {formatPriceBDT(exampleValue)} — {first?.name}:{" "}
            <strong className="text-slate-900">{formatPriceBDT(example)}</strong> delivery (plus any flat COD charge set in Settings → Payments).
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-black text-slate-900">District overrides</h2>
            <button onClick={() => setOverrides((o) => [...o, { id: Date.now(), district: "", charge: first?.charge ?? 0 }])} className={btn.secondary}>
              <PlusIcon /> Add district
            </button>
          </div>
          <TableCard>
            <table className="w-full text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>District</th>
                  <th className={th}>Charge (৳)</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overrides.map((o) => (
                  <tr key={o.id}>
                    <td className={td}>
                      <input
                        aria-label="District"
                        value={o.district}
                        maxLength={80}
                        placeholder="District name"
                        onChange={(e) => setOverrides((all) => all.map((x) => (x.id === o.id ? { ...x, district: e.target.value } : x)))}
                        className={`${inputCls} h-9`}
                      />
                    </td>
                    <td className={td}>
                      <input
                        aria-label="Charge"
                        type="number"
                        min={0}
                        value={o.charge}
                        onChange={(e) => setOverrides((all) => all.map((x) => (x.id === o.id ? { ...x, charge: num(e.target.value) } : x)))}
                        className={`${inputCls} h-9 w-28`}
                      />
                    </td>
                    <td className={`${td} text-right`}>
                      <button onClick={() => setOverrides((all) => all.filter((x) => x.id !== o.id))} aria-label="Remove" className="rounded-lg p-2 text-rose-500 hover:bg-rose-50">
                        <TrashIcon />
                      </button>
                    </td>
                  </tr>
                ))}
                {!overrides.length && (
                  <tr>
                    <td colSpan={3} className="px-6 py-8 text-center text-sm text-slate-500">
                      No district overrides.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </TableCard>
          <p className="mt-2 text-xs text-slate-500">An override replaces the zone&apos;s base charge for that district.</p>
        </section>
      </div>
    </div>
  );
}

export default function DeliveryChargesPage() {
  return (
    <ClientOnly>
      <DeliveryChargesBody />
    </ClientOnly>
  );
}
