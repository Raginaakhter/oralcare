/**
 * Store contact details, social links, return window and payment methods,
 * read from the backend: Settings (GET /settings/public) first, then the
 * Footer CMS (GET /footer). Nothing is hard-coded — a value missing in both
 * stays empty and the UI hides it.
 */
import type { PublicFooter } from "@/lib/api/types";
import type { PublicSettings } from "@/lib/api/ops";

export type SocialKey = "facebook" | "instagram" | "youtube" | "tiktok";

export interface StoreInfo {
  name: string;
  phone: string;
  /** tel: link for the phone, or "" */
  telHref: string;
  /** wa.me link (WhatsApp number, else the phone), or "" */
  whatsappHref: string;
  email: string;
  address: string;
  social: Partial<Record<SocialKey, string>>;
  /** Days a customer may return an order; null when not set. */
  returnDays: number | null;
  /** Labels of the payment methods enabled at checkout, e.g. ["Cash on Delivery", "bKash"]. */
  paymentMethods: string[];
  freeShippingThreshold: number | null;
}

const GATEWAY_LABEL: Record<string, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  sslcommerz: "Visa / Mastercard (SSLCommerz)",
};

const digits = (s: string) => s.replace(/\D/g, "");

export const EMPTY_STORE_INFO: StoreInfo = {
  name: "",
  phone: "",
  telHref: "",
  whatsappHref: "",
  email: "",
  address: "",
  social: {},
  returnDays: null,
  paymentMethods: [],
  freeShippingThreshold: null,
};

export function buildStoreInfo(settings: PublicSettings | null | undefined, footer: PublicFooter | null | undefined): StoreInfo {
  const g = settings?.general ?? {};
  const f = footer?.settings ?? {};
  const phone = (g.supportPhone || f.contactPhone || "").trim();
  const wa = digits(settings?.integrations?.whatsappNumber || f.whatsappNumber || phone);

  const social: StoreInfo["social"] = {};
  for (const k of ["facebook", "instagram", "youtube", "tiktok"] as const) {
    const fromSettings = settings?.seo?.social?.[k];
    const fromFooter = footer?.socialLinks?.find((s) => s.platform === k && s.isActive !== false)?.url;
    const url = fromSettings || fromFooter;
    if (url) social[k] = url;
  }

  const paymentMethods: string[] = [];
  if (settings?.payments?.cod?.enabled) paymentMethods.push("Cash on Delivery");
  for (const [key, gw] of Object.entries(settings?.payments?.gateways ?? {})) {
    if (gw?.enabled) paymentMethods.push(GATEWAY_LABEL[key] ?? key);
  }

  const returnDays = settings?.checkout?.returnWindowDays;
  return {
    name: g.storeName || "",
    phone,
    telHref: phone ? `tel:${phone.replace(/[^0-9+]/g, "")}` : "",
    whatsappHref: wa ? `https://wa.me/${wa}` : "",
    email: (g.supportEmail || f.contactEmail || "").trim(),
    address: (g.address || f.businessAddress || "").trim(),
    social,
    returnDays: typeof returnDays === "number" && returnDays > 0 ? returnDays : null,
    paymentMethods,
    freeShippingThreshold: settings?.shipping?.freeShippingThreshold ?? null,
  };
}

/** "Cash on Delivery, bKash and Nagad" */
export function listText(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
