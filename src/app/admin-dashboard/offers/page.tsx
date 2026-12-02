"use client";

import { useState } from "react";
import { adminOffersApi, brandsApi, categoriesApi, type Offer, type OfferInput, type OfferScope, type OfferType, type PromoState } from "@/lib/api";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, EditIcon, PlusIcon, StatusPill, TrashIcon } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { BoltIcon, ClientOnly, ErrorBox, SearchBox, SelectBox, StatCard, Switch, TableCard, Tabs, td, th, theadRow, useDebounced } from "../DemoKit";
import { ProductPicker, fromLocalInput, num, toLocalInput, type PickedProduct } from "../ProductPicker";
import { TagIcon, WalletIcon } from "@/components/icons";

const TYPES: { value: OfferType; label: string }[] = [
  { value: "percent", label: "% off" },
  { value: "flat", label: "Flat ৳ off" },
  { value: "bogo", label: "Buy X get Y" },
  { value: "free_gift", label: "Free gift" },
  { value: "free_shipping", label: "Free delivery" },
];
const TYPE_LABEL = Object.fromEntries(TYPES.map((t) => [t.value, t.label])) as Record<OfferType, string>;
const STATE_TONE: Record<PromoState, "success" | "info" | "neutral" | "warning"> = {
  running: "success",
  scheduled: "info",
  draft: "neutral",
  expired: "warning",
};

type Ref = string | { _id: string; name?: string; productName?: string };
const refId = (r: Ref) => (typeof r === "string" ? r : r._id);
const refName = (r: Ref) => (typeof r === "string" ? r : (r.productName ?? r.name ?? r._id));

function summary(o: Offer) {
  switch (o.type) {
    case "percent":
      return `${o.value}% off${o.maxDiscountAmount ? ` (max ${formatPriceBDT(o.maxDiscountAmount)})` : ""}`;
    case "flat":
      return `${formatPriceBDT(o.value)} off`;
    case "bogo":
      return `Buy ${o.buyQuantity} get ${o.getQuantity} free`;
    case "free_gift":
      return `Free gift${o.giftProduct ? `: ${refName(o.giftProduct as Ref)}` : ""} × ${o.giftQuantity}`;
    default:
      return "Free delivery";
  }
}

function OffersBody() {
  const run = useAdminAction();
  const toast = useAdminToast();
  const [tab, setTab] = useState<"all" | PromoState>("all");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const list = useAsync(
    () => adminOffersApi.list({ state: tab === "all" ? undefined : tab, type: type || undefined, search, page, limit: 20 }),
    [tab, type, search, page]
  );
  const cats = useAsync(() => categoriesApi.list({ limit: 100 }), []);
  const brands = useAsync(() => brandsApi.list({ limit: 100 }), []);

  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  const [kind, setKind] = useState<OfferType>("percent");
  const [scope, setScope] = useState<OfferScope>("all");
  const [products, setProducts] = useState<PickedProduct[]>([]);
  const [scopeIds, setScopeIds] = useState<string[]>([]);
  const [gift, setGift] = useState<PickedProduct[]>([]);
  const [active, setActive] = useState(true);
  const [badge, setBadge] = useState(true);
  const [saving, setSaving] = useState(false);
  const cur = editing && editing !== "new" ? editing : undefined;

  const open = async (o: Offer | "new") => {
    if (o === "new") {
      setKind("percent");
      setScope("all");
      setProducts([]);
      setScopeIds([]);
      setGift([]);
      setActive(true);
      setBadge(true);
      setEditing("new");
      return;
    }
    // The single-offer endpoint fills in product / category / brand names.
    const full = (await run(() => adminOffersApi.get(o._id))) ?? o;
    setKind(full.type);
    setScope(full.appliesTo);
    setProducts((full.products as Ref[]).map((p) => ({ id: refId(p), name: refName(p), price: 0 })));
    setScopeIds(full.appliesTo === "categories" ? (full.categories as Ref[]).map(refId) : full.appliesTo === "brands" ? (full.brands as Ref[]).map(refId) : []);
    setGift(full.giftProduct ? [{ id: refId(full.giftProduct as Ref), name: refName(full.giftProduct as Ref), price: 0 }] : []);
    setActive(full.isActive);
    setBadge(full.showBadge);
    setEditing(full);
  };

  const remove = async (o: Offer) => {
    if (!window.confirm(`Delete "${o.title}"?`)) return;
    if (await run(() => adminOffersApi.remove(o._id), "Offer deleted")) void list.reload();
  };

  const toggle = async (o: Offer) => {
    if (await run(() => adminOffersApi.update(o._id, { isActive: !o.isActive }), o.isActive ? "Offer paused" : "Offer activated")) void list.reload();
  };

  const rows = list.data?.items ?? [];
  const scopeOptions = scope === "categories" ? (cats.data?.items ?? []) : scope === "brands" ? (brands.data?.items ?? []) : [];

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Offers" }]}
        title="Offers"
        description="Automatic discounts on the cart and checkout. The single best discount applies; free delivery and gifts stack on top."
        actions={
          <button onClick={() => void open("new")} className={btn.primary}>
            <PlusIcon /> New offer
          </button>
        }
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="teal" icon={<BoltIcon />} label="Running" value={String(rows.filter((o) => o.state === "running").length)} sub={`${list.data?.total ?? 0} offers`} />
        <StatCard tone="sky" icon={<TagIcon className="h-4 w-4" />} label="Scheduled" value={String(rows.filter((o) => o.state === "scheduled").length)} />
        <StatCard tone="violet" icon={<TagIcon className="h-4 w-4" />} label="Times used" value={String(rows.reduce((s, o) => s + o.usageCount, 0))} />
        <StatCard tone="pink" icon={<WalletIcon className="h-4 w-4" />} label="Discount given" value={formatPriceBDT(rows.reduce((s, o) => s + o.totalDiscount, 0))} />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          tabs={[
            { value: "all", label: "All" },
            { value: "running", label: "Running" },
            { value: "scheduled", label: "Scheduled" },
            { value: "draft", label: "Draft / paused" },
            { value: "expired", label: "Expired" },
          ]}
        />
        <TableCard
          toolbar={
            <>
              <SearchBox
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setPage(1);
                }}
                placeholder="Search offers…"
              />
              <SelectBox
                label="Type"
                value={type}
                onChange={(v) => {
                  setType(v);
                  setPage(1);
                }}
                options={[{ value: "", label: "All types" }, ...TYPES]}
              />
            </>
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
                  <th className={th}>Offer</th>
                  <th className={th}>Deal</th>
                  <th className={th}>Applies to</th>
                  <th className={th}>Dates</th>
                  <th className={`${th} text-right`}>Used</th>
                  <th className={th}>State</th>
                  <th className={`${th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50">
                    <td className={td}>
                      <div className="font-bold text-slate-900">{o.title}</div>
                      {o.showBadge && o.badgeText && <span className="mt-1 inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-600">{o.badgeText}</span>}
                    </td>
                    <td className={`${td} text-xs text-slate-700`}>
                      <div className="font-semibold">{TYPE_LABEL[o.type]}</div>
                      <div className="text-slate-500">{summary(o)}</div>
                      {o.minOrderAmount > 0 && <div className="text-slate-400">min. order {formatPriceBDT(o.minOrderAmount)}</div>}
                    </td>
                    <td className={`${td} text-xs capitalize text-slate-600`}>
                      {o.appliesTo === "all" ? "Whole store" : `${o[o.appliesTo].length} ${o.appliesTo}`}
                    </td>
                    <td className={`${td} text-xs text-slate-500`}>
                      {o.startsAt || o.endsAt ? `${formatDate(o.startsAt)} → ${formatDate(o.endsAt)}` : "Always"}
                    </td>
                    <td className={`${td} text-right text-xs`}>
                      <div className="font-bold text-slate-900">{o.usageCount}×</div>
                      <div className="text-slate-500">{formatPriceBDT(o.totalDiscount)}</div>
                    </td>
                    <td className={td}>
                      <StatusPill tone={STATE_TONE[o.state]}>{o.state}</StatusPill>
                    </td>
                    <td className={td}>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => void toggle(o)} className="rounded-lg px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100">
                          {o.isActive ? "Pause" : "Activate"}
                        </button>
                        <button onClick={() => void open(o)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                          <EditIcon />
                        </button>
                        <button onClick={() => void remove(o)} aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50">
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {list.data && !rows.length && <EmptyRow colSpan={7}>No offers yet.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
      </div>

      {editing && (
        <Modal title={cur ? `Edit ${cur.title}` : "New offer"} onClose={() => setEditing(null)} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              if (scope === "products" && !products.length) return toast("Pick at least one product", "error");
              if ((scope === "categories" || scope === "brands") && !scopeIds.length) return toast(`Pick at least one ${scope.slice(0, -1)}`, "error");
              if (kind === "free_gift" && !gift.length) return toast("Pick the gift product", "error");
              const body: OfferInput = {
                title: String(fd.get("title")).trim(),
                description: String(fd.get("description") ?? "").trim() || undefined,
                type: kind,
                value: kind === "percent" || kind === "flat" ? Number(fd.get("value")) : 0,
                maxDiscountAmount: kind === "percent" ? (num(fd.get("maxDiscountAmount")) ?? null) : null,
                appliesTo: scope,
                products: scope === "products" ? products.map((p) => p.id) : [],
                categories: scope === "categories" ? scopeIds : [],
                brands: scope === "brands" ? scopeIds : [],
                minOrderAmount: num(fd.get("minOrderAmount")) ?? 0,
                buyQuantity: kind === "bogo" ? (num(fd.get("buyQuantity")) ?? 1) : 1,
                getQuantity: kind === "bogo" ? (num(fd.get("getQuantity")) ?? 1) : 1,
                giftProduct: kind === "free_gift" ? gift[0].id : null,
                giftQuantity: kind === "free_gift" ? (num(fd.get("giftQuantity")) ?? 1) : 1,
                startsAt: fromLocalInput(fd.get("startsAt")),
                endsAt: fromLocalInput(fd.get("endsAt")),
                isActive: active,
                showBadge: badge,
                badgeText: String(fd.get("badgeText") ?? "").trim() || undefined,
              };
              setSaving(true);
              const r = await run(() => (cur ? adminOffersApi.update(cur._id, body) : adminOffersApi.create(body)), cur ? "Offer updated" : "Offer created");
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
                Title
                <input name="title" required minLength={2} maxLength={160} defaultValue={cur?.title} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700 sm:col-span-2">
                Description
                <textarea name="description" rows={2} maxLength={1000} defaultValue={cur?.description} className={`${inputCls} mt-1.5 h-auto py-2`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Offer type
                <select value={kind} onChange={(e) => setKind(e.target.value as OfferType)} className={`${inputCls} mt-1.5`}>
                  {TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              {(kind === "percent" || kind === "flat") && (
                <label className="block text-xs font-bold text-slate-700">
                  {kind === "percent" ? "Discount (%)" : "Discount (৳)"}
                  <input name="value" type="number" required min={1} max={kind === "percent" ? 100 : undefined} step="any" defaultValue={cur?.value} className={`${inputCls} mt-1.5`} />
                </label>
              )}
              {kind === "percent" && (
                <label className="block text-xs font-bold text-slate-700">
                  Max discount (৳, optional)
                  <input name="maxDiscountAmount" type="number" min={1} step="any" defaultValue={cur?.maxDiscountAmount ?? ""} className={`${inputCls} mt-1.5`} />
                </label>
              )}
              {kind === "bogo" && (
                <>
                  <label className="block text-xs font-bold text-slate-700">
                    Buy quantity
                    <input name="buyQuantity" type="number" min={1} max={100} required defaultValue={cur?.buyQuantity ?? 1} className={`${inputCls} mt-1.5`} />
                  </label>
                  <label className="block text-xs font-bold text-slate-700">
                    Get free
                    <input name="getQuantity" type="number" min={1} max={100} required defaultValue={cur?.getQuantity ?? 1} className={`${inputCls} mt-1.5`} />
                  </label>
                </>
              )}
              {kind === "free_gift" && (
                <label className="block text-xs font-bold text-slate-700">
                  Gift quantity
                  <input name="giftQuantity" type="number" min={1} max={20} required defaultValue={cur?.giftQuantity ?? 1} className={`${inputCls} mt-1.5`} />
                </label>
              )}
              <label className="block text-xs font-bold text-slate-700">
                Minimum order (৳)
                <input name="minOrderAmount" type="number" min={0} step="any" defaultValue={cur?.minOrderAmount ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
            </div>

            {kind === "free_gift" && <ProductPicker value={gift} onChange={setGift} single label="Gift product" />}

            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-700">Applies to</div>
              <div className="flex flex-wrap gap-1.5">
                {(["all", "products", "categories", "brands"] as const).map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => {
                      setScope(s);
                      setScopeIds([]);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${scope === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                  >
                    {s === "all" ? "Whole store" : s}
                  </button>
                ))}
              </div>
            </div>
            {scope === "products" && <ProductPicker value={products} onChange={setProducts} label="Products" />}
            {(scope === "categories" || scope === "brands") && (
              <div className="grid max-h-48 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 sm:grid-cols-2">
                {!scopeOptions.length && <p className="col-span-full p-3 text-xs text-slate-500">Nothing to pick.</p>}
                {scopeOptions.map((c) => (
                  <label key={c._id} className={`flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${scopeIds.includes(c._id) ? "bg-brand-soft" : "hover:bg-slate-50"}`}>
                    <input
                      type="checkbox"
                      checked={scopeIds.includes(c._id)}
                      onChange={(e) => setScopeIds((s) => (e.target.checked ? [...s, c._id] : s.filter((x) => x !== c._id)))}
                      className="h-4 w-4 accent-brand"
                    />
                    <span className="font-semibold text-slate-800">{c.name}</span>
                  </label>
                ))}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-bold text-slate-700">
                Starts (optional)
                <input name="startsAt" type="datetime-local" defaultValue={toLocalInput(cur?.startsAt)} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Ends (optional)
                <input name="endsAt" type="datetime-local" defaultValue={toLocalInput(cur?.endsAt)} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Badge text
                <input name="badgeText" maxLength={60} defaultValue={cur?.badgeText} placeholder="e.g. 10% OFF" className={`${inputCls} mt-1.5`} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Switch checked={active} onChange={setActive} label="Active" description="Off = draft, not applied." />
              <Switch checked={badge} onChange={setBadge} label="Show badge" description="Badge on product cards." />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save offer"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function OffersPage() {
  return (
    <ClientOnly>
      <OffersBody />
    </ClientOnly>
  );
}
