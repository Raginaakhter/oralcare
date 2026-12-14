"use client";

import React, { useMemo, useState } from "react";
import { publicPagesApi } from "@/lib/api";
import { useAsync, useShippingMethods, useStoreInfo } from "@/lib/hooks";
import { formatPriceBDT } from "@/lib/format";
import { listText, type StoreInfo } from "@/lib/store-info";
import type { ShippingMethodsResult } from "@/lib/api";
import Link from "next/link";
import { PageHero } from "@/components/SiteShell";
import {
  ArrowRightIcon,
  SparkIcon,
  WhatsappIcon,
  MailIcon,
  ShieldIcon,
  TruckIcon,
  ReturnIcon,
  HeadsetIcon,
  SearchIcon,
} from "@/components/icons";

type Group = { title: string; icon: React.ReactNode; accent: string; items: { q: string; a: string }[] };

/**
 * Built-in answers, shown until FAQs are added in the dashboard. Prices, delivery times,
 * payment methods, return window and contact details are filled in from the API
 * (GET /settings/public, /footer, /shipping/methods); a question whose facts are unknown is left out.
 */
function builtInGroups(store: StoreInfo, shipping: ShippingMethodsResult | null): Group[] {
  const methods = shipping?.methods ?? [];
  const free = shipping?.freeShippingThreshold ?? store.freeShippingThreshold;
  const contact = store.whatsappHref ? "message us on WhatsApp" : store.email ? `email us at ${store.email}` : "contact us";
  const days = store.returnDays;
  const cod = store.paymentMethods.includes("Cash on Delivery");

  const orders: Group["items"] = [];
  if (store.paymentMethods.length) orders.push({ q: "What payment methods do you accept?", a: `We accept ${listText(store.paymentMethods)}.` });
  if (cod)
    orders.push({
      q: "Can I pay cash on delivery?",
      a: `Yes. Choose Cash on Delivery at checkout and pay the delivery rider when your parcel arrives${methods.some((m) => !m.codAvailable) ? ` (not available for ${listText(methods.filter((m) => !m.codAvailable).map((m) => m.name))})` : ""}.`,
    });
  orders.push({
    q: "Can I cancel my order after placing it?",
    a: "Yes, while it has not been shipped. Open the order under My Account → My Orders and request cancellation, or " + contact + ".",
  });

  const delivery: Group["items"] = [];
  if (methods.length) {
    delivery.push({
      q: "How long does delivery take, and how much does it cost?",
      a: methods
        .map((m) => `${m.name}: ${formatPriceBDT(m.charge)}, ${m.estimatedDays.min === m.estimatedDays.max ? m.estimatedDays.max : `${m.estimatedDays.min}–${m.estimatedDays.max}`} day(s)`)
        .join(". ") + ".",
    });
  }
  if (free) delivery.push({ q: "How do I get free delivery?", a: `Delivery is free on orders of ${formatPriceBDT(free)} or more (after discounts).` });
  delivery.push({
    q: "How can I track my shipment?",
    a: "Once your parcel is handed to the courier you can follow it on the Track Order page or under My Account → My Orders.",
  });

  const returns: Group["items"] = [];
  if (days)
    returns.push({
      q: `What is your ${days}-day return policy?`,
      a: `Unopened products in their original packaging can be returned within ${days} day${days === 1 ? "" : "s"} of delivery. Request a return from the order page under My Account → My Orders.`,
    });
  returns.push({
    q: "What if my parcel arrives damaged?",
    a: "Take photos of the parcel and open a return from the order page with the photos attached, or " + contact + ".",
  });

  return [
    { title: "Orders & Payment", icon: <ShieldIcon className="h-5 w-5" />, accent: "emerald", items: orders },
    { title: "Shipping & Delivery", icon: <TruckIcon className="h-5 w-5" />, accent: "blue", items: delivery },
    {
      title: "Products & Authenticity",
      icon: <SparkIcon className="h-5 w-5" />,
      accent: "emerald",
      items: [
        {
          q: "Are your products authentic?",
          a: "Yes. Every product is sourced from the manufacturer or an authorised distributor and arrives sealed.",
        },
      ],
    },
    { title: "Returns & Refunds", icon: <ReturnIcon className="h-5 w-5" />, accent: "blue", items: returns },
  ].filter((g) => g.items.length > 0);
}

const ICONS = [<ShieldIcon key="s" className="h-5 w-5" />, <TruckIcon key="t" className="h-5 w-5" />, <SparkIcon key="p" className="h-5 w-5" />, <ReturnIcon key="r" className="h-5 w-5" />];

export default function FAQPage() {
  const [search, setSearch] = useState("");
  // FAQs managed in the dashboard (GET /faqs); the built-in list shows until any are added.
  const live = useAsync(() => publicPagesApi.faqs(), []);
  const store = useStoreInfo();
  const shipping = useShippingMethods();
  const groups = useMemo(() => {
    if (!live.data?.length) return builtInGroups(store, shipping);
    const byCat = new Map<string, { q: string; a: string }[]>();
    for (const f of live.data) {
      const cat = f.category?.trim() || "General";
      byCat.set(cat, [...(byCat.get(cat) ?? []), { q: f.question, a: f.answer }]);
    }
    return Array.from(byCat, ([title, items], i) => ({
      title,
      icon: ICONS[i % ICONS.length],
      accent: i % 2 ? "blue" : "emerald",
      items,
    }));
  }, [live.data, store, shipping]);

  const filteredGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          !search.trim() ||
          it.q.toLowerCase().includes(search.toLowerCase()) ||
          it.a.toLowerCase().includes(search.toLowerCase())
      ),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <PageHero
        title="Frequently Asked Questions"
        subtitle="Quick answers about orders, payment, delivery and returns."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "FAQ" }]}
      />

      <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Search Bar */}
        <div className="mb-10 mx-auto max-w-xl">
          <div className="relative">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions (e.g. shipping, bKash, sensitivity, returns)..."
              className="h-12 w-full rounded-full border border-slate-200 bg-white pl-5 pr-12 text-sm shadow-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <span className="pointer-events-none absolute right-4 top-3.5 text-slate-400">
              <SearchIcon className="h-5 w-5" />
            </span>
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
          {/* FAQ Accordion Groups */}
          <div className="space-y-10">
            {filteredGroups.length === 0 ? (
              <div className="rounded-3xl bg-white p-12 text-center ring-1 ring-slate-100 shadow-sm">
                <h3 className="text-base font-bold text-slate-900">
                  No matching questions found
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Try another keyword or message our live team on WhatsApp.
                </p>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-4 rounded-full bg-brand px-5 py-2 text-xs font-bold text-white hover:bg-brand-dark"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              filteredGroups.map((g) => {
                const bubble =
                  g.accent === "blue"
                    ? "bg-brand-blue-soft text-brand-blue-dark"
                    : "bg-brand-soft text-brand-dark";
                return (
                  <section key={g.title}>
                    <div className="mb-5 flex items-center gap-3">
                      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${bubble}`}>
                        {g.icon}
                      </span>
                      <h2 className="text-xl font-extrabold text-slate-900">{g.title}</h2>
                    </div>
                    <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100 shadow-sm">
                      {g.items.map((it) => (
                        <details key={it.q} className="group" open={Boolean(search)}>
                          <summary className="flex cursor-pointer items-start justify-between gap-4 px-6 py-4 text-sm font-semibold text-slate-900 transition hover:bg-slate-50">
                            {it.q}
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-dark transition group-open:rotate-45">
                              +
                            </span>
                          </summary>
                          <div className="px-6 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {it.a}
                          </div>
                        </details>
                      ))}
                    </div>
                  </section>
                );
              })
            )}
          </div>

          {/* Aside support cards */}
          <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-3xl bg-gradient-to-br from-brand via-brand to-brand-blue p-6 text-white shadow-xl shadow-brand/20">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-md">
                <HeadsetIcon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-lg font-extrabold">Have a Specific Question?</h3>
              <p className="mt-1 text-xs opacity-90 leading-relaxed">
                Our care staff and dental advisors are ready to answer any questions about our Australian oral care range.
              </p>
              <div className="mt-5 space-y-2">
                {store.whatsappHref && (
                <a
                  href={store.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-brand-dark hover:bg-slate-100 shadow-md"
                >
                  <WhatsappIcon className="h-4 w-4" />
                  Ask on WhatsApp
                </a>
                )}
                {store.email && (
                <a
                  href={`mailto:${store.email}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-xs font-bold text-white ring-1 ring-white/30 hover:bg-white/20"
                >
                  <MailIcon className="h-4 w-4" />
                  Email Support
                </a>
                )}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-100 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Useful Links</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                {[
                  { label: "Shipping & Delivery Policy", href: "/shipping-policy" },
                  { label: "Return & Refund Policy", href: "/return-refund-policy" },
                  { label: "Privacy Policy", href: "/privacy-policy" },
                  { label: "Terms & Conditions", href: "/terms" },
                  { label: "Track My Order", href: "/track-order" },
                  { label: "Contact Us", href: "/contact-us" },
                ].map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="inline-flex items-center gap-1.5 hover:text-brand-dark transition"
                    >
                      <ArrowRightIcon className="h-3 w-3" />
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}
