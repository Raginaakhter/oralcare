"use client";

import { useState } from "react";
import { adminFlashSalesApi, type FlashSale, type FlashSaleInput, type FlashState } from "@/lib/api";
import { formatDateTime, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, EditIcon, PlusIcon, StatusPill, TrashIcon } from "../AdminHeader";
import { Loader, Modal, Pagination, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { BoltIcon, ClientOnly, ClockIcon, ErrorBox, NoData, SearchBox, StatCard, Switch, Tabs, useDebounced } from "../DemoKit";
import { ProductPicker, fromLocalInput, num, toLocalInput, type PickedProduct } from "../ProductPicker";
import { TagIcon, WalletIcon } from "@/components/icons";

const TONE: Record<FlashState, "success" | "info" | "neutral" | "warning"> = { live: "success", scheduled: "info", draft: "neutral", ended: "warning" };

function FlashSalesBody() {
  const run = useAdminAction();
  const toast = useAdminToast();
  const [tab, setTab] = useState<"all" | FlashState>("all");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const list = useAsync(() => adminFlashSalesApi.list({ state: tab === "all" ? undefined : tab, search, page, limit: 20 }), [tab, search, page]);
  const sales = list.data?.items ?? [];

  const [editing, setEditing] = useState<FlashSale | "new" | null>(null);
  const [products, setProducts] = useState<PickedProduct[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const cur = editing && editing !== "new" ? editing : undefined;

  const open = (s: FlashSale | "new") => {
    setEditing(s);
    setProducts(s === "new" ? [] : s.products.map((p) => ({ id: p._id, name: p.productName, price: p.salePrice ?? p.regularPrice })));
    setActive(s === "new" ? true : s.isActive);
  };

  const remove = async (s: FlashSale) => {
    if (!window.confirm(`Delete "${s.name}"?`)) return;
    if (await run(() => adminFlashSalesApi.remove(s._id), "Flash sale deleted")) void list.reload();
  };

  const live = sales.filter((s) => s.state === "live");

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Flash Sales" }]}
        title="Flash Sales"
        description="Time-limited % off the regular price on chosen products, until the end time or the unit cap."
        actions={
          <button onClick={() => open("new")} className={btn.primary}>
            <PlusIcon /> New flash sale
          </button>
        }
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="pink" icon={<BoltIcon />} label="Live now" value={String(live.length)} sub={`${list.data?.total ?? 0} sales`} />
        <StatCard tone="sky" icon={<ClockIcon />} label="Scheduled" value={String(sales.filter((s) => s.state === "scheduled").length)} />
        <StatCard tone="violet" icon={<TagIcon className="h-4 w-4" />} label="Units sold" value={String(sales.reduce((n, s) => n + s.sold, 0))} />
        <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Revenue" value={formatPriceBDT(sales.reduce((n, s) => n + s.revenue, 0))} />
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          tabs={[
            { value: "all", label: "All" },
            { value: "live", label: "Live" },
            { value: "scheduled", label: "Scheduled" },
            { value: "draft", label: "Draft" },
            { value: "ended", label: "Ended" },
          ]}
        />
        <SearchBox
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
          placeholder="Search sales…"
        />
      </div>

      {list.loading && !list.data ? (
        <Loader />
      ) : !sales.length ? (
        <NoData>No flash sales yet.</NoData>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {sales.map((s) => {
            const pct = s.stockCap ? Math.min(100, Math.round((s.sold / s.stockCap) * 100)) : null;
            return (
              <article key={s._id} className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200/70">
                <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-rose-500 to-orange-500 p-5 text-white">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">{s.discountPercent}% off</div>
                    <h3 className="mt-1 text-lg font-black">{s.name}</h3>
                    <div className="mt-1 text-xs text-white/80">
                      {formatDateTime(s.startsAt)} → {formatDateTime(s.endsAt)}
                    </div>
                  </div>
                  <StatusPill tone={TONE[s.state]}>{s.state}</StatusPill>
                </div>
                <div className="p-5">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div>
                      <div className="text-lg font-black text-slate-900">{s.sold}</div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">units sold</div>
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900">{s.orderCount}</div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">orders</div>
                    </div>
                    <div>
                      <div className="text-lg font-black text-slate-900">{formatPriceBDT(s.revenue)}</div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">revenue</div>
                    </div>
                  </div>
                  {pct !== null && (
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                        <span>Unit cap</span>
                        <span>
                          {s.sold} / {s.stockCap}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {s.products.slice(0, 6).map((p) => (
                      <span key={p._id} className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        {p.productName}
                      </span>
                    ))}
                    {s.products.length > 6 && <span className="px-1 text-[11px] text-slate-500">+{s.products.length - 6} more</span>}
                  </div>
                  <div className="mt-4 flex justify-end gap-1 border-t border-slate-100 pt-3">
                    <button onClick={() => open(s)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                      <EditIcon />
                    </button>
                    <button onClick={() => void remove(s)} aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50">
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {list.data && list.data.totalPages > 1 && (
        <div className="mt-4 rounded-2xl bg-white ring-1 ring-slate-200/70">
          <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />
        </div>
      )}

      {editing && (
        <Modal title={cur ? `Edit ${cur.name}` : "New flash sale"} onClose={() => setEditing(null)} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!products.length) return toast("Add at least one product", "error");
              const fd = new FormData(e.currentTarget);
              const startsAt = fromLocalInput(fd.get("startsAt"));
              const endsAt = fromLocalInput(fd.get("endsAt"));
              if (!startsAt || !endsAt) return toast("Set the start and end time", "error");
              const body: FlashSaleInput = {
                name: String(fd.get("name")).trim(),
                description: String(fd.get("description") ?? "").trim() || undefined,
                discountPercent: Number(fd.get("discountPercent")),
                products: products.map((p) => p.id),
                startsAt,
                endsAt,
                stockCap: num(fd.get("stockCap")) ?? 0,
                isActive: active,
              };
              setSaving(true);
              const r = await run(() => (cur ? adminFlashSalesApi.update(cur._id, body) : adminFlashSalesApi.create(body)), cur ? "Flash sale updated" : "Flash sale created");
              setSaving(false);
              if (r) {
                setEditing(null);
                void list.reload();
              }
            }}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                Name
                <input name="name" required minLength={2} maxLength={160} defaultValue={cur?.name} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                Description
                <textarea name="description" rows={2} maxLength={1000} defaultValue={cur?.description} className={`${inputCls} mt-1.5 h-auto py-2`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Discount (% off regular price)
                <input name="discountPercent" type="number" min={1} max={95} step="any" required defaultValue={cur?.discountPercent} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Unit cap (0 = no cap)
                <input name="stockCap" type="number" min={0} defaultValue={cur?.stockCap ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Starts
                <input name="startsAt" type="datetime-local" required defaultValue={toLocalInput(cur?.startsAt)} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Ends
                <input name="endsAt" type="datetime-local" required defaultValue={toLocalInput(cur?.endsAt)} className={`${inputCls} mt-1.5`} />
              </label>
            </div>
            <ProductPicker value={products} onChange={setProducts} label="Products in this sale" />
            <Switch checked={active} onChange={setActive} label="Active" description="Off = saved as a draft." />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save flash sale"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function FlashSalesPage() {
  return (
    <ClientOnly>
      <FlashSalesBody />
    </ClientOnly>
  );
}
