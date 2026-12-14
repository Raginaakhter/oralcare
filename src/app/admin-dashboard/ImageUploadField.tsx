"use client";

import { useRef, useState } from "react";
import { uploadsApi } from "@/lib/api";
import { SmartImage } from "@/components/SmartImage";
import { useAdminAction } from "./AdminShell";

/**
 * Image picked from the device (no URL typing). Uploads go to
 * POST /admin/uploads/{banner|footer|content|product}; the returned /uploads/...
 * path is stored as is (relative, environment-independent).
 * The value travels in a hidden input named `name`.
 */
export function ImageUploadField({
  label,
  name,
  defaultValue,
  kind,
  required,
  hint,
  size,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  kind: "banner" | "footer" | "content" | "product";
  required?: boolean;
  hint?: string;
  /** Recommended pixel size, shown next to the label and checked against the chosen image. */
  size?: { w: number; h: number };
}) {
  const run = useAdminAction();
  const [value, setValue] = useState(defaultValue ?? "");
  const [natural, setNatural] = useState<{ src: string; w: number; h: number } | null>(null);
  const dims = natural && natural.src === value ? natural : null;
  const [uploaded, setUploaded] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    const r = await run(() => uploadsApi[kind](file), "Image uploaded");
    setBusy(false);
    if (r) {
      // Store the path as returned (/uploads/...), never an absolute URL: assetUrl()
      // adds the right API origin when shown, so the value works in every environment.
      setValue(r.url);
      setUploaded({ id: r.id, url: r.url });
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeUpload = async () => {
    if (!uploaded) return;
    const r = await run(() => uploadsApi.remove(uploaded.id), "Upload deleted");
    if (r) {
      if (value === uploaded.url) setValue("");
      setUploaded(null);
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700">
          {label}
          {required && <span className="ml-1 text-rose-500">*</span>}
        </label>
        {size && (
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-100">
            Recommended: {size.w} × {size.h} px
          </span>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-brand disabled:opacity-50"
        >
          {busy ? "Uploading…" : value ? "Replace image…" : "Upload image…"}
        </button>
        {value && !uploaded && !required && (
          <button type="button" onClick={() => setValue("")} className="text-[11px] font-bold text-rose-600 hover:underline">
            Remove
          </button>
        )}
        {required && !value && <span className="text-[11px] font-semibold text-rose-500">Required</span>}
        <span className="text-[11px] text-slate-500">JPG, PNG, WebP, GIF or SVG · max 5 MB</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
          hidden
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
      {value && (
        <div className="mt-2 flex items-center gap-3">
          <span className="relative h-16 w-28 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
            <SmartImage
              src={value}
              alt=""
              fill
              sizes="112px"
              className="object-cover"
              onLoad={(e) => {
                const img = e.currentTarget;
                setNatural({ src: value, w: img.naturalWidth, h: img.naturalHeight });
              }}
            />
          </span>
          {dims && <SizeCheck w={dims.w} h={dims.h} size={size} />}
          {uploaded && (
            <button type="button" onClick={removeUpload} className="text-[11px] font-bold text-rose-600 hover:underline">
              Delete uploaded file
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** "This image: 1600 × 900 px" plus a warning when it's too small or a very different shape. */
function SizeCheck({ w, h, size }: { w: number; h: number; size?: { w: number; h: number } }) {
  let warning = "";
  if (size) {
    const ratio = w / h;
    const want = size.w / size.h;
    if (w < size.w * 0.75) warning = "Too small — may look blurry";
    else if (Math.abs(ratio - want) / want > 0.25) warning = ratio < want ? "Taller shape — the banner will be taller" : "Wider shape — the banner will be shorter";
  }
  return (
    <div className="text-[11px] leading-tight">
      <div className="font-semibold text-slate-700">
        This image: {w} × {h} px
      </div>
      {size &&
        (warning ? (
          <div className="mt-0.5 font-bold text-amber-600">⚠ {warning}</div>
        ) : (
          <div className="mt-0.5 font-bold text-emerald-600">✓ Good size</div>
        ))}
    </div>
  );
}
