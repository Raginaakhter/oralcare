"use client";

import { useState } from "react";
import Image from "next/image";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync, useStoreInfo } from "@/lib/hooks";
import { adminInvoicesApi, type InvoiceRow, type InvoiceStatus } from "@/lib/api";
import { AdminHeader, DownloadIcon, EyeIcon, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination, btn, useAdminAction } from "../AdminShell";
import { ClientOnly, ClockIcon, ErrorBox, FileIcon, PrinterIcon, SearchBox, StatCard, TableCard, Tabs, td, th, theadRow, useDebounced } from "../DemoKit";
import { WalletIcon } from "@/components/icons";

const TONE: Record<InvoiceStatus, "success" | "warning" | "info" | "neutral"> = {
  paid: "success",
  unpaid: "warning",
  partial: "info",
  void: "neutral",
};

function InvoicesPageBody() {
  const run = useAdminAction();
  // Store name, address and email from Settings → General (GET /settings/public).
  const store = useStoreInfo();
  const [tab, setTab] = useState<"all" | InvoiceStatus>("all");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<InvoiceRow | null>(null);

  const list = useAsync(
    () =>
      adminInvoicesApi.list({
        status: tab === "all" ? undefined : tab,
        search,
        from: from || undefined,
        to: to ? `${to}T23:59:59` : undefined,
        page,
        limit: 20,
      }),
    [tab, search, from, to, page]
  );
  const s = list.data?.summary;
  const count = (k: InvoiceStatus) => s?.[k]?.count ?? 0;
  const amount = (k: InvoiceStatus) => s?.[k]?.amount ?? 0;
  const all = (["paid", "unpaid", "partial", "void"] as const).reduce((n, k) => n + count(k), 0);

  const pdf = (v: InvoiceRow) => run(() => adminInvoicesApi.download(v.orderNumber));
  const print = (v: InvoiceRow) => run(() => adminInvoicesApi.open(v.orderNumber));

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Invoices" }]}
        title="Invoices"
        description="One invoice per order. Preview, print or download as PDF."
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="sky" icon={<FileIcon />} label="Invoices" value={String(all)} sub={from || to ? "in this period" : "all time"} />
        <StatCard tone="teal" icon={<WalletIcon className="h-4 w-4" />} label="Paid" value={formatPriceBDT(amount("paid"))} sub={`${count("paid")} invoices`} />
        <StatCard
          tone="amber"
          icon={<ClockIcon />}
          label="Outstanding"
          value={formatPriceBDT(amount("unpaid") + amount("partial"))}
          sub={`${count("unpaid") + count("partial")} invoices`}
        />
        <StatCard tone="slate" icon={<FileIcon />} label="Void" value={String(count("void"))} sub="cancelled / failed / refunded" />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          tabs={[
            { value: "all", label: "All", count: all },
            { value: "paid", label: "Paid", count: count("paid") },
            { value: "unpaid", label: "Unpaid", count: count("unpaid") },
            { value: "partial", label: "Partly refunded", count: count("partial") },
            { value: "void", label: "Void", count: count("void") },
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
                placeholder="Invoice no, order, customer, phone…"
              />
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                From
                <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              </label>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                To
                <input type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              </label>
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
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Invoice</th>
                  <th className={th}>Customer</th>
                  <th className={th}>Issued</th>
                  <th className={th}>Payment</th>
                  <th className={`${th} text-right`}>Total</th>
                  <th className={th}>Status</th>
                  <th className={`${th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data?.items.map((v) => (
                  <tr key={v.invoiceNumber} className="hover:bg-slate-50">
                    <td className={td}>
                      <div className="font-bold text-slate-900">{v.invoiceNumber}</div>
                      <a href={`/admin-dashboard/orders/${v.orderId}`} className="text-xs text-brand-dark hover:underline">
                        {v.orderNumber}
                      </a>
                    </td>
                    <td className={td}>
                      <div className="font-semibold text-slate-800">{v.customerName}</div>
                      <div className="text-xs text-slate-500">{v.phone}</div>
                    </td>
                    <td className={`${td} text-xs text-slate-600`}>{formatDate(v.date)}</td>
                    <td className={`${td} text-xs uppercase text-slate-600`}>
                      {v.paymentMethod} · {v.paymentStatus.replace(/_/g, " ")}
                    </td>
                    <td className={`${td} text-right font-black text-slate-900`}>{formatPriceBDT(v.grandTotal)}</td>
                    <td className={td}>
                      <StatusPill tone={TONE[v.status]}>{v.status}</StatusPill>
                    </td>
                    <td className={td}>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setView(v)} aria-label="Preview" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                          <EyeIcon />
                        </button>
                        <button onClick={() => void pdf(v)} aria-label="Download PDF" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                          <DownloadIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {list.data && !list.data.items.length && <EmptyRow colSpan={7}>No invoices found.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
      </div>

      {view && (
        <Modal title={view.invoiceNumber} onClose={() => setView(null)} wide>
          <div className="rounded-2xl border border-slate-200 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <Image src="/images/logo.png" alt={store.name || "Logo"} width={200} height={62} className="h-10 w-auto" />
                <p className="mt-2 text-xs text-slate-500">
                  {[store.name, store.address].filter(Boolean).join(" · ")}
                  {store.email && (
                    <>
                      <br />
                      {store.email}
                    </>
                  )}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-black uppercase tracking-wider text-slate-900">Invoice</div>
                <div className="text-sm font-bold text-slate-700">{view.invoiceNumber}</div>
                <div className="mt-1 text-xs text-slate-500">Issued {formatDate(view.date)}</div>
                <div className="mt-2">
                  <StatusPill tone={TONE[view.status]}>{view.status}</StatusPill>
                </div>
              </div>
            </div>
            <div className="grid gap-4 py-5 text-sm sm:grid-cols-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Bill to</div>
                <div className="mt-1 font-bold text-slate-900">{view.customerName}</div>
                {view.address && <div className="text-slate-600">{view.address}</div>}
                {view.phone && <div className="text-slate-600">{view.phone}</div>}
                {view.customerEmail && <div className="text-slate-600">{view.customerEmail}</div>}
              </div>
              <div className="sm:text-right">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Order</div>
                <div className="mt-1 font-bold text-slate-900">{view.orderNumber}</div>
                <div className="text-slate-600 uppercase">
                  {view.paymentMethod} · {view.paymentStatus.replace(/_/g, " ")}
                </div>
                {view.dueDate && <div className="text-slate-600">Due {formatDate(view.dueDate)}</div>}
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-slate-200 text-left text-[10px] font-black uppercase tracking-wider text-slate-500">
                  <th className="py-2">Item</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Price</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {view.lines.map((l, i) => (
                  <tr key={`${l.sku ?? l.name}-${i}`}>
                    <td className="py-2.5 text-slate-800">
                      {l.name}
                      {l.isGift && <span className="ml-1.5 text-[10px] font-bold uppercase text-emerald-600">gift</span>}
                      {l.sku && <div className="text-[11px] text-slate-400">{l.sku}</div>}
                    </td>
                    <td className="py-2.5 text-center">{l.qty}</td>
                    <td className="py-2.5 text-right">{formatPriceBDT(l.price)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatPriceBDT(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd>{formatPriceBDT(view.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Shipping</dt>
                <dd>{view.shipping ? formatPriceBDT(view.shipping) : "Free"}</dd>
              </div>
              {view.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd>−{formatPriceBDT(view.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-slate-900">
                <dt>Total</dt>
                <dd>{formatPriceBDT(view.grandTotal)}</dd>
              </div>
            </dl>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => void print(view)} className={btn.secondary}>
              <PrinterIcon /> Open PDF
            </button>
            <button onClick={() => void pdf(view)} className={btn.brand}>
              <DownloadIcon /> Download PDF
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <ClientOnly>
      <InvoicesPageBody />
    </ClientOnly>
  );
}
