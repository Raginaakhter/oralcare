"use client";

import { useState } from "react";
import { productsApi, type ID } from "@/lib/api";
import { formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { useDebounced } from "./DemoKit";

/** What the pickers keep for a chosen product. */
export interface PickedProduct {
  id: ID;
  name: string;
  price: number;
}

/** Searches the real catalog (GET /products) and lets staff tick products. */
export function ProductPicker({
  value,
  onChange,
  single = false,
  label = "Products",
}: {
  value: PickedProduct[];
  onChange: (v: PickedProduct[]) => void;
  /** Only one product can be picked (e.g. a gift or a pre-order product). */
  single?: boolean;
  label?: string;
}) {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const res = useAsync(() => productsApi.list({ search: search || undefined, limit: 30, sort: "newest" }), [search]);
  const picked = new Set(value.map((p) => p.id));

  const toggle = (p: PickedProduct, on: boolean) => {
    if (single) return onChange(on ? [p] : []);
    onChange(on ? [...value, p] : value.filter((x) => x.id !== p.id));
  };

  return (
    <div>
      <div className="mb-1.5 text-xs font-bold text-slate-700">{label}</div>
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {value.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand-dark">
              {p.name}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => toggle(p, false)} className="text-brand-dark/60 hover:text-brand-dark">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search products by name or SKU…"
        className="mb-1.5 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-brand"
      />
      <div className="grid max-h-56 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">
        {res.error && <p className="col-span-full p-3 text-xs text-rose-600">{res.error}</p>}
        {!res.error && !res.data?.items.length && (
          <p className="col-span-full p-3 text-xs text-slate-500">{res.loading ? "Loading products…" : "No products found."}</p>
        )}
        {res.data?.items.map((p) => {
          const item = { id: p._id, name: p.productName, price: p.effectivePrice };
          return (
            <label
              key={p._id}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${picked.has(p._id) ? "bg-brand-soft" : "hover:bg-slate-50"}`}
            >
              <input
                type={single ? "radio" : "checkbox"}
                checked={picked.has(p._id)}
                onChange={(e) => toggle(item, e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span className="flex-1 font-semibold text-slate-800">{p.productName}</span>
              <span className="text-slate-500">{formatPriceBDT(p.effectivePrice)}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

/** `<input type="datetime-local">` value ↔ ISO string. */
export const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s ? new Date(s).toISOString() : null;
};

/** Number from a form field; empty → undefined. */
export const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? undefined : Number(s);
};
