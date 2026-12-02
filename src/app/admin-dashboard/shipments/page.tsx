"use client";

import { useState } from "react";
import Link from "next/link";
import { adminShipmentsApi } from "@/lib/api";
import { formatDateTime, formatPriceBDT } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Pagination } from "../AdminShell";
import { ClientOnly, ClockIcon, ErrorBox, SearchBox, SelectBox, StatCard, TableCard, Tabs, td, th, theadRow, useDebounced } from "../DemoKit";
import { CheckBadgeIcon, ReturnIcon, TruckIcon, WalletIcon } from "@/components/icons";

type Tone = "neutral" | "info" | "accent" | "warning" | "success" | "danger";
const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "neutral" },
  booked: { label: "Booked", tone: "info" },
  picked_up: { label: "Picked up", tone: "info" },
  in_transit: { label: "In transit", tone: "accent" },
  at_hub: { label: "At hub", tone: "accent" },
  out_for_delivery: { label: "Out for delivery", tone: "warning" },
  delivered: { label: "Delivered", tone: "success" },
  partial_delivered: { label: "Partly delivered", tone: "warning" },
  failed_attempt: { label: "Failed attempt", tone: "danger" },
  on_hold: { label: "On hold", tone: "warning" },
  returned_to_sender: { label: "Returned", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** Tabs group the detailed statuses; each sends a comma list to the API. */
const GROUPS = {
  all: { label: "All", statuses: "" },
  booked: { label: "To pick up", statuses: "pending,booked" },
  moving: { label: "On the way", statuses: "picked_up,in_transit,at_hub,out_for_delivery" },
  delivered: { label: "Delivered", statuses: "delivered,partial_delivered" },
  problem: { label: "Problems", statuses: "failed_attempt,on_hold" },
  returned: { label: "Returned / cancelled", statuses: "returned_to_sender,cancelled" },
} as const;
type Group = keyof typeof GROUPS;

const PROVIDERS = [
  { value: "", label: "All couriers" },
  { value: "steadfast", label: "Steadfast" },
  { value: "pathao", label: "Pathao" },
  { value: "redx", label: "RedX" },
  { value: "paperfly", label: "Paperfly" },
  { value: "sundarban", label: "Sundarban" },
  { value: "in_house", label: "In-house" },
  { value: "other", label: "Other" },
];

function ShipmentsBody() {
  const [tab, setTab] = useState<Group>("all");
  const [provider, setProvider] = useState("");
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [page, setPage] = useState(1);

  const list = useAsync(
    () => adminShipmentsApi.list({ status: GROUPS[tab].statuses || undefined, provider: provider || undefined, search, page, limit: 20 }),
    [tab, provider, search, page]
  );
  const c = list.data?.counts ?? {};
  const sum = (keys: string) => (keys ? keys.split(",").reduce((n, k) => n + (c[k] ?? 0), 0) : Object.values(c).reduce((n, v) => n + v, 0));

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Shipments" }]}
        title="Shipments"
        description="Every order's delivery in one list, from our own shipment records. Assign a courier or add tracking from the order page."
      />
      {list.error && <ErrorBox error={list.error} onRetry={list.reload} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="slate" icon={<ClockIcon />} label="To pick up" value={String(sum(GROUPS.booked.statuses))} />
        <StatCard tone="amber" icon={<TruckIcon className="h-4 w-4" />} label="On the way" value={String(sum(GROUPS.moving.statuses))} sub={`${formatPriceBDT(list.data?.codInTransit)} COD in transit`} />
        <StatCard tone="teal" icon={<CheckBadgeIcon className="h-4 w-4" />} label="Delivered" value={String(sum(GROUPS.delivered.statuses))} />
        <StatCard tone="pink" icon={<ReturnIcon className="h-4 w-4" />} label="Problems / returned" value={String(sum(GROUPS.problem.statuses) + sum(GROUPS.returned.statuses))} />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
          tabs={(Object.keys(GROUPS) as Group[]).map((g) => ({ value: g, label: GROUPS[g].label, count: sum(GROUPS[g].statuses) }))}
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
                placeholder="Order, customer, phone, tracking no…"
              />
              <SelectBox
                label="Courier"
                value={provider}
                onChange={(v) => {
                  setProvider(v);
                  setPage(1);
                }}
                options={PROVIDERS}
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
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Order</th>
                  <th className={th}>Customer</th>
                  <th className={th}>Courier</th>
                  <th className={`${th} text-right`}>COD</th>
                  <th className={th}>Status</th>
                  <th className={th}>Last update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data?.items.map((s) => {
                  const st = STATUS[s.status] ?? { label: s.status, tone: "neutral" as Tone };
                  return (
                    <tr key={s._id} className="hover:bg-slate-50">
                      <td className={td}>
                        <Link href={`/admin-dashboard/orders/${s.orderId}`} className="font-bold text-slate-900 hover:text-brand-dark hover:underline">
                          {s.orderNumber}
                        </Link>
                        <div className="text-xs text-slate-500">assigned {formatDateTime(s.assignedAt)}</div>
                      </td>
                      <td className={td}>
                        <div className="font-semibold text-slate-800">{s.customer}</div>
                        <div className="text-xs text-slate-500">{[s.phone, s.city ?? s.district].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className={td}>
                        <div className="font-semibold text-slate-800">{s.courierName ?? s.provider}</div>
                        {s.trackingNumber &&
                          (s.trackingUrl ? (
                            <a href={s.trackingUrl} target="_blank" rel="noreferrer" className="font-mono text-xs text-brand-dark hover:underline">
                              {s.trackingNumber}
                            </a>
                          ) : (
                            <div className="font-mono text-xs text-slate-500">{s.trackingNumber}</div>
                          ))}
                      </td>
                      <td className={`${td} text-right`}>
                        {s.paymentMethod === "cod" ? (
                          <span className="font-bold text-slate-900">{formatPriceBDT(s.codAmount)}</span>
                        ) : (
                          <span className="text-xs text-slate-400">Prepaid</span>
                        )}
                      </td>
                      <td className={td}>
                        <StatusPill tone={st.tone}>{st.label}</StatusPill>
                      </td>
                      <td className={`${td} text-xs text-slate-500`}>
                        {s.lastEvent ? (
                          <>
                            <div className="text-slate-700">{s.lastEvent.description ?? s.lastEvent.status}</div>
                            <div>
                              {formatDateTime(s.lastEvent.at)}
                              {s.lastEvent.location ? ` · ${s.lastEvent.location}` : ""}
                            </div>
                          </>
                        ) : (
                          formatDateTime(s.updatedAt)
                        )}
                      </td>
                    </tr>
                  );
                })}
                {list.data && !list.data.items.length && <EmptyRow colSpan={6}>No shipments here.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <WalletIcon className="h-3.5 w-3.5" /> No courier API is called from this page.
        </p>
      </div>
    </div>
  );
}

export default function ShipmentsPage() {
  return (
    <ClientOnly>
      <ShipmentsBody />
    </ClientOnly>
  );
}
