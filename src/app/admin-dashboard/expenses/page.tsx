"use client";

import { useState } from "react";
import {
  EXPENSE_CATEGORY_LABELS,
  adminExpensesApi,
  adminReportsApi,
  assetUrl,
  uploadsApi,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from "@/lib/api";
import { formatDate, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, DownloadIcon, EditIcon, PlusIcon, TrashIcon } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination, btn, inputCls, useAdminAction } from "../AdminShell";
import { ChartIcon, ClientOnly, ErrorBox, FileIcon, SearchBox, SelectBox, StatCard, TableCard, td, th, theadRow, useDebounced } from "../DemoKit";
import { WalletIcon } from "@/components/icons";

const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];
const METHODS = ["cash", "bank", "bkash", "nagad", "card", "other"];

const monthStart = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const today = () => new Date().toISOString().slice(0, 10);

function ExpensesBody() {
  const run = useAdminAction();
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const range = { from: from || undefined, to: to ? `${to}T23:59:59` : undefined };

  const list = useAsync(
    () => adminExpensesApi.list({ ...range, category: category || undefined, search, page, limit: 20 }),
     
    [from, to, category, search, page]
  );
   
  const summary = useAsync(() => adminExpensesApi.summary(range), [from, to]);
  const s = summary.data;

  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [receipt, setReceipt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const cur = editing && editing !== "new" ? editing : undefined;

  const open = (e: Expense | "new") => {
    setEditing(e);
    setReceipt(e === "new" ? "" : (e.receipt ?? ""));
  };
  const reload = () => {
    void list.reload();
    void summary.reload();
  };
  const remove = async (e: Expense) => {
    if (!window.confirm(`Delete "${e.title}"?`)) return;
    if (await run(() => adminExpensesApi.remove(e._id), "Expense deleted")) reload();
  };

  const top = s?.byCategory.slice().sort((a, b) => b.total - a.total)[0];

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Expenses" }]}
        title="Expenses"
        description="Record business costs. They feed Profit & Loss."
        actions={
          <>
            <button
              onClick={() => void run(() => adminReportsApi.export("expenses", { ...range, format: "csv" }))}
              className={btn.secondary}
            >
              <DownloadIcon /> Export CSV
            </button>
            <button onClick={() => open("new")} className={btn.primary}>
              <PlusIcon /> Add expense
            </button>
          </>
        }
      />
      {(list.error || summary.error) && <ErrorBox error={(list.error ?? summary.error)!} onRetry={reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="pink"
          icon={<WalletIcon className="h-4 w-4" />}
          label="Total spent"
          value={formatPriceBDT(s?.total)}
          sub={s ? `${s.count} entries${s.changePercent !== null ? ` · ${s.changePercent > 0 ? "+" : ""}${s.changePercent}% vs previous` : ""}` : undefined}
        />
        <StatCard tone="amber" icon={<ChartIcon />} label="Operating costs" value={formatPriceBDT(s?.operatingTotal)} sub="excludes stock purchases" />
        <StatCard tone="sky" icon={<FileIcon />} label="Stock purchases" value={formatPriceBDT(s?.inventoryPurchases)} sub="counted via cost of goods" />
        <StatCard tone="violet" icon={<ChartIcon />} label="Biggest category" value={top ? top.label : "—"} sub={top ? formatPriceBDT(top.total) : undefined} />
      </div>

      {s && s.byCategory.length > 0 && (
        <section className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-slate-200/70">
          <h2 className="mb-3 text-sm font-black text-slate-900">By category</h2>
          <div className="space-y-2">
            {s.byCategory
              .slice()
              .sort((a, b) => b.total - a.total)
              .map((c) => (
                <div key={c.category} className="grid grid-cols-[140px_1fr_90px] items-center gap-3 text-xs">
                  <span className="truncate font-semibold text-slate-700">{c.label}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-blue" style={{ width: `${s.total ? (c.total / s.total) * 100 : 0}%` }} />
                  </div>
                  <span className="text-right font-bold text-slate-900">{formatPriceBDT(c.total)}</span>
                </div>
              ))}
          </div>
        </section>
      )}

      <div className="mt-6">
        <TableCard
          toolbar={
            <>
              <SearchBox
                value={q}
                onChange={(v) => {
                  setQ(v);
                  setPage(1);
                }}
                placeholder="Title, reference, note…"
              />
              <SelectBox
                label="Category"
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setPage(1);
                }}
                options={[{ value: "", label: "All categories" }, ...CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABELS[c] }))]}
              />
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                From
                <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              </label>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                To
                <input type="date" value={to} onChange={(e) => (setTo(e.target.value), setPage(1))} className="h-10 rounded-xl border border-slate-200 px-2 text-sm" />
              </label>
              {list.data && <span className="ml-auto text-xs font-bold text-slate-600">Filtered total: {formatPriceBDT(list.data.totalAmount)}</span>}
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
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Date</th>
                  <th className={th}>Expense</th>
                  <th className={th}>Category</th>
                  <th className={th}>Paid by</th>
                  <th className={`${th} text-right`}>Amount</th>
                  <th className={`${th} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data?.items.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50">
                    <td className={`${td} text-xs text-slate-600`}>{formatDate(e.date)}</td>
                    <td className={td}>
                      <div className="font-bold text-slate-900">{e.title}</div>
                      <div className="text-xs text-slate-500">
                        {[e.reference, e.note].filter(Boolean).join(" · ")}
                        {e.receipt && (
                          <a href={assetUrl(e.receipt)} target="_blank" rel="noreferrer" className="ml-1 font-bold text-brand-dark hover:underline">
                            receipt
                          </a>
                        )}
                      </div>
                    </td>
                    <td className={`${td} text-xs text-slate-700`}>{EXPENSE_CATEGORY_LABELS[e.category] ?? e.category}</td>
                    <td className={`${td} text-xs uppercase text-slate-600`}>{e.paymentMethod}</td>
                    <td className={`${td} text-right font-black text-slate-900`}>{formatPriceBDT(e.amount)}</td>
                    <td className={td}>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => open(e)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                          <EditIcon />
                        </button>
                        <button onClick={() => void remove(e)} aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50">
                          <TrashIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {list.data && !list.data.items.length && <EmptyRow colSpan={6}>No expenses in this period.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
      </div>

      {editing && (
        <Modal title={cur ? "Edit expense" : "Add expense"} onClose={() => setEditing(null)}>
          <form
            onSubmit={async (ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.currentTarget);
              const body: ExpenseInput = {
                date: String(fd.get("date")),
                title: String(fd.get("title")).trim(),
                category: String(fd.get("category")) as ExpenseCategory,
                amount: Number(fd.get("amount")),
                paymentMethod: String(fd.get("paymentMethod")),
                reference: String(fd.get("reference") ?? "").trim() || undefined,
                note: String(fd.get("note") ?? "").trim() || undefined,
                receipt: receipt || undefined,
              };
              setSaving(true);
              const r = await run(
                () =>
                  cur
                    ? adminExpensesApi.update(cur._id, {
                        ...body,
                        reference: body.reference ?? null,
                        note: body.note ?? null,
                        receipt: receipt || null,
                      })
                    : adminExpensesApi.create(body),
                cur ? "Expense updated" : "Expense added"
              );
              setSaving(false);
              if (r) {
                setEditing(null);
                reload();
              }
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-bold text-slate-700">
              Title
              <input name="title" required minLength={2} maxLength={200} defaultValue={cur?.title} className={`${inputCls} mt-1.5`} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-700">
                Date
                <input name="date" type="date" required defaultValue={cur ? cur.date.slice(0, 10) : today()} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Amount (৳)
                <input name="amount" type="number" min={0.01} step="any" required defaultValue={cur?.amount} className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Category
                <select name="category" required defaultValue={cur?.category ?? "other"} className={`${inputCls} mt-1.5`}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {EXPENSE_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Paid by
                <select name="paymentMethod" defaultValue={cur?.paymentMethod ?? "cash"} className={`${inputCls} mt-1.5`}>
                  {Array.from(new Set([...METHODS, cur?.paymentMethod ?? "cash"])).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-700">
              Reference (cheque / transaction no.)
              <input name="reference" maxLength={120} defaultValue={cur?.reference} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Note
              <textarea name="note" rows={2} maxLength={1000} defaultValue={cur?.note} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <div className="text-xs font-bold text-slate-700">
              Receipt
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    const up = await run(() => uploadsApi.content(file), "Receipt uploaded");
                    setUploading(false);
                    if (up) setReceipt(up.url);
                  }}
                  className="text-xs font-normal"
                />
                {uploading && <span className="font-normal text-slate-500">Uploading…</span>}
                {receipt && (
                  <>
                    <a href={assetUrl(receipt)} target="_blank" rel="noreferrer" className="text-brand-dark hover:underline">
                      View
                    </a>
                    <button type="button" onClick={() => setReceipt("")} className="text-rose-600 hover:underline">
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving || uploading} className={btn.brand}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function ExpensesPage() {
  return (
    <ClientOnly>
      <ExpensesBody />
    </ClientOnly>
  );
}
