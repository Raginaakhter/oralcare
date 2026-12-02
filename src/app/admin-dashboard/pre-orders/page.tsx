"use client";

import { useState } from "react";
import Link from "next/link";
import { adminPreOrdersApi, type PreOrder, type PreOrderProduct, type PreOrderStatus, type ShippingMethodCode } from "@/lib/api";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync, useShippingMethods } from "@/lib/hooks";
import { AdminHeader, EditIcon, PlusIcon, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { Avatar, ClientOnly, ClockIcon, ErrorBox, SearchBox, StatCard, Switch, TableCard, Tabs, td, th, theadRow, useDebounced } from "../DemoKit";
import { ProductPicker, num, type PickedProduct } from "../ProductPicker";
import { TagIcon, TruckIcon, WalletIcon } from "@/components/icons";

const STATE: Record<PreOrderStatus, { label: string; tone: "warning" | "success" | "info" | "neutral" }> = {
  awaiting_stock: { label: "Awaiting stock", tone: "warning" },
  ready: { label: "Ready", tone: "success" },
  converted: { label: "Converted to order", tone: "info" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const dateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");

function PreOrdersBody() {
  const run = useAdminAction();
  const toast = useAdminToast();
  const shipping = useShippingMethods();
  const [view, setView] = useState<"requests" | "products">("requests");
  const [tab, setTab] = useState<"all" | PreOrderStatus>("all");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const [pPage, setPPage] = useState(1);

  const orders = useAsync(
    () => adminPreOrdersApi.list({ status: tab === "all" ? undefined : tab, search, page, limit: 20 }),
    [tab, search, page]
  );
  const products = useAsync(() => adminPreOrdersApi.products({ search, page: pPage, limit: 20 }), [search, pPage]);
  const counts = orders.data?.counts ?? { awaiting_stock: 0, ready: 0, converted: 0, cancelled: 0 };

  const [editing, setEditing] = useState<PreOrderProduct | "new" | null>(null);
  const [picked, setPicked] = useState<PickedProduct[]>([]);
  const [isOpen, setIsOpen] = useState(true);
  const [converting, setConverting] = useState<PreOrder | null>(null);
  const [saving, setSaving] = useState(false);
  const cur = editing && editing !== "new" ? editing : undefined;

  const openEditor = (p: PreOrderProduct | "new") => {
    setEditing(p);
    setPicked([]);
    setIsOpen(p === "new" ? true : p.isOpen);
  };

  const setStatus = async (o: PreOrder, status: "ready" | "cancelled" | "awaiting_stock") => {
    if (status === "cancelled" && !window.confirm(`Cancel ${o.preOrderNumber}? The booked units are released.`)) return;
    const r = await run(
      () => adminPreOrdersApi.setStatus(o._id, { status, notifyCustomer: true }),
      (res) => res.message ?? "Pre-order updated"
    );
    if (r) void orders.reload();
  };

  const deposits = (orders.data?.items ?? []).filter((o) => o.status === "awaiting_stock" || o.status === "ready").reduce((s, o) => s + o.deposit, 0);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Pre-Orders" }]}
        title="Pre-Orders"
        description="Take bookings for products that are not in stock yet, then turn them into real orders when stock arrives."
        actions={
          <button onClick={() => openEditor("new")} className={btn.primary}>
            <PlusIcon /> Open pre-order
          </button>
        }
      />
      {orders.error && <ErrorBox error={orders.error} onRetry={orders.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="amber" icon={<ClockIcon />} label="Awaiting stock" value={String(counts.awaiting_stock)} />
        <StatCard tone="teal" icon={<TruckIcon className="h-4 w-4" />} label="Ready" value={String(counts.ready)} sub="waiting to be converted" />
        <StatCard tone="violet" icon={<WalletIcon className="h-4 w-4" />} label="Deposits (this page)" value={formatPriceBDT(deposits)} sub="recorded for reference" />
        <StatCard tone="sky" icon={<TagIcon className="h-4 w-4" />} label="Converted" value={String(counts.converted)} sub="became orders" />
      </div>

      <div className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={view}
            onChange={setView}
            tabs={[
              { value: "requests", label: "Bookings" },
              { value: "products", label: "Pre-order products", count: products.data?.total },
            ]}
          />
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
              setPPage(1);
            }}
            placeholder={view === "requests" ? "Booking no, customer, phone, product…" : "Search products…"}
          />
        </div>

        {view === "requests" ? (
          <>
            <Tabs
              value={tab}
              onChange={(v) => {
                setTab(v);
                setPage(1);
              }}
              tabs={[
                { value: "all", label: "All" },
                ...(Object.keys(STATE) as PreOrderStatus[]).map((s) => ({ value: s, label: STATE[s].label, count: counts[s] })),
              ]}
            />
            <TableCard
              footer={
                orders.data && orders.data.totalPages > 1 ? (
                  <Pagination page={orders.data.page} totalPages={orders.data.totalPages} total={orders.data.total} onChange={setPage} />
                ) : null
              }
            >
              {orders.loading && !orders.data ? (
                <Loader />
              ) : (
                <table className="w-full min-w-[960px] text-sm">
                  <thead>
                    <tr className={theadRow}>
                      <th className={th}>Booking</th>
                      <th className={th}>Customer</th>
                      <th className={th}>Product</th>
                      <th className={`${th} text-right`}>Amount</th>
                      <th className={th}>Expected</th>
                      <th className={th}>Status</th>
                      <th className={`${th} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.data?.items.map((o) => (
                      <tr key={o._id} className="hover:bg-slate-50">
                        <td className={td}>
                          <div className="font-bold text-slate-900">{o.preOrderNumber}</div>
                          <div className="text-xs text-slate-500">{formatDate(o.createdAt)}</div>
                        </td>
                        <td className={td}>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={o.customerName} className="h-8 w-8" />
                            <div>
                              <div className="font-semibold text-slate-800">{o.customerName}</div>
                              <div className="text-xs text-slate-500">{o.phone ?? o.customerEmail}</div>
                            </div>
                          </div>
                        </td>
                        <td className={`${td} text-slate-700`}>
                          {o.productName} <span className="text-slate-400">× {o.quantity}</span>
                        </td>
                        <td className={`${td} text-right`}>
                          <div className="font-bold text-slate-900">{formatPriceBDT(o.unitPrice * o.quantity)}</div>
                          {o.deposit > 0 && <div className="text-xs text-slate-500">deposit {formatPriceBDT(o.deposit)}</div>}
                        </td>
                        <td className={`${td} text-xs text-slate-600`}>{formatDate(o.expectedDate)}</td>
                        <td className={td}>
                          <StatusPill tone={STATE[o.status].tone}>{STATE[o.status].label}</StatusPill>
                        </td>
                        <td className={td}>
                          <div className="flex justify-end gap-1">
                            {o.status === "awaiting_stock" && (
                              <button onClick={() => void setStatus(o, "ready")} className={btn.secondary}>
                                Mark ready
                              </button>
                            )}
                            {(o.status === "awaiting_stock" || o.status === "ready") && (
                              <>
                                <button onClick={() => setConverting(o)} className={btn.brand}>
                                  Convert
                                </button>
                                <button onClick={() => void setStatus(o, "cancelled")} className={btn.danger}>
                                  Cancel
                                </button>
                              </>
                            )}
                            {o.status === "converted" && o.order && (
                              <Link href={`/admin-dashboard/orders/${o.order}`} className={btn.secondary}>
                                View order
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {orders.data && !orders.data.items.length && <EmptyRow colSpan={7}>No pre-orders.</EmptyRow>}
                  </tbody>
                </table>
              )}
            </TableCard>
          </>
        ) : (
          <TableCard
            footer={
              products.data && products.data.totalPages > 1 ? (
                <Pagination page={products.data.page} totalPages={products.data.totalPages} total={products.data.total} onChange={setPPage} />
              ) : null
            }
          >
            {products.error && <ErrorBox error={products.error} onRetry={products.reload} />}
            {products.loading && !products.data ? (
              <Loader />
            ) : (
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className={theadRow}>
                    <th className={th}>Product</th>
                    <th className={`${th} text-right`}>Price</th>
                    <th className={`${th} text-right`}>Deposit</th>
                    <th className={th}>Expected</th>
                    <th className={th}>Booked</th>
                    <th className={th}>Status</th>
                    <th className={`${th} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.data?.items.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className={`${td} font-bold text-slate-900`}>{p.product?.productName}</td>
                      <td className={`${td} text-right`}>{formatPriceBDT(p.price)}</td>
                      <td className={`${td} text-right`}>{p.deposit ? formatPriceBDT(p.deposit) : "—"}</td>
                      <td className={`${td} text-xs text-slate-600`}>{formatDate(p.expectedDate)}</td>
                      <td className={`${td} text-xs text-slate-600`}>
                        {p.booked}
                        {p.limit ? ` / ${p.limit}` : " (no limit)"}
                      </td>
                      <td className={td}>
                        <StatusPill tone={p.isOpen ? "success" : "neutral"}>{p.isOpen ? "Open" : "Closed"}</StatusPill>
                      </td>
                      <td className={td}>
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={async () => {
                              if (await run(() => adminPreOrdersApi.updateProduct(p._id, { isOpen: !p.isOpen }), p.isOpen ? "Pre-order closed" : "Pre-order opened")) void products.reload();
                            }}
                            className="rounded-lg px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            {p.isOpen ? "Close" : "Open"}
                          </button>
                          <button onClick={() => openEditor(p)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                            <EditIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {products.data && !products.data.items.length && <EmptyRow colSpan={7}>No products open for pre-order.</EmptyRow>}
                </tbody>
              </table>
            )}
          </TableCard>
        )}
      </div>

      {editing && (
        <Modal title={cur ? `Edit pre-order · ${cur.product?.productName}` : "Open a product for pre-order"} onClose={() => setEditing(null)} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const expected = String(fd.get("expectedDate") ?? "");
              const fields = {
                price: Number(fd.get("price")),
                deposit: num(fd.get("deposit")) ?? 0,
                expectedDate: expected || null,
                limit: num(fd.get("limit")) ?? 0,
                maxPerCustomer: num(fd.get("maxPerCustomer")) ?? 0,
                isOpen,
                note: String(fd.get("note") ?? "").trim() || undefined,
              };
              if (!cur && !picked.length) return toast("Pick a product", "error");
              setSaving(true);
              const r = await run(
                () => (cur ? adminPreOrdersApi.updateProduct(cur._id, fields) : adminPreOrdersApi.createProduct({ product: picked[0].id, ...fields })),
                cur ? "Pre-order product updated" : "Pre-order product added"
              );
              setSaving(false);
              if (r) {
                setEditing(null);
                setView("products");
                void products.reload();
              }
            }}
            className="space-y-4"
          >
            {!cur && <ProductPicker value={picked} onChange={setPicked} single label="Product" />}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-bold text-slate-700">
                Pre-order price (৳)
                <input name="price" type="number" min={0} step="any" required defaultValue={cur?.price ?? picked[0]?.price} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Deposit per unit (৳)
                <input name="deposit" type="number" min={0} step="any" defaultValue={cur?.deposit ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Expected date
                <input name="expectedDate" type="date" defaultValue={dateInput(cur?.expectedDate)} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Booking limit (0 = none)
                <input name="limit" type="number" min={0} defaultValue={cur?.limit ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Max per customer (0 = none)
                <input name="maxPerCustomer" type="number" min={0} defaultValue={cur?.maxPerCustomer ?? 0} className={`${inputCls} mt-1.5`} />
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Note
              <textarea name="note" rows={2} maxLength={1000} defaultValue={cur?.note} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <Switch checked={isOpen} onChange={setIsOpen} label="Open for bookings" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {converting && (
        <Modal title={`Convert ${converting.preOrderNumber} to an order`} onClose={() => setConverting(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              setSaving(true);
              const r = await run(
                () =>
                  adminPreOrdersApi.convert(converting._id, {
                    paymentMethod: (String(fd.get("paymentMethod")) || undefined) as "cod" | "online" | undefined,
                    shippingMethod: (String(fd.get("shippingMethod")) || undefined) as ShippingMethodCode | undefined,
                    note: String(fd.get("note") ?? "").trim() || undefined,
                  }),
                (res) => `Order ${res.data.order.orderNumber} created`
              );
              setSaving(false);
              if (r) {
                setConverting(null);
                void orders.reload();
              }
            }}
            className="space-y-3"
          >
            <p className="text-sm text-slate-600">
              Creates a real order for <strong>{converting.customerName}</strong>: {converting.productName} × {converting.quantity} at{" "}
              {formatPriceBDT(converting.unitPrice)} each. Stock must be in hand.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-700">
                Payment
                <select name="paymentMethod" defaultValue={converting.paymentMethod} className={`${inputCls} mt-1.5`}>
                  <option value="cod">Cash on delivery</option>
                  <option value="online">Online</option>
                </select>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Delivery
                <select name="shippingMethod" defaultValue={converting.shippingMethod} className={`${inputCls} mt-1.5`}>
                  {(shipping?.methods ?? [{ code: converting.shippingMethod, name: converting.shippingMethod }]).map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Note
              <input name="note" maxLength={500} placeholder="e.g. Deposit received by bKash" className={`${inputCls} mt-1.5`} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConverting(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Converting…" : "Create order"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function PreOrdersPage() {
  return (
    <ClientOnly>
      <PreOrdersBody />
    </ClientOnly>
  );
}
