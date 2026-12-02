"use client";

import { useState } from "react";
import { adminCombosApi, type Combo, type PromoState } from "@/lib/api";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, EditIcon, PlusIcon, StatusPill, TrashIcon } from "../AdminHeader";
import { Loader, Modal, Pagination, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { ChartIcon, ClientOnly, ErrorBox, NoData, SearchBox, SelectBox, StatCard, Switch, useDebounced } from "../DemoKit";
import { ProductPicker, fromLocalInput, num, toLocalInput, type PickedProduct } from "../ProductPicker";
import { GridIcon, TagIcon, WalletIcon } from "@/components/icons";

const HUES = ["from-teal-400 to-cyan-600", "from-violet-500 to-indigo-600", "from-pink-500 to-rose-500", "from-amber-400 to-orange-500", "from-sky-400 to-blue-600"];
const STATE_TONE: Record<PromoState, "success" | "info" | "neutral" | "warning"> = {
  running: "success",
  scheduled: "info",
  draft: "neutral",
  expired: "warning",
};

function CombosBody() {
  const run = useAdminAction();
  const toast = useAdminToast();
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [state, setState] = useState("");
  const [page, setPage] = useState(1);
  const list = useAsync(() => adminCombosApi.list({ search, state: state || undefined, page, limit: 24 }), [search, state, page]);
  const combos = list.data?.items ?? [];

  const [editing, setEditing] = useState<Combo | "new" | null>(null);
  const [picked, setPicked] = useState<PickedProduct[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const cur = editing && editing !== "new" ? editing : undefined;
  const regular = picked.reduce((s, p) => s + p.price * (qty[p.id] ?? 1), 0);

  const open = (c: Combo | "new") => {
    setEditing(c);
    if (c === "new") {
      setPicked([]);
      setQty({});
      setActive(true);
    } else {
      setPicked(c.items.map((i) => ({ id: i.product._id, name: i.product.productName, price: i.unitPrice })));
      setQty(Object.fromEntries(c.items.map((i) => [i.product._id, i.quantity])));
      setActive(c.isActive);
    }
  };

  const remove = async (c: Combo) => {
    if (!window.confirm(`Delete "${c.name}"?`)) return;
    if (await run(() => adminCombosApi.remove(c._id), "Combo deleted")) void list.reload();
  };

  const running = combos.filter((c) => c.state === "running");
  const sold = combos.reduce((s, c) => s + c.sold, 0);
  const avgSaving = combos.length
    ? Math.round((combos.reduce((s, c) => s + (c.regularTotal ? c.savings / c.regularTotal : 0), 0) / combos.length) * 100)
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Combos" }]}
        title="Combos"
        description="Bundle products and sell them at a combo price. Applied automatically when every item is in the cart."
        actions={
          <button onClick={() => open("new")} className={btn.primary}>
            <PlusIcon /> New combo
          </button>
        }
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="teal" icon={<GridIcon className="h-4 w-4" />} label="Running combos" value={String(running.length)} sub={`${list.data?.total ?? 0} total`} />
        <StatCard tone="violet" icon={<TagIcon className="h-4 w-4" />} label="Combos sold" value={String(sold)} sub="on this page" />
        <StatCard tone="pink" icon={<WalletIcon className="h-4 w-4" />} label="Combo revenue" value={formatPriceBDT(combos.reduce((s, c) => s + c.sold * c.price, 0))} sub="sold × combo price" />
        <StatCard tone="amber" icon={<ChartIcon />} label="Avg. customer saving" value={avgSaving === null ? "—" : `${avgSaving}%`} />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap gap-2">
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          placeholder="Search combos…"
        />
        <SelectBox
          label="State"
          value={state}
          onChange={(v) => {
            setState(v);
            setPage(1);
          }}
          options={[
            { value: "", label: "All states" },
            { value: "running", label: "Running" },
            { value: "scheduled", label: "Scheduled" },
            { value: "draft", label: "Draft / hidden" },
            { value: "expired", label: "Expired" },
          ]}
        />
      </div>

      {list.loading && !list.data ? (
        <Loader />
      ) : !combos.length ? (
        <NoData>No combos yet. Create one with “New combo”.</NoData>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {combos.map((c, idx) => (
            <article key={c._id} className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className={`bg-gradient-to-br ${HUES[idx % HUES.length]} p-5 text-white`}>
                <div className="flex items-start justify-between">
                  <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-black uppercase ring-1 ring-white/30">{c.items.length} items</span>
                  {c.savings > 0 && (
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-black text-rose-600">Save {formatPriceBDT(c.savings)}</span>
                  )}
                </div>
                <h3 className="mt-5 text-lg font-black">{c.name}</h3>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-black">{formatPriceBDT(c.price)}</span>
                  <span className="text-sm text-white/70 line-through">{formatPriceBDT(c.regularTotal)}</span>
                </div>
              </div>
              <div className="p-5">
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {c.items.map((i) => (
                    <li key={`${i.product._id}${i.variationId ?? ""}`} className="flex justify-between gap-2">
                      <span className="truncate">
                        • {i.product.productName}
                        {i.quantity > 1 && ` × ${i.quantity}`}
                      </span>
                      <span className="shrink-0 text-slate-400">{formatPriceBDT(i.unitPrice * i.quantity)}</span>
                    </li>
                  ))}
                </ul>
                {(c.startsAt || c.endsAt) && (
                  <p className="mt-3 text-[11px] text-slate-400">
                    {formatDate(c.startsAt)} → {formatDate(c.endsAt)}
                  </p>
                )}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={STATE_TONE[c.state]}>{c.state}</StatusPill>
                    <span className="text-[11px] text-slate-400">
                      {c.sold} sold · {c.stockLeft === null ? "no stock limit" : `${c.stockLeft} left`}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => open(c)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                      <EditIcon />
                    </button>
                    <button onClick={() => void remove(c)} aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50">
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {list.data && list.data.totalPages > 1 && (
        <div className="mt-4 rounded-2xl bg-white ring-1 ring-slate-200/70">
          <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />
        </div>
      )}

      {editing && (
        <Modal title={cur ? `Edit ${cur.name}` : "New combo"} onClose={() => setEditing(null)} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (picked.length < 2) return toast("Pick at least 2 products", "error");
              const fd = new FormData(e.currentTarget);
              const stock = num(fd.get("stock"));
              const body = {
                name: String(fd.get("name")).trim(),
                description: String(fd.get("description") ?? "").trim() || undefined,
                items: picked.map((p) => ({ product: p.id, quantity: qty[p.id] ?? 1 })),
                price: Number(fd.get("price")),
                stock: stock === undefined ? null : stock,
                startsAt: fromLocalInput(fd.get("startsAt")),
                endsAt: fromLocalInput(fd.get("endsAt")),
                isActive: active,
                displayOrder: num(fd.get("displayOrder")) ?? 0,
              };
              setSaving(true);
              const r = await run(() => (cur ? adminCombosApi.update(cur._id, body) : adminCombosApi.create(body)), cur ? "Combo updated" : "Combo created");
              setSaving(false);
              if (r) {
                setEditing(null);
                void list.reload();
              }
            }}
            className="space-y-4"
          >
            <label className="block text-xs font-bold text-slate-700">
              Combo name
              <input name="name" required minLength={2} maxLength={160} defaultValue={cur?.name} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Description
              <textarea name="description" rows={2} maxLength={2000} defaultValue={cur?.description} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <ProductPicker value={picked} onChange={setPicked} label="Products in this combo (at least 2)" />
            {picked.length > 0 && (
              <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
                {picked.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex-1 truncate font-semibold text-slate-800">{p.name}</span>
                    <span className="text-slate-500">{formatPriceBDT(p.price)} ×</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      aria-label={`Quantity of ${p.name}`}
                      value={qty[p.id] ?? 1}
                      onChange={(e) => setQty((s) => ({ ...s, [p.id]: Math.max(1, Number(e.target.value) || 1) }))}
                      className="h-8 w-16 rounded-lg border border-slate-200 px-2"
                    />
                  </div>
                ))}
                <p className="pt-1 text-xs text-slate-500">
                  Regular total: <strong>{formatPriceBDT(regular)}</strong>
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-bold text-slate-700">
                Combo price (৳)
                <input name="price" type="number" min={1} step="any" required defaultValue={cur?.price} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Stock (empty = no limit)
                <input name="stock" type="number" min={0} defaultValue={cur?.stock ?? ""} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Display order
                <input name="displayOrder" type="number" min={0} defaultValue={cur?.displayOrder ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Starts (optional)
                <input name="startsAt" type="datetime-local" defaultValue={toLocalInput(cur?.startsAt)} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Ends (optional)
                <input name="endsAt" type="datetime-local" defaultValue={toLocalInput(cur?.endsAt)} className={`${inputCls} mt-1.5`} />
              </label>
            </div>
            <Switch checked={active} onChange={setActive} label="Active" description="Off = saved as a draft and not applied in carts." />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save combo"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function CombosPage() {
  return (
    <ClientOnly>
      <CombosBody />
    </ClientOnly>
  );
}
