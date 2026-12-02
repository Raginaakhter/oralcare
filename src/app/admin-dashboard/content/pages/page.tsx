"use client";

import { useState } from "react";
import { adminPagesApi, type CmsPage, type Faq } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, EditIcon, EyeIcon, StatusPill } from "../../AdminHeader";
import { Loader, Modal, btn, inputCls, useAdminAction } from "../../AdminShell";
import { ClientOnly, ErrorBox, Switch, TableCard, td, th, theadRow } from "../../DemoKit";

function PagesBody() {
  const run = useAdminAction();
  const pages = useAsync(() => adminPagesApi.list(), []);
  const faqs = useAsync(() => adminPagesApi.faqs(), []);
  const [editing, setEditing] = useState<CmsPage | null>(null);
  const [published, setPublished] = useState(true);
  const [faqEdit, setFaqEdit] = useState<Faq | "new" | null>(null);
  const [faqActive, setFaqActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const faqCur = faqEdit && faqEdit !== "new" ? faqEdit : undefined;

  const openPage = async (p: CmsPage) => {
    const full = (await run(() => adminPagesApi.get(p.slug))) ?? p;
    setPublished(full.isPublished);
    setEditing(full);
  };
  const openFaq = (f: Faq | "new") => {
    setFaqActive(f === "new" ? true : f.isActive !== false);
    setFaqEdit(f);
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Content" }, { label: "Pages" }]}
        title="Pages & FAQ"
        description="Edit the store's information pages, their SEO tags, and the FAQ list."
      />
      {pages.error && <ErrorBox error={pages.error} onRetry={pages.reload} />}

      <TableCard>
        {pages.loading && !pages.data ? (
          <Loader />
        ) : (
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className={theadRow}>
                <th className={th}>Page</th>
                <th className={th}>URL</th>
                <th className={th}>Status</th>
                <th className={th}>Last edited</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pages.data?.map((p) => (
                <tr key={p.slug} className="hover:bg-slate-50">
                  <td className={`${td} font-bold text-slate-900`}>{p.title}</td>
                  <td className={`${td} font-mono text-xs text-slate-500`}>{p.path}</td>
                  <td className={td}>
                    {p.isDefault ? (
                      <StatusPill tone="neutral">Not edited yet</StatusPill>
                    ) : (
                      <StatusPill tone={p.isPublished ? "success" : "warning"}>{p.isPublished ? "Published" : "Hidden"}</StatusPill>
                    )}
                  </td>
                  <td className={`${td} text-xs text-slate-500`}>{formatDate(p.updatedAt)}</td>
                  <td className={td}>
                    <div className="flex justify-end gap-1">
                      <a href={p.path} target="_blank" rel="noreferrer" aria-label="View" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                        <EyeIcon />
                      </a>
                      <button onClick={() => void openPage(p)} aria-label="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                        <EditIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableCard>
      <p className="mt-2 text-xs text-slate-500">Until a page is saved here, the storefront shows its built-in text.</p>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-900">FAQ</h2>
          <button onClick={() => openFaq("new")} className={btn.primary}>
            + Add question
          </button>
        </div>
        {faqs.error && <ErrorBox error={faqs.error} onRetry={faqs.reload} />}
        <div className="space-y-2">
          {faqs.loading && !faqs.data && <Loader />}
          {faqs.data && !faqs.data.length && <p className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 ring-1 ring-slate-200/70">No questions yet.</p>}
          {faqs.data?.map((f, i) => (
            <details key={f._id} className={`group rounded-2xl bg-white ring-1 ring-slate-200/70 ${f.isActive === false ? "opacity-60" : ""}`}>
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-black text-slate-600">{i + 1}</span>
                <span className="flex-1 text-sm font-bold text-slate-900">{f.question}</span>
                {f.category && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{f.category}</span>}
                {f.isActive === false && <StatusPill tone="neutral">Hidden</StatusPill>}
                <span className="text-slate-400 transition group-open:rotate-45">+</span>
              </summary>
              <div className="whitespace-pre-wrap border-t border-slate-100 px-5 py-4 text-sm text-slate-600">
                {f.answer}
                <div className="mt-3 flex gap-2">
                  <button onClick={() => openFaq(f)} className={btn.secondary}>
                    <EditIcon /> Edit
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm("Delete this question?")) return;
                      if (await run(() => adminPagesApi.removeFaq(f._id), "Question removed")) void faqs.reload();
                    }}
                    className={btn.danger}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </details>
          ))}
        </div>
      </section>

      {editing && (
        <Modal title={`Edit ${editing.title}`} onClose={() => setEditing(null)} wide>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              setSaving(true);
              const r = await run(
                () =>
                  adminPagesApi.save(editing.slug, {
                    title: String(fd.get("title")).trim(),
                    body: String(fd.get("body") ?? ""),
                    metaTitle: String(fd.get("metaTitle") ?? "").trim(),
                    metaDescription: String(fd.get("metaDescription") ?? "").trim(),
                    isPublished: published,
                  }),
                "Page saved"
              );
              setSaving(false);
              if (r) {
                setEditing(null);
                void pages.reload();
              }
            }}
            className="space-y-4"
          >
            <label className="block text-xs font-bold text-slate-700">
              Title
              <input name="title" required minLength={2} maxLength={160} defaultValue={editing.title} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Content — blank line = new paragraph, “## ” starts a heading, “- ” starts a bullet (simple &lt;p&gt;/&lt;h2&gt;/&lt;li&gt; also work)
              <textarea name="body" rows={14} maxLength={90000} defaultValue={editing.body} className={`${inputCls} mt-1.5 h-auto py-3 font-mono text-xs leading-relaxed`} />
            </label>
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">SEO</div>
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Meta title
                  <input name="metaTitle" maxLength={160} defaultValue={editing.metaTitle} className={`${inputCls} mt-1.5 bg-white`} />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Meta description
                  <textarea name="metaDescription" rows={2} maxLength={320} defaultValue={editing.metaDescription} className={`${inputCls} mt-1.5 h-auto bg-white py-2`} />
                </label>
              </div>
            </div>
            <Switch checked={published} onChange={setPublished} label="Published" description="Hidden pages show their built-in text again on the storefront." />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save page"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {faqEdit && (
        <Modal title={faqCur ? "Edit question" : "Add question"} onClose={() => setFaqEdit(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              const category = String(fd.get("category") ?? "").trim();
              const body = {
                question: String(fd.get("q")).trim(),
                answer: String(fd.get("a")).trim(),
                displayOrder: Number(fd.get("order")) || 0,
                isActive: faqActive,
              };
              setSaving(true);
              const r = await run(
                () =>
                  faqCur
                    ? adminPagesApi.updateFaq(faqCur._id, { ...body, category: category || null })
                    : adminPagesApi.createFaq({ ...body, category: category || undefined }),
                "FAQ saved"
              );
              setSaving(false);
              if (r) {
                setFaqEdit(null);
                void faqs.reload();
              }
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-bold text-slate-700">
              Question
              <input name="q" required minLength={3} maxLength={300} defaultValue={faqCur?.question} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Answer
              <textarea name="a" required rows={4} maxLength={5000} defaultValue={faqCur?.answer} className={`${inputCls} mt-1.5 h-auto py-2`} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-700">
                Category (optional)
                <input name="category" maxLength={80} defaultValue={faqCur?.category ?? ""} placeholder="e.g. Delivery" className={`${inputCls} mt-1.5`} />
              </label>
              <label className="block text-xs font-bold text-slate-700">
                Display order
                <input name="order" type="number" min={0} defaultValue={faqCur?.displayOrder ?? (faqs.data?.length ?? 0) + 1} className={`${inputCls} mt-1.5`} />
              </label>
            </div>
            <Switch checked={faqActive} onChange={setFaqActive} label="Show on the store" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFaqEdit(null)} className={btn.secondary}>
                Cancel
              </button>
              <button disabled={saving} className={btn.brand}>
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function ContentPagesPage() {
  return (
    <ClientOnly>
      <PagesBody />
    </ClientOnly>
  );
}
