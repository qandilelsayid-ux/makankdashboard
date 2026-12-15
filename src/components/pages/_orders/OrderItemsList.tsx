import type { ApiResponseOrderItemsItem } from "@/pages/dashboard/orders/types";
import { PriceAmount } from "@/components/PriceAmount";
import { Badge } from "@/components/ui/badge";
import { Gift, User as UserIcon, Package } from "lucide-react";
import { useLocale, useTranslations } from "@/lib/i18n";
import Image from "@/lib/Image";
import { getEnv } from "@/lib/env";
import OrderItemActions from "./OrderItemActions";

const imgUrl = getEnv("VITE_API_IMG_URL");

type PricingSnapshot = {
    originalUnitBase: number;
    editedUnitBase: number | null;
    commission: { commission: number; commissionType: string };
    discount: { value: number; type: string };
    commissionAmount: number;
    discountAmount: number;
    netCommission: number;
    finalCustomerPrice: number;
};

export default function OrderItemsList({ items, orderId, storeId, canEditItems = false, showPricing = false, invoiceItems = [] }: {
    items: ApiResponseOrderItemsItem[];
    storeCommission?: number;
    orderId?: number;
    // The restaurant, for picking a replacement product (16 Dec).
    storeId?: number;
    canEditItems?: boolean;
    showPricing?: boolean;
    invoiceItems?: { orderItemId: number; pricing?: PricingSnapshot }[];
}) {
    const t = useTranslations();
    const locale = useLocale();
    const isAr = locale === "ar";
    const pricingByItem = new Map(invoiceItems.map(item => [item.orderItemId, item.pricing]));
    const rate = (type: string, value: number) => type === "PERCENTAGE" ? `${value.toFixed(2).replace(/\.?0+$/, "")}%` : null;

    // ── Group items by bundle ──────────────────────────────────────────────
    const bundleMap = new Map<number, { bundle: NonNullable<ApiResponseOrderItemsItem["OrderBundle"]>; items: ApiResponseOrderItemsItem[] }>();
    const regularItems: ApiResponseOrderItemsItem[] = [];

    for (const item of items) {
        if (item.orderBundleId && item.OrderBundle) {
            const existing = bundleMap.get(item.orderBundleId);
            if (existing) {
                existing.items.push(item);
            } else {
                bundleMap.set(item.orderBundleId, { bundle: item.OrderBundle, items: [item] });
            }
        } else {
            regularItems.push(item);
        }
    }

    // ── Single item renderer ───────────────────────────────────────────────
    const renderItem = (item: ApiResponseOrderItemsItem, insideBundle = false) => {
        const pricing = pricingByItem.get(item.id);
        const customerPrice = pricing?.finalCustomerPrice ?? item.price;
        const restaurantPrice = item.restaurantLineTotal;
        return (
        <div
            key={item.id}
            className={`flex items-start gap-3 p-3 rounded-lg border sm:gap-4 sm:p-4 ${
                insideBundle
                    ? "border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    : "border"
            }`}
        >
            <div className="relative h-14 w-14 shrink-0 rounded-md overflow-hidden bg-gray-100 dark:bg-gray-800 print:hidden sm:h-20 sm:w-20">
                {item.Service?.image ? (
                    <Image
                        src={imgUrl + item.Service.image}
                        alt={item.Service.name[locale as "en" | "ar"] || item.Service.name.en}
                        fill
                        className="object-cover"
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center text-gray-400">
                        <UserIcon className="h-8 w-8" />
                    </div>
                )}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                        {(item.Service as any)?.Category?.name && (
                            <Badge variant="outline" className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                                {(item.Service as any).Category.name[locale as "en" | "ar"] || (item.Service as any).Category.name.ar || (item.Service as any).Category.name.en}
                            </Badge>
                        )}
                        <h4 className="font-semibold text-base truncate">
                            {item.Service?.name[locale as "en" | "ar"] || item.Service?.name.en}
                        </h4>
                        {item.isFree ? (
                            <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300 flex items-center gap-1">
                                <Gift className="h-3 w-3" />
                                {t("Free")}
                            </Badge>
                        ) : (
                            insideBundle && (
                                <Badge variant="outline" className="text-xs">
                                    {t("Paid")}
                                </Badge>
                            )
                        )}
                    </div>
                    <div className="flex items-center gap-1 self-end font-semibold whitespace-nowrap sm:self-start">
                        {canEditItems && orderId && !insideBundle && !item.isFree && !item.orderBundleId && (
                            <OrderItemActions
                                orderId={orderId}
                                itemId={item.id}
                                productName={(item.Service?.name as any)?.[locale] || (item.Service?.name as any)?.ar || (item.Service?.name as any)?.en || ""}
                                quantity={Number(item.quantity) || 1}
                                baseUnitPrice={pricing?.editedUnitBase ?? pricing?.originalUnitBase ?? null}
                                storeId={Number((item.Service as any)?.storeId) || storeId}
                                serviceId={Number((item as any).serviceId ?? (item.Service as any)?.id) || undefined}
                            />
                        )}
                        <div className="text-end">
                            <div className="text-xs font-normal text-muted-foreground">
                                {showPricing ? t("orderItemCustomerPrice") : t("orderItemRestaurantPayout")}
                            </div>
                            <PriceAmount value={item.isFree ? 0 : showPricing ? customerPrice : restaurantPrice ?? item.price} />
                            {showPricing && !item.isFree && restaurantPrice != null && (
                                <div className="text-xs font-normal text-muted-foreground">
                                    {t("orderItemRestaurantPayout")} <PriceAmount value={restaurantPrice} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="text-sm text-muted-foreground mt-1 flex flex-wrap items-center gap-2">
                    <span><span className="font-medium">{t("Quantity")}:</span> {item.quantity}</span>
                    {item.Size?.name && (
                        <>
                            <span>|</span>
                            <span>
                                <span className="font-medium">{t("Size")}:</span>{" "}
                                {item.Size?.name[locale as "en" | "ar"] || item.Size?.name.en}
                            </span>
                        </>
                    )}
                </div>

                {(() => {
                    const addons = (item.OrderItemAddons || (item as any)?.ArchivedOrderItemAddons || (item as any)?.OrderAddons || []) as any[];
                    if (!addons || addons.length === 0) return null;
                    return (
                        <div className="mt-2 text-sm">
                            <span className="font-medium text-muted-foreground">{t("Addons")}: </span>
                            <div className="flex flex-wrap gap-2 mt-1">
                                {addons.map((addon: any) => {
                                    const addonObj = addon.Addon || addon.addon;
                                    const addonName = addonObj?.name?.[locale as "en" | "ar"] || addonObj?.name?.en || addonObj?.name || "";
                                    return (
                                        <Badge key={addon.id || addon.addonId || Math.random()} variant="secondary" className="text-xs">
                                            {addonName}
                                        </Badge>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}
                {showPricing && pricing && (
                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-2 text-xs sm:grid-cols-3">
                        {[
                            [isAr ? "سعر القطعة في المنيو وقت الطلب" : "Menu unit price at order time", pricing.originalUnitBase, null],
                            ...(pricing.editedUnitBase == null ? [] : [[isAr ? "سعر القطعة الأساسي بعد التعديل" : "Edited base price per unit", pricing.editedUnitBase, null]]),
                            [isAr ? "العمولة" : "Commission", pricing.commissionAmount, rate(pricing.commission.commissionType, pricing.commission.commission)],
                            [isAr ? "الخصم" : "Discount", pricing.discountAmount, rate(pricing.discount.type, pricing.discount.value)],
                            [isAr ? "صافي العمولة" : "Net commission", pricing.netCommission, null],
                        ].map(([label, amount, percent]) => (
                            <div key={String(label)}>
                                <dt className="text-muted-foreground">{label}{percent ? ` (${percent})` : ""}</dt>
                                <dd><PriceAmount value={Number(amount)} /></dd>
                            </div>
                        ))}
                    </dl>
                )}
            </div>
        </div>
        );
    };

    return (
        <div className="flex flex-col gap-4 w-full">
            {/* ── Bundle groups ─────────────────────────────────────────── */}
            {Array.from(bundleMap.values()).map(({ bundle, items: bundleItems }) => (
                <div key={bundle.id} className="rounded-xl border border-orange-200 dark:border-orange-800 overflow-hidden">
                    {/* Bundle header */}
                    <div className="flex items-center gap-2 px-4 py-3 bg-orange-50 dark:bg-orange-950 border-b border-orange-200 dark:border-orange-800">
                        <Package className="h-4 w-4 text-orange-500" />
                        <span className="font-semibold text-orange-700 dark:text-orange-300">
                            {bundle.title?.[locale as "ar" | "en"] || bundle.title?.ar || bundle.title?.en}
                        </span>
                        {bundle.freeDiscountAmount > 0 && (
                            <Badge className="ms-auto text-xs bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                                <Gift className="h-3 w-3 me-1" />
                                {t("Bundle Offer")}
                            </Badge>
                        )}
                    </div>
                    {/* Bundle items */}
                    <div className="flex flex-col gap-3 p-3">
                        {bundleItems.map((item) => renderItem(item, true))}
                    </div>
                </div>
            ))}

            {/* ── Regular items (no bundle) ──────────────────────────────── */}
            {regularItems.map((item) => renderItem(item, false))}
        </div>
    );
}


