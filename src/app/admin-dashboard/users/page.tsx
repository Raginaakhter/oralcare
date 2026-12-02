"use client";

import { useState } from "react";
import Link from "next/link";
import { staffApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { EmptyRow, Loader, Pagination, btn } from "../AdminShell";
import { Avatar, SearchBox, StatCard, TableCard, Tabs, td, th, theadRow } from "../DemoKit";
import { UserIcon, ShieldIcon, CheckBadgeIcon } from "@/components/icons";

type Kind = "all" | "staff" | "customer";

/** Every account (staff and customers) from GET /admin/users. */
export default function UsersPage() {
  const [kind, setKind] = useState<Kind>("all");
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);

  const list = useAsync(
    () => staffApi.list({ type: kind === "all" ? undefined : kind, search: applied || undefined, page, limit: 20 }),
    [kind, applied, page]
  );
  // Totals for the summary cards (one row each; only `total` is used).
  const totals = useAsync(async () => {
    const [all, staff, customers] = await Promise.all([
      staffApi.list({ limit: 1 }),
      staffApi.list({ type: "staff", limit: 1 }),
      staffApi.list({ type: "customer", limit: 1 }),
    ]);
    return { all: all.total, staff: staff.total, customers: customers.total };
  }, []);

  const t = totals.data;
  const items = list.data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl">
      <AdminHeader
        breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "Users" }]}
        title="Users"
        description="Every account on the store — customers and staff."
        actions={
          <Link href="/admin-dashboard/staff" className={btn.primary}>
            <ShieldIcon className="h-3.5 w-3.5" /> Manage staff access
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard tone="sky" icon={<UserIcon className="h-4 w-4" />} label="All accounts" value={t ? t.all.toLocaleString() : "—"} />
        <StatCard tone="teal" icon={<UserIcon className="h-4 w-4" />} label="Customers" value={t ? t.customers.toLocaleString() : "—"} href="/admin-dashboard/customers" />
        <StatCard tone="violet" icon={<CheckBadgeIcon className="h-4 w-4" />} label="Staff" value={t ? t.staff.toLocaleString() : "—"} href="/admin-dashboard/staff" />
      </div>

      <div className="mt-6 space-y-4">
        <Tabs
          value={kind}
          onChange={(v) => {
            setKind(v);
            setPage(1);
          }}
          tabs={[
            { value: "all", label: "All", count: t?.all },
            { value: "customer", label: "Customers", count: t?.customers },
            { value: "staff", label: "Staff", count: t?.staff },
          ]}
        />
        <TableCard
          toolbar={
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setApplied(search.trim());
                setPage(1);
              }}
              className="flex w-full flex-wrap gap-2"
            >
              <SearchBox value={search} onChange={setSearch} placeholder="Name or email…" />
              <button className={btn.secondary}>Search</button>
            </form>
          }
          footer={list.data && list.data.totalPages > 1 && <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onChange={setPage} />}
        >
          {list.loading ? (
            <Loader />
          ) : list.error ? (
            <p className="p-6 text-sm font-semibold text-rose-700">{list.error}</p>
          ) : (
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>User</th>
                  <th className={th}>Type</th>
                  <th className={th}>Role</th>
                  <th className={th}>Email</th>
                  <th className={th}>Joined</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => {
                  const isCustomer = a.role === "user";
                  return (
                    <tr key={a._id} className="hover:bg-slate-50">
                      <td className={td}>
                        <div className="flex items-center gap-3">
                          <Avatar name={a.fullName} />
                          <div>
                            <div className="font-bold text-slate-900">{a.fullName}</div>
                            <div className="text-xs text-slate-500">{a.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className={td}>
                        <StatusPill tone={isCustomer ? "info" : "accent"}>{isCustomer ? "Customer" : "Staff"}</StatusPill>
                      </td>
                      <td className={`${td} text-xs font-semibold text-slate-700`}>{a.roleName || a.role}</td>
                      <td className={td}>
                        <StatusPill tone={a.isEmailVerified ? "success" : "warning"}>{a.isEmailVerified ? "Verified" : "Unverified"}</StatusPill>
                      </td>
                      <td className={`${td} text-xs text-slate-500`}>{formatDate(a.createdAt)}</td>
                      <td className={`${td} text-right`}>
                        <Link
                          href={isCustomer ? `/admin-dashboard/customers/${a._id}` : `/admin-dashboard/staff?role=${encodeURIComponent(a.role)}`}
                          className="text-xs font-bold text-brand-dark hover:underline"
                        >
                          {isCustomer ? "View" : "Manage"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {!items.length && <EmptyRow colSpan={6}>No users match.</EmptyRow>}
              </tbody>
            </table>
          )}
        </TableCard>
      </div>
    </div>
  );
}
