// Shared shapes and formatting for the "Prices & offers" dialog and page.

export type CommissionType = "PERCENTAGE" | "FIXED";

export interface PriceSet {
  restaurantPrice: number;
  restaurantPriceAfterDiscount: number | null;
  customerPrice: number;
  customerPriceBeforeDiscount: number | null;
  commissionPerUnit: number;
  discountPercent: number;
}

export interface StorePricingSummary {
  storeId: number;
  isMartOrKiosk: boolean;
  commission: number;
  commissionType: CommissionType;
  paused: boolean;
  allPaused: boolean;
  products: number;
  productCommissions: { commission: number; commissionType: CommissionType; products: number }[];
  productCommissionCount: number;
  discounts: {
    products: number;
    sizes: number;
    byPercent: { percent: number; count: number }[];
    categories: { categoryId: number; name: any; products: number }[];
    platformShareProducts: number;
    /** Most common platform share on the current offer (0 = none). */
    platformShare: number;
    /** Every product on the menu carries the offer. */
    wholeStore: boolean;
  };
  atMenuPrices: boolean;
  examples: ({ id: number; name: any } & PriceSet)[];
}

export interface PricingProduct extends PriceSet {
  id: number;
  name: any;
  category: { id: number; name: any } | null;
  customCommission: number | null;
  customCommissionType: CommissionType | null;
  platformDiscountShare: number | null;
  hasDiscount: boolean;
  appliedCommission: { commission: number; commissionType: CommissionType; source: "product" | "store" | "paused" | "none" };
  sizes: ({ id: number; name: any } & PriceSet)[];
}

export interface PricingOverviewStore {
  id: number;
  name: any;
  commission: number;
  commissionType: CommissionType;
  isMartOrKiosk: boolean;
  paused: boolean;
  products: number;
  productCommissions: number;
  discountedProducts: number;
  discountedSizes: number;
  hasCommission: boolean;
  hasDiscount: boolean;
}

export interface PricingOverview {
  totals: {
    stores: number;
    withCommission: number;
    withDiscount: number;
    atMenuPrices: number;
    paused: number;
    allPaused: boolean;
  };
  total: number;
  page: number;
  limit: number;
  stores: PricingOverviewStore[];
}

export const localText = (v: any, locale: string): string =>
  typeof v === "string" ? v : v?.[locale] ?? v?.ar ?? v?.en ?? "";

export const money = (n: number | null | undefined, isAr: boolean) =>
  `${(Number(n) || 0).toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: 2 })} ${isAr ? "ج.م" : "EGP"}`;

export const commissionText = (value: number, type: CommissionType | null | undefined, isAr: boolean) =>
  type === "PERCENTAGE" ? `${value}%` : `${value} ${isAr ? "ج.م" : "EGP"}`;

/** Fired after any pricing change so the summary chips/lists reload. */
export const STORE_PRICING_CHANGED = "store-pricing-changed";
