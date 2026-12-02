"use client";

import { useRef, useState } from "react";
import { adminMediaApi, assetUrl, uploadsApi, type MediaFile } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, TrashIcon } from "../AdminHeader";
import { Loader, Pagination, btn, useAdminAction, useAdminToast } from "../AdminShell";
import { ClientOnly, ErrorBox, SearchBox, SelectBox, UploadIcon, useDebounced } from "../DemoKit";

/** Stored upload categories (what the API returns as `folder`). */
type Folder = "product" | "banner" | "content" | "footer" | "return";
const FOLDERS: { value: Folder; label: string }[] = [
  { value: "product", label: "Products, categories & brands" },
  { value: "banner", label: "Banners" },
  { value: "content", label: "Blog & content" },
  { value: "footer", label: "Footer" },
  { value: "return", label: "Return photos" },
];
const FOLDER_LABEL = Object.fromEntries(FOLDERS.map((f) => [f.value, f.label])) as Record<string, string>;
/** Folders staff can upload into from here (return photos come from customers). */
const UPLOADERS: Partial<Record<Folder, (f: File) => ReturnType<typeof uploadsApi.content>>> = {
  product: uploadsApi.product,
  banner: uploadsApi.banner,
  content: uploadsApi.content,
  footer: uploadsApi.footer,
};

const size = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);

function MediaBody() {
  const run = useAdminAction();
  const toast = useAdminToast();
  const [folder, setFolder] = useState("");
  const [uploadTo, setUploadTo] = useState<Folder>("product");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MediaFile | null>(null);
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useAsync(() => adminMediaApi.list({ folder: folder || undefined, search, page, limit: 40 }), [folder, search, page]);
  const totalFiles = Object.values(list.data?.counts ?? {}).reduce((s, n) => s + n, 0);

  const addFiles = async (files: FileList | null) => {
    const upload = UPLOADERS[uploadTo];
    if (!files?.length || !upload) return;
    const images = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!images.length) return toast("Only image files can be uploaded", "error");
    setUploading(images.length);
    let ok = 0;
    for (const f of images) {
      if (await run(() => upload(f))) ok++;
      setUploading((n) => n - 1);
    }
    if (ok) {
      toast(`${ok} file(s) uploaded`, "success");
      setPage(1);
      void list.reload();
    }
  };

  const remove = async (a: MediaFile) => {
    if (!window.confirm(`Delete ${a.filename}? Anything still using this image will show a broken picture.`)) return;
    if (await run(() => uploadsApi.remove(a._id), "File deleted")) {
      setSelected(null);
      void list.reload();
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Media Library" }]}
        title="Media Library"
        description={list.data ? `${totalFiles} files · ${size(list.data.totalSize)} used` : "Every image uploaded to the store."}
        actions={
          <>
            <SelectBox label="Upload to" value={uploadTo} onChange={(v) => setUploadTo(v as Folder)} options={FOLDERS.filter((f) => UPLOADERS[f.value])} />
            <button onClick={() => fileRef.current?.click()} disabled={uploading > 0} className={btn.primary}>
              <UploadIcon className="h-3.5 w-3.5" /> {uploading ? `Uploading ${uploading}…` : "Upload"}
            </button>
          </>
        }
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void addFiles(e.dataTransfer.files);
        }}
        onClick={() => fileRef.current?.click()}
        className={`mb-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
          drag ? "border-brand bg-brand-soft" : "border-slate-300 bg-white hover:border-brand"
        }`}
      >
        <UploadIcon className="h-8 w-8 text-slate-400" />
        <p className="mt-2 text-sm font-bold text-slate-700">Drop images here or click to browse</p>
        <p className="text-xs text-slate-500">Uploads go to “{FOLDER_LABEL[uploadTo]}”.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder="Search file name…"
            />
            <SelectBox
              label="Folder"
              value={folder}
              onChange={(v) => {
                setFolder(v);
                setPage(1);
              }}
              options={[
                { value: "", label: `All folders (${totalFiles})` },
                ...FOLDERS.map((f) => ({ value: f.value, label: `${f.label} (${list.data?.counts?.[f.value] ?? 0})` })),
              ]}
            />
          </div>
          {list.loading && !list.data ? (
            <Loader />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {list.data?.items.map((a) => (
                <button
                  key={a._id}
                  onClick={() => setSelected(a)}
                  className={`group overflow-hidden rounded-2xl bg-white text-left ring-2 transition hover:-translate-y-0.5 hover:shadow-lg ${
                    selected?._id === a._id ? "ring-brand" : "ring-transparent"
                  }`}
                >
                  <div className="relative aspect-square bg-slate-100">
                    {a.mimeType?.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element -- images are served by the backend origin
                      <img src={assetUrl(a.url)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold uppercase text-slate-400">{a.mimeType}</span>
                    )}
                    <span className="absolute left-2 top-2 rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">{a.folder}</span>
                  </div>
                  <div className="p-2.5">
                    <div className="truncate text-xs font-bold text-slate-800">{a.filename}</div>
                    <div className="text-[10px] text-slate-500">{size(a.size)}</div>
                  </div>
                </button>
              ))}
              {list.data && !list.data.items.length && <p className="col-span-full py-12 text-center text-sm text-slate-500">No files found.</p>}
            </div>
          )}
          {list.data && list.data.totalPages > 1 && (
            <div className="mt-4 rounded-2xl bg-white ring-1 ring-slate-200/70">
              <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />
            </div>
          )}
        </div>

        <aside className="h-fit rounded-2xl bg-white p-5 ring-1 ring-slate-200/70 lg:sticky lg:top-24">
          {selected ? (
            <>
              <div className="relative aspect-square overflow-hidden rounded-xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element -- images are served by the backend origin */}
                <img src={assetUrl(selected.url)} alt="" className="h-full w-full object-contain" />
              </div>
              <h3 className="mt-4 break-all text-sm font-black text-slate-900">{selected.filename}</h3>
              <dl className="mt-3 space-y-1.5 text-xs">
                {[
                  ["Folder", FOLDER_LABEL[selected.folder] ?? selected.folder],
                  ["Size", size(selected.size)],
                  ["Type", selected.mimeType],
                  ["Uploaded", formatDate(selected.createdAt)],
                  ["By", typeof selected.uploadedBy === "object" && selected.uploadedBy ? selected.uploadedBy.fullName : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="text-right font-semibold text-slate-800">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => {
                    void navigator.clipboard?.writeText(assetUrl(selected.url));
                    toast("URL copied", "success");
                  }}
                  className={`${btn.secondary} flex-1 justify-center`}
                >
                  Copy URL
                </button>
                <button onClick={() => void remove(selected)} aria-label="Delete file" className={btn.danger}>
                  <TrashIcon />
                </button>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Select a file to see its details.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function MediaPage() {
  return (
    <ClientOnly>
      <MediaBody />
    </ClientOnly>
  );
}
