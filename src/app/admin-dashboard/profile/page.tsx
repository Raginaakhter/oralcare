"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { assetUrl, profileApi, uploadsApi, type Profile } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import { useAsync } from "@/lib/hooks";
import { AdminHeader, StatusPill } from "../AdminHeader";
import { Loader, btn, inputCls, useAdminAction, useAdminToast } from "../AdminShell";
import { Avatar, ClientOnly, ErrorBox } from "../DemoKit";

const strong = (p: string) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);

function ProfileBody() {
  const me = useAsync(() => profileApi.me(), []);
  if (me.loading && !me.data) return <Loader />;
  if (me.error || !me.data) return <ErrorBox error={me.error ?? "Could not load your profile"} onRetry={me.reload} />;
  return <ProfileForms key={me.data.updatedAt} profile={me.data} onSaved={(p) => me.setData(p)} />;
}

function ProfileForms({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const run = useAdminAction();
  const toast = useAdminToast();
  const { reloadUser, logout } = useAuth();
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [email, setEmail] = useState(profile.email);
  const [avatar, setAvatar] = useState(profile.avatar ?? "");
  const [emailPw, setEmailPw] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "", signOutOthers: true });
  const sessions = useAsync(() => profileApi.sessions(), []);
  const emailChanged = email.trim().toLowerCase() !== profile.email.toLowerCase();

  return (
    <div className="mx-auto w-full max-w-5xl">
      <AdminHeader breadcrumbs={[{ label: "Dashboard", href: "/admin-dashboard" }, { label: "My Profile" }]} title="My Profile" description="Your staff account, password and signed-in devices." />

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            const r = await run(
              () =>
                profileApi.update({
                  fullName: fullName.trim(),
                  // "" clears the value on the server
                  phone: phone.trim(),
                  avatar,
                  ...(emailChanged ? { email: email.trim(), currentPassword: emailPw } : {}),
                }),
              (res) => res.message ?? "Profile updated"
            );
            setSaving(false);
            if (r) {
              setEmailPw("");
              onSaved(r.data);
              void reloadUser();
            }
          }}
          className="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200/70"
        >
          <div className="flex items-center gap-4">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- served by the backend origin
              <img src={assetUrl(avatar)} alt="" className="h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <Avatar name={profile.fullName} className="h-16 w-16 text-lg" />
            )}
            <div>
              <div className="text-lg font-black text-slate-900">{profile.fullName}</div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <StatusPill tone="accent">{profile.role}</StatusPill>
                {profile.isEmailVerified ? "Email verified" : "Email not verified"}
              </div>
              <div className="mt-1 flex gap-3 text-xs font-bold">
                <label className="cursor-pointer text-brand-dark hover:underline">
                  {uploading ? "Uploading…" : "Change photo"}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploading}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      setUploading(true);
                      const up = await run(() => uploadsApi.content(f));
                      setUploading(false);
                      if (up) setAvatar(up.url);
                    }}
                  />
                </label>
                {avatar && (
                  <button type="button" onClick={() => setAvatar("")} className="text-rose-600 hover:underline">
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          <label className="block text-xs font-bold text-slate-700">
            Full name
            <input required minLength={2} maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} className={`${inputCls} mt-1.5`} />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Phone
            <input value={phone} maxLength={20} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className={`${inputCls} mt-1.5`} />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} mt-1.5`} />
          </label>
          {emailChanged && (
            <label className="block text-xs font-bold text-slate-700">
              Current password (needed to change email)
              <input type="password" required autoComplete="current-password" value={emailPw} onChange={(e) => setEmailPw(e.target.value)} className={`${inputCls} mt-1.5`} />
              <span className="mt-1 block text-[11px] font-normal text-slate-500">We&apos;ll send a verification email to the new address.</span>
            </label>
          )}
          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
            <dt className="text-slate-500">Member since</dt>
            <dd className="text-right font-semibold text-slate-800">{formatDate(profile.createdAt)}</dd>
            <dt className="text-slate-500">Password changed</dt>
            <dd className="text-right font-semibold text-slate-800">{profile.passwordChangedAt ? formatDate(profile.passwordChangedAt) : "Never"}</dd>
            <dt className="text-slate-500">Permissions</dt>
            <dd className="text-right font-semibold text-slate-800">{profile.permissions.length}</dd>
          </dl>
          <div className="flex justify-end">
            <button disabled={saving || uploading} className={btn.brand}>
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pw.next !== pw.confirm) return toast("New passwords don't match", "error");
              if (!strong(pw.next)) return toast("Use 8+ characters with upper and lower case letters and a number", "error");
              const r = await run(
                () => profileApi.changePassword({ currentPassword: pw.current, newPassword: pw.next, signOutOtherSessions: pw.signOutOthers }),
                (res) => res.message ?? "Password changed"
              );
              if (r) {
                setPw({ current: "", next: "", confirm: "", signOutOthers: true });
                void sessions.reload();
              }
            }}
            className="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-slate-200/70"
          >
            <h3 className="text-base font-black text-slate-900">Change password</h3>
            <label className="block text-xs font-bold text-slate-700">
              Current password
              <input type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              New password
              <input type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={`${inputCls} mt-1.5`} />
              <span className={`mt-1 block text-[11px] font-normal ${pw.next && !strong(pw.next) ? "text-rose-600" : "text-slate-500"}`}>
                8+ characters with upper and lower case letters and a number.
              </span>
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Confirm new password
              <input type="password" required autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={`${inputCls} mt-1.5`} />
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={pw.signOutOthers} onChange={(e) => setPw({ ...pw, signOutOthers: e.target.checked })} className="h-4 w-4 accent-brand" />
              Sign out my other devices
            </label>
            <div className="flex justify-end">
              <button className={btn.brand}>Update password</button>
            </div>
          </form>

          <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200/70">
            <h3 className="text-base font-black text-slate-900">Signed-in devices</h3>
            {sessions.error && <ErrorBox error={sessions.error} onRetry={sessions.reload} />}
            {sessions.loading && !sessions.data ? (
              <Loader />
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {sessions.data?.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        {s.device}
                        {s.current && <StatusPill tone="success">This device</StatusPill>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {s.ipAddress} · last used {formatDateTime(s.lastUsedAt)}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (s.current && !window.confirm("Sign out of this device?")) return;
                        const r = await run(() => profileApi.revokeSession(s.id), "Signed out");
                        if (!r) return;
                        if (r.data.current) await logout();
                        else void sessions.reload();
                      }}
                      className={btn.secondary}
                    >
                      Sign out
                    </button>
                  </li>
                ))}
                {sessions.data && !sessions.data.length && <li className="py-6 text-center text-sm text-slate-500">No sessions.</li>}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ClientOnly>
      <ProfileBody />
    </ClientOnly>
  );
}
