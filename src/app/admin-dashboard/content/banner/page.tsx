"use client";

import Link from "next/link";
import { useState } from "react";
import { bannersApi, type Banner, type BannerPlacement } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { SmartImage } from "@/components/SmartImage";
import { AdminHeader, StatusPill, PlusIcon, EditIcon } from "../../AdminHeader";
import { DeleteButton } from "../../DeleteButton";
import { Loader, useAdminAction } from "../../AdminShell";

export default function BannersPage() {
  const run = useAdminAction();
  const list = useAsync(() => bannersApi.list({ limit: 100 }), []);
  const [placement, setPlacement] = useState<BannerPlacement>("hero");
  const banners = [...(list.data?.items ?? [])]
    .filter((b) => (b.placement ?? "hero") === placement)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...banners];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    const r = await run(() => bannersApi.reorder(next.map((b, i) => ({ id: b._id, displayOrder: i }))), "Order saved");
    if (r) void list.reload();
  };

  const toggle = async (b: Banner, field: "isActive" | "isPublished") => {
    const r = await run(() => bannersApi.setStatus(b._id, { [field]: !b[field] }), "Banner updated");
    if (r) void list.reload();
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Content" }, { label: "Banners" }]}
        title="Homepage banners"
        description="Published, active banners within their date window appear in the homepage hero."
        actions={
          <Link
            href="/admin-dashboard/content/banner/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-brand-dark"
          >
            <PlusIcon /> Add Banner
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(["hero", "promo"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPlacement(p)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold ${placement === p ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
            >
              {p === "hero" ? "Hero slider" : "Promo cards"}
            </button>
          ))}
        </div>
      </div>

      {/* Banner Image Size Guide */}
      <div className="mb-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-slate-700">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="font-extrabold text-indigo-950">
            Recommended Banner Image Sizes (Width × Height)
          </span>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            JPG / PNG / WebP · Max 5 MB
          </span>
        </div>
        {placement === "hero" ? (
          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl bg-white p-3 ring-1 ring-indigo-100/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Desktop Banner</div>
              <div className="mt-0.5 text-sm font-black text-slate-900">1920 × 680 px</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Min width: 1280 px · Height capped at 540 px on screen (16:6 / 16:9 OK)</div>
            </div>
            <div className="rounded-xl bg-white p-3 ring-1 ring-indigo-100/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Mobile Banner (Optional)</div>
              <div className="mt-0.5 text-sm font-black text-slate-900">800 × 800 px</div>
              <div className="mt-0.5 text-[11px] text-slate-500">1:1 square (or 800 × 900 px portrait) for crisp phone display</div>
            </div>
            <div className="rounded-xl bg-white p-3 ring-1 ring-indigo-100/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Background Image (Fallback)</div>
              <div className="mt-0.5 text-sm font-black text-slate-900">1920 × 680 px</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Used only if Desktop Banner is empty</div>
            </div>
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-white p-3 ring-1 ring-indigo-100/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Promo Card Product Image</div>
              <div className="mt-0.5 text-sm font-black text-slate-900">400 × 400 px (or 500 × 500 px)</div>
              <div className="mt-0.5 text-[11px] text-slate-500">1:1 square PNG/WebP cut-out · Rendered at 144 × 128 px on desktop &amp; 96 × 96 px on mobile</div>
            </div>
            <div className="rounded-xl bg-white p-3 ring-1 ring-indigo-100/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Mobile Image (Optional)</div>
              <div className="mt-0.5 text-sm font-black text-slate-900">400 × 400 px</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Used only if Desktop/Promo image is empty</div>
            </div>
          </div>
        )}
      </div>
      {list.loading ? (
        <Loader />
      ) : !banners.length ? (
        <p className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 ring-1 ring-slate-200/70">
          No banners yet — the storefront shows its built-in slides until you add one.
        </p>
      ) : (
        <div className="space-y-3">
          {banners.map((b, i) => (
            <div key={b._id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200/70">
              <div className="flex flex-col gap-1">
                <button disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Move up">
                  ▲
                </button>
                <button
                  disabled={i === banners.length - 1}
                  onClick={() => move(i, 1)}
                  className="rounded px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                  aria-label="Move down"
                >
                  ▼
                </button>
              </div>
              <span className="relative h-20 w-36 overflow-hidden rounded-xl bg-slate-100">
                {(b.desktopImage || b.backgroundImage || b.mobileImage) && (
                  <SmartImage src={b.desktopImage || b.backgroundImage || b.mobileImage} alt="" fill sizes="144px" className="object-cover" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-slate-900">{b.title}</div>
                <div className="text-xs text-slate-500">{b.subtitle}</div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {b.startDate || b.endDate ? `${b.startDate ? formatDate(b.startDate) : "Now"} → ${b.endDate ? formatDate(b.endDate) : "No end"}` : "Always on"}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => toggle(b, "isPublished")}>
                  <StatusPill tone={b.isPublished ? "success" : "neutral"}>{b.isPublished ? "Published" : "Draft"}</StatusPill>
                </button>
                <button onClick={() => toggle(b, "isActive")}>
                  <StatusPill tone={b.isActive ? "info" : "warning"}>{b.isActive ? "Active" : "Inactive"}</StatusPill>
                </button>
                <Link
                  href={`/admin-dashboard/content/banner/${b._id}/edit`}
                  aria-label="Edit"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <EditIcon />
                </Link>
                <DeleteButton
                  itemLabel={b.title}
                  onConfirm={async () => {
                    const ok = await run(() => bannersApi.remove(b._id), "Banner deleted");
                    if (ok) void list.reload();
                    return !!ok;
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
