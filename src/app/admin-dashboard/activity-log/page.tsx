"use client";

import { useState } from "react";
import { adminActivityApi, type ActivityArea, type ActivityEntry } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Modal, Pagination } from "../AdminShell";
import { Avatar, ClientOnly, ErrorBox, SearchBox, SelectBox, TableCard, td, th, theadRow, useDebounced } from "../DemoKit";

const AREAS: { value: ActivityArea; label: string }[] = [
  { value: "orders", label: "Orders" },
  { value: "catalog", label: "Catalog" },
  { value: "content", label: "Content" },
  { value: "marketing", label: "Marketing" },
  { value: "customers", label: "Customers" },
  { value: "finance", label: "Finance" },
  { value: "support", label: "Support" },
  { value: "staff", label: "Staff" },
  { value: "auth", label: "Sign-ins" },
  { value: "settings", label: "Settings" },
  { value: "other", label: "Other" },
];
const AREA_LABEL = Object.fromEntries(AREAS.map((a) => [a.value, a.label])) as Record<ActivityArea, string>;
const METHOD_TONE: Record<string, "success" | "info" | "danger" | "neutral" | "warning"> = {
  POST: "success",
  PUT: "info",
  PATCH: "info",
  DELETE: "danger",
};

function ActivityBody() {
  const [area, setArea] = useState("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<ActivityEntry | null>(null);

  const list = useAsync(
    () =>
      adminActivityApi.list({
        area: area || undefined,
        search,
        from: from || undefined,
        to: to ? `${to}T23:59:59` : undefined,
        page,
        limit: 50,
      }),
    [area, search, from, to, page]
  );
  const areas = list.data?.areas ?? {};

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Activity Logs" }]}
        title="Activity Logs"
        description="Every create, update and delete by staff, plus staff sign-ins. Kept for one year."
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="mb-4 flex flex-wrap gap-1.5">
        <button
          onClick={() => {
            setArea("");
            setPage(1);
          }}
          className={`rounded-full px-3 py-1.5 text-xs font-bold ${area === "" ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
        >
          All
        </button>
        {AREAS.filter((a) => areas[a.value]).map((a) => (
          <button
            key={a.value}
            onClick={() => {
              setArea(a.value);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${area === a.value ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}
          >
            {a.label} <span className="opacity-60">{areas[a.value]}</span>
          </button>
        ))}
      </div>

      <TableCard
        toolbar={
          <>
            <SearchBox
              value={q}
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
              placeholder="Staff name, action, order no…"
            />
            <SelectBox
              label="Area"
              value={area}
              onChange={(v) => {
                setArea(v);
                setPage(1);
              }}
              options={[{ value: "", label: "All areas" }, ...AREAS]}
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
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className={theadRow}>
                <th className={th}>When</th>
                <th className={th}>Who</th>
                <th className={th}>Action</th>
                <th className={th}>Area</th>
                <th className={th}>Target</th>
                <th className={th}>IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.data?.items.map((e) => (
                <tr key={e._id} onClick={() => setView(e)} className="cursor-pointer hover:bg-slate-50">
                  <td className={`${td} whitespace-nowrap text-xs text-slate-500`}>{formatDateTime(e.createdAt)}</td>
                  <td className={td}>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={e.actorName || "?"} className="h-8 w-8" />
                      <div>
                        <div className="font-semibold text-slate-800">{e.actorName}</div>
                        <div className="text-xs capitalize text-slate-500">{e.actorRole}</div>
                      </div>
                    </div>
                  </td>
                  <td className={td}>
                    <div className="flex items-center gap-2">
                      <StatusPill tone={METHOD_TONE[e.method] ?? "neutral"}>{e.method}</StatusPill>
                      <span className="font-semibold text-slate-800">{e.action}</span>
                    </div>
                  </td>
                  <td className={`${td} text-xs text-slate-600`}>{AREA_LABEL[e.area] ?? e.area}</td>
                  <td className={`${td} text-xs font-bold text-slate-700`}>{e.target ?? "—"}</td>
                  <td className={`${td} font-mono text-xs text-slate-500`}>{e.ip ?? "—"}</td>
                </tr>
              ))}
              {list.data && !list.data.items.length && <EmptyRow colSpan={6}>No activity found.</EmptyRow>}
            </tbody>
          </table>
        )}
      </TableCard>

      {view && (
        <Modal title={view.action} onClose={() => setView(null)}>
          <dl className="space-y-2 text-sm">
            {[
              ["When", formatDateTime(view.createdAt)],
              ["Who", `${view.actorName}${view.actorEmail ? ` (${view.actorEmail})` : ""}`],
              ["Role", view.actorRole ?? "—"],
              ["Area", AREA_LABEL[view.area] ?? view.area],
              ["Target", view.target ?? "—"],
              ["Request", `${view.method} ${view.path}`],
              ["Result", String(view.statusCode)],
              ["IP", view.ip ?? "—"],
              ["Device", view.userAgent ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[90px_1fr] gap-3">
                <dt className="text-xs font-bold text-slate-500">{k}</dt>
                <dd className="break-all text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
          {view.meta && Object.keys(view.meta).length > 0 && (
            <pre className="mt-4 max-h-60 overflow-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{JSON.stringify(view.meta, null, 2)}</pre>
          )}
        </Modal>
      )}
    </div>
  );
}

export default function ActivityLogPage() {
  return (
    <ClientOnly>
      <ActivityBody />
    </ClientOnly>
  );
}
