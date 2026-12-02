import Link from "next/link";
import { PageHero } from "@/components/SiteShell";
import {
  TruckIcon,
  CheckBadgeIcon,
  ShieldIcon,
  ArrowRightIcon,
} from "@/components/icons";
import { getCmsPage, getShippingMethods, getStoreInfo } from "@/lib/api/server";
import { formatPriceBDT } from "@/lib/format";
import { CmsPageBody } from "@/components/CmsPageBody";

const defaultMetadata = {
  title: "Shipping & Delivery - OralCareBD",
  description: "Shipping zones, delivery timelines and costs across Bangladesh.",
};

const daysText = (d: { min: number; max: number }) => (d.min === d.max ? String(d.max) : `${d.min}–${d.max}`);

/** Zones, charges, delivery times and free-delivery rules come from GET /shipping/methods (Admin → Delivery Charges). */
async function DefaultContent() {
  const [shipping, store] = await Promise.all([getShippingMethods(), getStoreInfo()]);
  const methods = shipping?.methods ?? [];
  const free = shipping?.freeShippingThreshold ?? null;
  const overrides = shipping?.districtOverrides ?? [];
  const includedKg = shipping?.includedWeightKg ?? 0;
  const codPct = shipping?.codChargePercent ?? 0;
  const contact = store.whatsappHref ? "message us on WhatsApp" : store.email ? `email us at ${store.email}` : "contact us";

  const faq = [
    ...methods
      .filter((m) => m.estimatedDays.min === 0)
      .map((m) => ({
        q: `Do you offer same-day delivery (${m.name})?`,
        a: `Yes — choose ${m.name} at checkout (${formatPriceBDT(m.charge)}, delivered within ${daysText(m.estimatedDays)} day(s)).${
          m.codAvailable ? "" : " Cash on delivery is not available for this option."
        }`,
      })),
    {
      q: "Can I change my shipping address after ordering?",
      a: `Before the order is shipped, ${contact} with your order number. Once it is with the courier the address cannot be changed.`,
    },
    {
      q: "How do I track my order?",
      a: "Once your parcel is handed to the courier you can follow it on the Track Order page or under My Account → My Orders.",
    },
  ];

  return (
    <>
      <PageHero
        title="Shipping & Delivery"
        subtitle={free ? `Tracked delivery across Bangladesh — free on orders over ${formatPriceBDT(free)}.` : "Tracked delivery across Bangladesh."}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Shipping Policy" }]}
      />

      <main className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Hero stats */}
        {(methods.length > 0 || free) && (
          <div className="grid gap-5 sm:grid-cols-3">
            {methods.slice(0, free ? 2 : 3).map((m, i) => (
              <StatCard
                key={m.code}
                icon={i ? <CheckBadgeIcon className="h-5 w-5" /> : <TruckIcon className="h-5 w-5" />}
                number={daysText(m.estimatedDays)}
                unit="days"
                label={m.name}
              />
            ))}
            {free && <StatCard icon={<ShieldIcon className="h-5 w-5" />} number={`${formatPriceBDT(free)}+`} unit="" label="Free Delivery" />}
          </div>
        )}

        {/* Zones table */}
        <section className="mt-10 overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200">
          <div className="border-b border-slate-100 bg-brand-soft px-6 py-5">
            <h2 className="text-lg font-black text-slate-900">Shipping Zones & Costs</h2>
            <p className="mt-1 text-sm text-slate-600">
              {free ? `Orders of ${formatPriceBDT(free)} or more (after discounts) ship free. ` : ""}
              {includedKg > 0 ? `Charges cover parcels up to ${includedKg} kg; heavier parcels add the per-kg rate. ` : ""}
              {codPct > 0 ? `Cash on delivery adds ${codPct}% of the order value.` : ""}
            </p>
          </div>
          {methods.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3">Zone</th>
                    <th className="px-6 py-3">Delivery Time</th>
                    <th className="px-6 py-3">Charge</th>
                    <th className="px-6 py-3">Cash on Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {methods.map((m) => (
                    <ZoneRow
                      key={m.code}
                      zone={m.name}
                      note={m.description}
                      time={`${daysText(m.estimatedDays)} day(s)`}
                      charge={`${formatPriceBDT(m.charge)}${m.perKg ? ` + ${formatPriceBDT(m.perKg)}/kg` : ""}`}
                      free={m.codAvailable ? "Available" : "Not available"}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-6 py-8 text-sm text-slate-500">Delivery charges are shown at checkout.</p>
          )}
          {overrides.length > 0 && (
            <div className="border-t border-slate-100 px-6 py-4 text-sm text-slate-600">
              <span className="font-bold text-slate-900">District rates: </span>
              {overrides.map((o) => `${o.district} ${formatPriceBDT(o.charge)}`).join(" · ")}
            </div>
          )}
        </section>

        {/* Process */}
        <section className="mt-12">
          <h2 className="text-2xl font-black text-slate-900">How We Ship</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StepCard step="01" title="Order Placed" desc="We receive your order and confirm it." />
            <StepCard step="02" title="Packed & Prepared" desc="Items are picked, checked and packed." />
            <StepCard step="03" title="In Transit" desc="Handed to the courier with a tracking number." />
            <StepCard step="04" title="Delivered" desc="Delivered to your door." />
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-12 space-y-3">
          <h2 className="text-2xl font-black text-slate-900">Shipping FAQ</h2>
          {faq.map((item) => (
            <details key={item.q} className="group rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <summary className="flex cursor-pointer items-start justify-between gap-4 text-sm font-bold text-slate-900">
                {item.q}
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-dark transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm text-slate-600">{item.a}</p>
            </details>
          ))}
        </section>

        {/* CTA */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-brand via-brand to-brand-dark p-8 text-white">
          <div>
            <h2 className="text-xl font-black">Ready to Shop?</h2>
            {free && <p className="mt-1 text-sm opacity-90">Free delivery on orders over {formatPriceBDT(free)}.</p>}
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-brand-dark hover:bg-slate-100"
          >
            Shop Now
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </>
  );
}

function StatCard({
  icon,
  number,
  unit,
  label,
}: {
  icon: React.ReactNode;
  number: string;
  unit: string;
  label: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200">
      <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
        {icon}
      </div>
      <div className="mt-3 flex items-baseline justify-center gap-1">
        <span className="text-3xl font-black text-slate-900">{number}</span>
        {unit && <span className="text-sm font-semibold text-slate-500">{unit}</span>}
      </div>
      <div className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>
    </div>
  );
}

function ZoneRow({
  zone,
  note,
  time,
  charge,
  free,
}: {
  zone: string;
  note?: string;
  time: string;
  charge: string;
  free: string;
}) {
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-6 py-4 font-bold text-slate-900">
        {zone}
        {note && <div className="text-xs font-normal text-slate-500">{note}</div>}
      </td>
      <td className="px-6 py-4 text-slate-700">{time}</td>
      <td className="px-6 py-4 font-bold text-slate-900">{charge}</td>
      <td className="px-6 py-4">
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand-dark">
          {free}
        </span>
      </td>
    </tr>
  );
}

function StepCard({
  step,
  title,
  desc,
}: {
  step: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
      <div className="display-font text-3xl font-black text-brand/30">
        {step}
      </div>
      <h3 className="mt-2 text-base font-black text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-600">{desc}</p>
    </div>
  );
}

const SLUG = "shipping-policy";

/** A version saved and published in the dashboard (Content → Pages) replaces the built-in text. */
export async function generateMetadata() {
  const cms = await getCmsPage(SLUG);
  if (!cms) return defaultMetadata;
  return {
    title: cms.metaTitle || `${cms.title} - OralCareBD`,
    description: cms.metaDescription || defaultMetadata.description,
  };
}

export default async function ShippingPolicyPage() {
  const cms = await getCmsPage(SLUG);
  return cms ? <CmsPageBody page={cms} /> : <DefaultContent />;
}
