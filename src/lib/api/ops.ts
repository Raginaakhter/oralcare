/**
 * Store-operations endpoints behind the newer dashboard pages (support, invoices,
 * promotions, pre-orders, expenses, reports, abandoned carts, shipments, delivery
 * charges, notifications, media, pages & FAQ, settings, activity log, profile).
 * Paths are relative to `${API_URL}/api/v1`. See docs/STORE_OPERATIONS_API.md in the backend.
 */
import { api, downloadFile, openFile, request, type QueryValue } from "./client";
import type { Address, ID, ISODate, Order, Paginated, Permission, ShippingMethodCode, UserRole } from "./types";

type Q = Record<string, QueryValue>;
const q = (o?: object) => o as Q | undefined;
const enc = encodeURIComponent;

type PageQuery = { page?: number; limit?: number; search?: string };
type Range = { from?: string; to?: string };
export type DateRange = { from: ISODate; to: ISODate };
/** Paginated list with extra summary fields next to `items`. */
export type PageWith<T, X> = Paginated<T> & X;

/** Product reference as populated by the promotion endpoints. */
export interface ProductLite {
  _id: ID;
  productName: string;
  slug: string;
  thumbnail?: string;
  regularPrice: number;
  salePrice?: number | null;
  stockQuantity?: number;
}

// ─── Contact messages ──────────────────────────────────────

export type ContactStatus = "open" | "pending" | "resolved";
export type ContactPriority = "low" | "normal" | "high";
export type ContactSource = "contact_form" | "email" | "whatsapp" | "order";

export interface ContactMessageEntry {
  _id: ID;
  from: "customer" | "staff";
  text: string;
  by: ID | null;
  byName?: string;
  emailed: boolean;
  at: ISODate;
}

export interface ContactTicket {
  _id: ID;
  ticketNumber: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  source: ContactSource;
  orderNumber?: string;
  customer: ID | null;
  status: ContactStatus;
  priority: ContactPriority;
  lastMessageAt: ISODate;
  resolvedAt: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  messageCount?: number;
  lastMessage?: ContactMessageEntry;
  messages?: ContactMessageEntry[];
}

export const contactApi = {
  submit: (body: { name: string; email: string; phone?: string; subject: string; message: string; orderNumber?: string; website?: string }) =>
    request<{ id: ID; ticketNumber: string }>("/contact-messages", { method: "POST", body }),
};

export const adminContactApi = {
  list: (query?: PageQuery & { status?: string; priority?: string; source?: string }) =>
    api<PageWith<ContactTicket, { counts: Record<ContactStatus, number> }>>("/admin/contact-messages", { query: q(query) }),
  get: (id: ID) => api<ContactTicket>(`/admin/contact-messages/${id}`),
  reply: (id: ID, body: { message: string; status?: ContactStatus; sendEmail?: boolean }) =>
    request<ContactTicket>(`/admin/contact-messages/${id}/replies`, { method: "POST", body }),
  update: (id: ID, body: { status?: ContactStatus; priority?: ContactPriority }) =>
    request<ContactTicket>(`/admin/contact-messages/${id}`, { method: "PATCH", body }),
};

// ─── Invoices ──────────────────────────────────────────────

export type InvoiceStatus = "paid" | "unpaid" | "partial" | "void";

export interface InvoiceRow {
  invoiceNumber: string;
  orderId: ID;
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
  phone?: string;
  address?: string;
  date: ISODate;
  dueDate?: ISODate;
  status: InvoiceStatus;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  lines: { name: string; sku?: string; qty: number; price: number; total: number; isGift?: boolean }[];
  subtotal: number;
  discount: number;
  shipping: number;
  grandTotal: number;
  currency: string;
}

export const adminInvoicesApi = {
  list: (query?: PageQuery & Range & { status?: InvoiceStatus }) =>
    api<PageWith<InvoiceRow, { summary: Record<InvoiceStatus, { count: number; amount: number }> }>>("/admin/invoices", {
      query: q(query),
    }),
  download: (id: string) => downloadFile(`/admin/invoices/${enc(id)}/pdf`, undefined, `INV-${id}.pdf`),
  open: (id: string) => openFile(`/admin/invoices/${enc(id)}/pdf`, { download: false }),
};

// ─── Promotions: combos, offers, flash sales ───────────────

export type PromoState = "draft" | "scheduled" | "running" | "expired";

export interface Combo {
  _id: ID;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  items: { product: ProductLite; variationId: ID | null; quantity: number; unitPrice: number }[];
  price: number;
  stock: number | null;
  sold: number;
  startsAt: ISODate | null;
  endsAt: ISODate | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: ISODate;
  updatedAt: ISODate;
  state: PromoState;
  regularTotal: number;
  savings: number;
  stockLeft: number | null;
  available: boolean;
}

export interface ComboInput {
  name: string;
  description?: string;
  image?: string;
  items: { product: ID; variationId?: ID | null; quantity: number }[];
  price: number;
  stock: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
  displayOrder?: number;
}

export type OfferType = "percent" | "flat" | "bogo" | "free_gift" | "free_shipping";
export type OfferScope = "all" | "products" | "categories" | "brands";

type RefName = { _id: ID; name?: string; productName?: string };

export interface Offer {
  _id: ID;
  title: string;
  description?: string;
  type: OfferType;
  value: number;
  maxDiscountAmount: number | null;
  appliesTo: OfferScope;
  products: (ID | RefName)[];
  categories: (ID | RefName)[];
  brands: (ID | RefName)[];
  minOrderAmount: number;
  buyQuantity: number;
  getQuantity: number;
  giftProduct: ID | RefName | null;
  giftQuantity: number;
  startsAt: ISODate | null;
  endsAt: ISODate | null;
  isActive: boolean;
  showBadge: boolean;
  badgeText?: string;
  usageCount: number;
  totalDiscount: number;
  createdAt: ISODate;
  updatedAt: ISODate;
  state: PromoState;
}

export interface OfferInput {
  title: string;
  description?: string;
  type: OfferType;
  value?: number;
  maxDiscountAmount?: number | null;
  appliesTo?: OfferScope;
  products?: ID[];
  categories?: ID[];
  brands?: ID[];
  minOrderAmount?: number;
  buyQuantity?: number;
  getQuantity?: number;
  giftProduct?: ID | null;
  giftQuantity?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive?: boolean;
  showBadge?: boolean;
  badgeText?: string;
}

export type FlashState = "live" | "scheduled" | "ended" | "draft";

export interface FlashSale {
  _id: ID;
  name: string;
  description?: string;
  banner?: string;
  discountPercent: number;
  products: ProductLite[];
  startsAt: ISODate;
  endsAt: ISODate;
  stockCap: number;
  sold: number;
  revenue: number;
  orderCount: number;
  isActive: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
  state: FlashState;
}

export interface FlashSaleInput {
  name: string;
  description?: string;
  banner?: string;
  discountPercent: number;
  products: ID[];
  startsAt: string;
  endsAt: string;
  stockCap?: number;
  isActive?: boolean;
}

function crud<T, I>(base: string, listQuery?: Q) {
  return {
    list: (query?: PageQuery & Record<string, QueryValue>) => api<Paginated<T>>(base, { query: { ...listQuery, ...q(query) } }),
    get: (id: ID) => api<T>(`${base}/${id}`),
    create: (body: I) => request<T>(base, { method: "POST", body }),
    update: (id: ID, body: Partial<I>) => request<T>(`${base}/${id}`, { method: "PATCH", body }),
    remove: (id: ID) => request<null>(`${base}/${id}`, { method: "DELETE" }),
  };
}

export const adminCombosApi = crud<Combo, ComboInput>("/admin/combos");
export const adminOffersApi = crud<Offer, OfferInput>("/admin/offers");
export const adminFlashSalesApi = crud<FlashSale, FlashSaleInput>("/admin/flash-sales");

export const promotionsApi = {
  combos: () => api<Combo[]>("/combos", { auth: false }),
  activeOffers: () => api<Offer[]>("/offers/active", { auth: false }),
  activeFlashSales: () =>
    api<(FlashSale & { remaining: number; products: (ProductLite & { flashPrice: number })[] })[]>("/flash-sales/active", {
      auth: false,
    }),
};

// ─── Pre-orders ────────────────────────────────────────────

export type PreOrderStatus = "awaiting_stock" | "ready" | "converted" | "cancelled";

export interface PreOrderProduct {
  _id: ID;
  product: ProductLite;
  variationId: ID | null;
  price: number;
  deposit: number;
  expectedDate: ISODate | null;
  limit: number;
  booked: number;
  maxPerCustomer: number;
  isOpen: boolean;
  note?: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  remaining: number | null;
}

export interface PreOrderProductInput {
  product: ID;
  variationId?: ID | null;
  price: number;
  deposit?: number;
  expectedDate?: string | null;
  limit?: number;
  maxPerCustomer?: number;
  isOpen?: boolean;
  note?: string;
}

export interface PreOrder {
  _id: ID;
  preOrderNumber: string;
  preOrderProduct: ID;
  product: ID;
  variationId: ID | null;
  productName: string;
  customer: ID;
  customerName: string;
  customerEmail?: string;
  phone?: string;
  quantity: number;
  unitPrice: number;
  deposit: number;
  expectedDate: ISODate | null;
  shippingAddress: Address;
  shippingMethod: ShippingMethodCode;
  paymentMethod: string;
  status: PreOrderStatus;
  order: ID | null;
  orderNumber?: string;
  history?: { status: PreOrderStatus; note?: string; by?: ID; at: ISODate }[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const adminPreOrdersApi = {
  products: (query?: PageQuery & { isOpen?: boolean }) =>
    api<Paginated<PreOrderProduct>>("/admin/pre-order-products", { query: q(query) }),
  createProduct: (body: PreOrderProductInput) =>
    request<PreOrderProduct>("/admin/pre-order-products", { method: "POST", body }),
  updateProduct: (id: ID, body: Partial<Omit<PreOrderProductInput, "product" | "variationId">>) =>
    request<PreOrderProduct>(`/admin/pre-order-products/${id}`, { method: "PATCH", body }),
  list: (query?: PageQuery & { status?: string; preOrderProduct?: ID }) =>
    api<PageWith<PreOrder, { counts: Record<PreOrderStatus, number> }>>("/admin/pre-orders", { query: q(query) }),
  setStatus: (id: ID, body: { status: Exclude<PreOrderStatus, "converted">; note?: string; notifyCustomer?: boolean }) =>
    request<PreOrder>(`/admin/pre-orders/${id}/status`, { method: "PATCH", body }),
  convert: (id: ID, body: { paymentMethod?: "cod" | "online"; shippingMethod?: ShippingMethodCode; note?: string }) =>
    request<{ preOrder: PreOrder; order: Order }>(`/admin/pre-orders/${id}/convert`, { method: "POST", body }),
};

// ─── Expenses ──────────────────────────────────────────────

export type ExpenseCategory =
  | "rent"
  | "salary"
  | "marketing"
  | "packaging"
  | "courier"
  | "utilities"
  | "payment_fees"
  | "purchase"
  | "other";

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: "Rent",
  salary: "Salaries",
  marketing: "Marketing & ads",
  packaging: "Packaging",
  courier: "Courier & delivery",
  utilities: "Utilities & internet",
  payment_fees: "Payment gateway fees",
  purchase: "Inventory purchases",
  other: "Other",
};

export interface Expense {
  _id: ID;
  date: ISODate;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: string;
  reference?: string;
  note?: string;
  receipt?: string;
  createdBy?: { _id: ID; fullName: string } | ID;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface ExpenseInput {
  date: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod?: string;
  reference?: string;
  note?: string;
  receipt?: string;
}

export interface ExpenseSummary {
  range: DateRange;
  currency: string;
  total: number;
  count: number;
  operatingTotal: number;
  inventoryPurchases: number;
  previousPeriodTotal: number;
  changePercent: number | null;
  byCategory: { category: ExpenseCategory; label: string; total: number; count: number }[];
  byMonth: { month: string; total: number }[];
  byPaymentMethod: { method: string; total: number; count: number }[];
}

export const adminExpensesApi = {
  list: (query?: PageQuery & Range & { category?: string }) =>
    api<PageWith<Expense, { totalAmount: number }>>("/admin/expenses", { query: q(query) }),
  summary: (query?: Range) => api<ExpenseSummary>("/admin/expenses/summary", { query: q(query) }),
  get: (id: ID) => api<Expense>(`/admin/expenses/${id}`),
  create: (body: ExpenseInput) => request<Expense>("/admin/expenses", { method: "POST", body }),
  update: (id: ID, body: Partial<Omit<ExpenseInput, "reference" | "note" | "receipt">> & { reference?: string | null; note?: string | null; receipt?: string | null }) =>
    request<Expense>(`/admin/expenses/${id}`, { method: "PATCH", body }),
  remove: (id: ID) => request<null>(`/admin/expenses/${id}`, { method: "DELETE" }),
};

// ─── Reports ───────────────────────────────────────────────

export interface ProfitLoss {
  range: DateRange;
  currency: string;
  orders: number;
  statement: {
    productSales: number;
    discounts: number;
    refunds: number;
    deliveryCollected: number;
    totalRevenue: number;
    costOfGoodsSold: number;
    grossProfit: number;
    expenses: { category: ExpenseCategory; label: string; amount: number }[];
    totalExpenses: number;
    netProfit: number;
  };
  margins: { gross: number; net: number };
  inventoryPurchases: number;
  costCoverage: { unitsSold: number; unitsWithoutCost: number; note: string | null };
  monthly: { month: string; orders: number; revenue: number; cogs: number; grossProfit: number; expenses: number; netProfit: number }[];
}

export interface CustomerReport {
  range: DateRange;
  currency: string;
  totals: {
    totalCustomers: number;
    newSignups: number;
    buyers: number;
    newBuyers: number;
    returningBuyers: number;
    repeatPurchaseRate: number;
    averageOrdersPerBuyer: number;
    averageSpendPerBuyer: number;
    revenueFromNew: number;
    revenueFromReturning: number;
  };
  topBuyers: { customerId: ID; name: string; email?: string; phone?: string; orders: number; spent: number; lastOrderAt: ISODate; type: "new" | "returning" }[];
  signupsByDay: { date: string; count: number }[];
}

export interface TaxReport {
  range: DateRange;
  currency: string;
  vatEnabled: boolean;
  vatRate: number;
  pricesIncludeVat: boolean;
  totals: { orders: number; taxableSales: number; vatCollected: number; netSales: number };
  daily: { date: string; orders: number; taxableSales: number; vat: number; netSales: number }[];
  note?: string;
}

export interface InventoryValueReport {
  currency: string;
  totals: {
    products: number;
    units: number;
    costValue: number;
    retailValue: number;
    potentialProfit: number;
    productsWithoutCost: number;
    lowStock: number;
    outOfStock: number;
  };
  byCategory: { category: string; products: number; units: number; costValue: number; retailValue: number }[];
  topByValue: {
    productId: ID;
    productName: string;
    sku?: string;
    category?: string;
    thumbnail?: string;
    stock: number;
    costPrice: number;
    costValue: number;
    price: number;
    retailValue: number;
    status: string;
  }[];
}

export type ReportType = "sales" | "products" | "customers" | "tax" | "inventory" | "profit-loss" | "expenses" | "payments";

export const adminReportsApi = {
  profitLoss: (query?: Range) => api<ProfitLoss>("/admin/reports/profit-loss", { query: q(query) }),
  customers: (query?: Range & { top?: number }) => api<CustomerReport>("/admin/reports/customers", { query: q(query) }),
  tax: (query?: Range) => api<TaxReport>("/admin/reports/tax", { query: q(query) }),
  inventoryValue: (query?: { top?: number }) => api<InventoryValueReport>("/admin/reports/inventory-value", { query: q(query) }),
  export: (type: ReportType, query?: Range & { format?: "csv" | "xlsx" }) =>
    downloadFile(`/admin/reports/${type}/export`, q(query), `${type}-report.${query?.format ?? "csv"}`),
};

// ─── Abandoned carts ───────────────────────────────────────

export type CartState = "open" | "reminded" | "recovered" | "lost";

export interface AbandonedCart {
  id: ID;
  customerId: ID;
  customer: string;
  contact: string | null;
  phone?: string | null;
  /** Recovered carts list the order's items, which carry only name / qty / price. */
  items: { productId?: ID; variationId?: ID | null; name: string; slug?: string; thumbnail?: string; qty: number; price: number }[];
  value: number;
  lastActive: ISODate;
  state: CartState;
  reminders: number;
  lastRemindedAt: ISODate | null;
  recovered: { at: ISODate; orderId: ID; orderNumber: string | null; value: number } | null;
}

export const adminAbandonedCartsApi = {
  list: (query?: PageQuery & { state?: CartState }) =>
    api<PageWith<AbandonedCart, { counts: Record<CartState, number>; recoveredValue: number; idleMinutes: number }>>(
      "/admin/abandoned-carts",
      { query: q(query) }
    ),
  remind: (id: ID, message?: string) =>
    request<AbandonedCart>(`/admin/abandoned-carts/${id}/remind`, { method: "POST", body: message ? { message } : {} }),
};

// ─── Shipments (our own records, no courier API) ───────────

export interface ShipmentRow {
  _id: ID;
  orderId: ID;
  orderNumber: string;
  customer: string;
  phone?: string;
  city?: string;
  district?: string;
  orderStatus: string;
  paymentMethod: string;
  paymentStatus: string;
  provider: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string | null;
  consignmentId?: string | null;
  status: string;
  codAmount: number;
  lastEvent: { status: string; description?: string; location?: string | null; at: ISODate } | null;
  eventCount: number;
  assignedAt: ISODate;
  updatedAt: ISODate;
}

export const adminShipmentsApi = {
  list: (query?: PageQuery & Range & { status?: string; provider?: string }) =>
    api<PageWith<ShipmentRow, { counts: Record<string, number>; codInTransit: number }>>("/admin/shipments", { query: q(query) }),
};

// ─── Delivery charges ──────────────────────────────────────

export interface ShippingZone {
  code: ShippingMethodCode;
  name: string;
  description?: string;
  charge: number;
  perKg: number;
  estimatedDays: { min: number; max: number };
  codAvailable: boolean;
  isActive: boolean;
}

export interface ShippingSettings {
  zones: ShippingZone[];
  districtOverrides: { district: string; charge: number }[];
  freeShippingThreshold: number | null;
  includedWeightKg: number;
  codChargePercent: number;
}

export const adminShippingApi = {
  get: () => api<ShippingSettings>("/admin/shipping/settings"),
  save: (body: Partial<ShippingSettings>) => request<ShippingSettings>("/admin/shipping/settings", { method: "PUT", body }),
};

// ─── Staff notifications & broadcasts ──────────────────────

export type AdminNotificationKind = "order" | "stock" | "review" | "return" | "payment" | "support" | "system";

export interface AdminNotification {
  _id: ID;
  kind: AdminNotificationKind;
  event: string;
  title: string;
  body: string;
  href?: string;
  data?: Record<string, unknown>;
  createdAt: ISODate;
  read: boolean;
}

export type BroadcastChannel = "email" | "push" | "sms";
export type BroadcastAudience = "all_customers" | "newsletter" | "recent_buyers" | "no_orders";

export interface Broadcast {
  _id: ID;
  title: string;
  message: string;
  link?: string;
  channel: BroadcastChannel;
  audience: BroadcastAudience;
  status: string;
  recipients: number;
  sent: number;
  failed: number;
  createdBy?: { _id: ID; fullName: string } | ID;
  sentAt: ISODate | null;
  createdAt: ISODate;
  opened?: number;
}

export const adminNotificationsApi = {
  list: (query?: { kind?: AdminNotificationKind; unreadOnly?: boolean; page?: number; limit?: number }) =>
    api<PageWith<AdminNotification, { unreadCount: number; unreadByKind: Record<AdminNotificationKind, number> }>>(
      "/admin/notifications",
      { query: q(query) }
    ),
  markRead: (id: ID) => request<AdminNotification>(`/admin/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => request<{ updated: number }>("/admin/notifications/read-all", { method: "PATCH" }),
  broadcasts: (query?: { page?: number; limit?: number }) => api<Paginated<Broadcast>>("/admin/broadcasts", { query: q(query) }),
  sendBroadcast: (body: { title: string; message: string; link?: string; channel: BroadcastChannel; audience: BroadcastAudience }) =>
    request<Broadcast>("/admin/broadcasts", { method: "POST", body }),
};

// ─── Notification email ────────────────────────────────────

export type StaffEvent =
  | "new_order"
  | "cancel_request"
  | "return_request"
  | "payment_failed"
  | "low_stock"
  | "contact_message"
  | "new_review"
  | "new_pre_order"
  | "daily_summary";

export interface NotificationRecipient {
  _id: ID;
  email: string;
  name?: string;
  events: StaffEvent[];
  isActive: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface EmailTemplate {
  key: string;
  label: string;
  subject: string;
  body: string;
  isActive: boolean;
  isDefault: boolean;
  updatedAt: ISODate | null;
  variables: string[];
}

export const adminNotificationEmailApi = {
  recipients: () => api<NotificationRecipient[]>("/admin/notification-recipients"),
  addRecipient: (body: { email: string; name?: string; events?: StaffEvent[]; isActive?: boolean }) =>
    request<NotificationRecipient>("/admin/notification-recipients", { method: "POST", body }),
  updateRecipient: (id: ID, body: { email?: string; name?: string | null; events?: StaffEvent[]; isActive?: boolean }) =>
    request<NotificationRecipient>(`/admin/notification-recipients/${id}`, { method: "PATCH", body }),
  removeRecipient: (id: ID) => request<null>(`/admin/notification-recipients/${id}`, { method: "DELETE" }),
  templates: () => api<EmailTemplate[]>("/admin/email-templates"),
  template: (key: string) => api<EmailTemplate>(`/admin/email-templates/${enc(key)}`),
  saveTemplate: (key: string, body: { subject: string; body: string; isActive?: boolean }) =>
    request<EmailTemplate>(`/admin/email-templates/${enc(key)}`, { method: "PUT", body }),
  testTemplate: (key: string, body: { to?: string; subject?: string; body?: string }) =>
    request<{ to: string; subject: string; delivered: boolean }>(`/admin/email-templates/${enc(key)}/test`, {
      method: "POST",
      body,
    }),
};

// ─── Media library ─────────────────────────────────────────

export interface MediaFile {
  _id: ID;
  id: ID;
  filename: string;
  url: string;
  path: string;
  mimeType: string;
  size: number;
  category: string;
  folder: string;
  uploadedBy?: { _id: ID; fullName: string } | ID | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export const adminMediaApi = {
  list: (query?: PageQuery & { folder?: string; type?: string }) =>
    api<PageWith<MediaFile, { counts: Record<string, number>; totalSize: number }>>("/admin/media", { query: q(query) }),
};

// ─── Pages & FAQ ───────────────────────────────────────────

export interface CmsPage {
  _id?: ID;
  slug: string;
  title: string;
  path: string;
  body: string;
  metaTitle?: string;
  metaDescription?: string;
  isPublished: boolean;
  isDefault?: boolean;
  isBuiltIn?: boolean;
  updatedAt: ISODate | null;
}

export interface Faq {
  _id: ID;
  question: string;
  answer: string;
  category?: string | null;
  displayOrder: number;
  isActive?: boolean;
  createdAt?: ISODate;
  updatedAt?: ISODate;
}

export type FaqInput = { question: string; answer: string; category?: string | null; displayOrder?: number; isActive?: boolean };

export const adminPagesApi = {
  list: () => api<CmsPage[]>("/admin/pages"),
  get: (slug: string) => api<CmsPage>(`/admin/pages/${enc(slug)}`),
  save: (slug: string, body: { title: string; body: string; metaTitle?: string; metaDescription?: string; isPublished?: boolean }) =>
    request<CmsPage>(`/admin/pages/${enc(slug)}`, { method: "PUT", body }),
  faqs: (query?: { search?: string; category?: string; isActive?: boolean }) => api<Faq[]>("/admin/faqs", { query: q(query) }),
  createFaq: (body: FaqInput) => request<Faq>("/admin/faqs", { method: "POST", body }),
  updateFaq: (id: ID, body: Partial<FaqInput>) => request<Faq>(`/admin/faqs/${id}`, { method: "PATCH", body }),
  removeFaq: (id: ID) => request<null>(`/admin/faqs/${id}`, { method: "DELETE" }),
};

export const publicPagesApi = {
  page: (slug: string) => api<CmsPage>(`/pages/${enc(slug)}`, { auth: false }),
  faqs: (category?: string) => api<Faq[]>("/faqs", { auth: false, query: { category } }),
};

// ─── Settings ──────────────────────────────────────────────

export interface StoreSettings {
  general: {
    storeName: string;
    legalName: string;
    supportEmail: string;
    supportPhone: string;
    tradeLicenseNo: string;
    binNumber: string;
    address: string;
    logo: string;
    favicon: string;
    primaryColor: string;
    accentColor: string;
    currency: string;
    timezone: string;
    language: "en" | "bn";
  };
  payments: {
    gateways: Record<string, { enabled: boolean; sandbox: boolean; credentials: Record<string, string> }>;
    cod: { enabled: boolean; maxOrderValue: number | null; extraCharge: number };
  };
  checkout: {
    minOrderAmount: number;
    orderNumberPrefix: string;
    autoCancelUnpaidHours: number;
    returnWindowDays: number;
    allowGuestCheckout: boolean;
    requirePhoneOtpForCod: boolean;
    allowCancellationRequests: boolean;
    vat: { enabled: boolean; rate: number; pricesIncludeVat: boolean };
  };
  notifications: {
    email: { fromName: string; fromEmail: string; smtpHost: string; smtpPort: number | null; smtpUser: string; smtpPassword: string };
    sms: { provider: "" | "ssl_wireless" | "bulksmsbd" | "alpha_sms"; senderId: string; apiKey: string };
    customerEvents: Record<string, boolean>;
    staff: { newOrderAlertEmail: string; lowStockAlerts: boolean; dailySummary: boolean };
  };
  seo: {
    homeTitle: string;
    metaDescription: string;
    keywords: string;
    shareImage: string;
    allowIndexing: boolean;
    autoSitemap: boolean;
    social: { facebook: string; instagram: string; youtube: string; tiktok: string };
  };
  integrations: {
    ga4Id: string;
    gtmId: string;
    facebookPixelId: string;
    facebookCapiToken: string;
    messengerPageId: string;
    whatsappNumber: string;
    cloudinaryOptimisation: boolean;
  };
  maintenance: { enabled: boolean; message: string };
}

export type SettingsSection = keyof StoreSettings;

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export const adminSettingsApi = {
  get: () => api<StoreSettings>("/admin/settings"),
  save: <S extends SettingsSection>(section: S, body: DeepPartial<StoreSettings[S]>) =>
    request<StoreSettings[S]>(`/admin/settings/${section}`, { method: "PUT", body }),
};

/** GET /settings/public — the non-secret parts the storefront may read. */
export type PublicSettings = {
  general?: Partial<StoreSettings["general"]>;
  seo?: DeepPartial<StoreSettings["seo"]>;
  integrations?: Partial<Omit<StoreSettings["integrations"], "facebookCapiToken">>;
  maintenance?: Partial<StoreSettings["maintenance"]>;
  checkout?: { minOrderAmount?: number; allowCancellationRequests?: boolean; returnWindowDays?: number; vat?: Partial<StoreSettings["checkout"]["vat"]> };
  payments?: {
    cod?: Partial<StoreSettings["payments"]["cod"]>;
    gateways?: Record<string, { enabled?: boolean }>;
  };
  shipping?: { freeShippingThreshold: number | null; codChargePercent: number };
};

export const publicSettingsApi = {
  get: () => api<PublicSettings>("/settings/public", { auth: false }),
};

// ─── Activity log ──────────────────────────────────────────

export type ActivityArea =
  | "orders"
  | "catalog"
  | "content"
  | "marketing"
  | "customers"
  | "finance"
  | "support"
  | "staff"
  | "auth"
  | "settings"
  | "other";

export interface ActivityEntry {
  _id: ID;
  actor: ID | null;
  actorName: string;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  area: ActivityArea;
  method: string;
  path: string;
  target?: string | null;
  targetId?: ID | null;
  statusCode: number;
  ip?: string;
  userAgent?: string;
  meta?: Record<string, unknown>;
  createdAt: ISODate;
}

export const adminActivityApi = {
  list: (query?: PageQuery & Range & { area?: string; actor?: ID }) =>
    api<PageWith<ActivityEntry, { areas: Partial<Record<ActivityArea, number>> }>>("/admin/activity-logs", { query: q(query) }),
};

// ─── My profile ────────────────────────────────────────────

export interface Profile {
  _id: ID;
  fullName: string;
  email: string;
  role: UserRole;
  isEmailVerified: boolean;
  phone?: string;
  avatar?: string;
  passwordChangedAt: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  permissions: Permission[];
}

export interface AuthSession {
  id: ID;
  device: string;
  userAgent: string;
  ipAddress: string;
  lastUsedAt: ISODate;
  createdAt: ISODate;
  expiresAt: ISODate;
  current: boolean;
}

export const profileApi = {
  me: () => api<Profile>("/auth/me"),
  update: (body: { fullName?: string; phone?: string; avatar?: string; email?: string; currentPassword?: string }) =>
    request<Profile>("/auth/me", { method: "PATCH", body }),
  changePassword: (body: { currentPassword: string; newPassword: string; signOutOtherSessions?: boolean }) =>
    request<{ signedOutSessions: number }>("/auth/change-password", { method: "POST", body }),
  sessions: () => api<AuthSession[]>("/auth/sessions"),
  revokeSession: (id: ID) => request<{ current: boolean }>(`/auth/sessions/${id}`, { method: "DELETE" }),
};
