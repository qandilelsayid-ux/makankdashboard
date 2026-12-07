"use client";

import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocale } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RotateCcw, Tags } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CommissionPauseToggle, COMMISSION_PAUSE_CHANGED } from "../_stores/details/CommissionPauseToggle";
import { CUSTOM_COMMISSION_CHANGED } from "../_stores/details/StoreCustomCommissionBadge";
import { StoreCommotionButton } from "../_stores/details/StoreCommotionButton";
import { StoreDiscountButton } from "../_stores/details/StoreDiscountButton";
import { StorePricingProducts } from "./StorePricingProducts";
import { commissionText, localText, money, STORE_PRICING_CHANGED, StorePricingSummary } from "./pricing-utils";

interface StorePricingDialogProps {
  storeId: number;
  isMartOrKiosk?: boolean;
  initialCommission?: number;
  initialCommissionType?: "PERCENTAGE" | "FIXED";
}

/** One line: what sits between the menu and the app price on this store. */
export function pricingStatusParts(s: StorePricingSummary | null, isAr: boolean): string[] {
  if (!s) return [];
  if (s.atMenuPrices) return [isAr ? "بأسعار المنيو (مفيش عمولة ولا خصم)" : "Menu prices (no commission or discount)"];
  const parts: string[] = [];
  if (!s.isMartOrKiosk && s.commission > 0)
    parts.push(`${isAr ? "عمولة" : "Commission"} ${commissionText(s.commission, s.commissionType, isAr)}`);
  if (!s.isMartOrKiosk && s.productCommissionCount > 0)
    parts.push(
      isAr
        ? `${s.productCommissionCount} منتج بعمولة خاصة (${s.productCommissions.map(g => commissionText(g.commission, g.commissionType, true)).join("، ")})`
        : `${s.productCommissionCount} products with own commission`
    );
  const discounted = s.discounts.products + s.discounts.sizes;
  if (discounted > 0)
    parts.push(
      isAr
        ? `خصم ${s.discounts.byPercent.map(b => `${b.percent}%`).join(" / ")} على ${discounted} منتج/حجم`
        : `${s.discounts.byPercent.map(b => `${b.percent}%`).join(" / ")} off on ${discounted} items`
    );
  if (s.paused || s.allPaused) parts.push(isAr ? "العمولة متوقفة" : "Commission paused");
  return parts;
}

// "Prices & offers": the store commission, product commissions, discounts and
// the commission pause in one dialog, with a summary of what is on the store
// now and one button that puts every price back to the restaurant's menu.
export function StorePricingDialog({
  storeId,
  isMartOrKiosk = false,
  initialCommission = 0,
  initialCommissionType = "PERCENTAGE"
}: StorePricingDialogProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(isMartOrKiosk ? "discount" : "commission");
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const { data, refetch, isFetching } = useQuery({
    queryKey: ["storePricing", storeId],
    queryFn: () => fetchHelper({ endPoint: ["stores", storeId, "storePricing"], isLocalized: false }),
    staleTime: 10_000
  });
  const summary: StorePricingSummary | null = (data as any)?.success ? ((data as any).data as StorePricingSummary) : null;

  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(STORE_PRICING_CHANGED, onChange);
    window.addEventListener(CUSTOM_COMMISSION_CHANGED, onChange);
    window.addEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    return () => {
      window.removeEventListener(STORE_PRICING_CHANGED, onChange);
      window.removeEventListener(CUSTOM_COMMISSION_CHANGED, onChange);
      window.removeEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    };
  }, [refetch]);

  const changed = useCallback(() => {
    window.dispatchEvent(new Event(STORE_PRICING_CHANGED));
  }, []);

  const reset = async () => {
    setResetting(true);
    const res = await fetchHelper({ endPoint: ["stores", storeId, "storePricingReset"], method: "POST" });
    setResetting(false);
    if (res.success) {
      const d: any = res.data ?? {};
      toast.success(isAr ? "رجعت أسعار المنيو" : "Back to menu prices", {
        description: isAr
          ? `اتشالت العمولة وعمولة ${d.productCommissionsCleared ?? 0} منتج، وخصم ${d.productDiscountsCleared ?? 0} منتج و${d.sizeDiscountsCleared ?? 0} حجم. أسعار المطعم زي ما هي.`
          : "Commission and every discount removed. Restaurant prices unchanged."
      });
      setConfirmReset(false);
      window.dispatchEvent(new Event(CUSTOM_COMMISSION_CHANGED));
      changed();
      router.refresh();
    } else {
      toast.error(isAr ? "محصلش تغيير" : "Nothing changed", { description: res?.result?.message ?? "" });
    }
  };

  const parts = pricingStatusParts(summary, isAr);
  const commission = summary?.commission ?? initialCommission;
  const commissionType = summary?.commissionType ?? initialCommissionType;

  return (
    <>
      <Button variant="default" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <Tags className="h-4 w-4" />
        {isAr ? "الأسعار والعروض" : "Prices & offers"}
      </Button>

      <Dialog open={open} onOpenChange={next => !resetting && setOpen(next)}>
        <DialogContent className="sm:max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isAr ? "الأسعار والعروض" : "Prices & offers"}</DialogTitle>
            <DialogDescription>
              {isAr
                ? "العمولة والخصم من هنا بس. متغيّرش سعر المنتج بإيدك عشان تعمل عرض: سعر المنتج هو سعر المطعم الحقيقي، والعمولة والخصم بيتحسبوا فوقه، ولما تشيلهم السعر بيرجع زي المنيو."
                : "Set commission and discounts here only. Never edit a product price to make an offer: the product price is the restaurant's real price."}
            </DialogDescription>
          </DialogHeader>

          {/* Summary: what is on the store right now */}
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <div className="flex flex-wrap items-center gap-2">
              {isFetching && !summary ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                parts.map(p => (
                  <Badge key={p} variant={summary?.atMenuPrices ? "secondary" : "outline"} className="text-sm font-medium">
                    {p}
                  </Badge>
                ))
              )}
              {!isMartOrKiosk && (
                <div className="ms-auto">
                  <CommissionPauseToggle storeId={storeId} />
                </div>
              )}
            </div>

            {summary && summary.discounts.categories.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {isAr ? "الخصم على فئات: " : "Discounted categories: "}
                {summary.discounts.categories
                  .map(c => `${localText(c.name, locale) || (isAr ? "من غير فئة" : "No category")} (${c.products})`)
                  .join("، ")}
              </p>
            )}

            {summary && summary.examples.length > 0 && (
              <div className="grid gap-1 text-sm">
                <p className="text-xs font-medium text-muted-foreground">
                  {isAr ? "مثال: سعر المطعم ← سعر العميل في الأبلكيشن" : "Example: restaurant price → customer price"}
                </p>
                {summary.examples.map(e => (
                  <div key={e.id} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium">{localText(e.name, locale)}:</span>
                    <span>
                      {money(e.restaurantPriceAfterDiscount ?? e.restaurantPrice, isAr)}
                      {e.restaurantPriceAfterDiscount != null && (
                        <span className="text-muted-foreground"> ({isAr ? "بعد الخصم من" : "after discount from"} {money(e.restaurantPrice, isAr)})</span>
                      )}
                    </span>
                    <span>←</span>
                    <span className="font-semibold">{money(e.customerPrice, isAr)}</span>
                    {e.customerPriceBeforeDiscount != null && (
                      <span className="text-muted-foreground line-through">{money(e.customerPriceBeforeDiscount, isAr)}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full justify-start">
              {!isMartOrKiosk && <TabsTrigger value="commission">{isAr ? "العمولة" : "Commission"}</TabsTrigger>}
              <TabsTrigger value="discount">{isAr ? "الخصم" : "Discount"}</TabsTrigger>
              <TabsTrigger value="products">{isAr ? "المنتجات اللي عليها عروض" : "Products with offers"}</TabsTrigger>
            </TabsList>
            {!isMartOrKiosk && (
              <TabsContent value="commission" className="pt-2">
                <StoreCommotionButton
                  embedded
                  storeId={storeId}
                  initialValue={commission}
                  initialType={commissionType}
                  onChanged={changed}
                />
              </TabsContent>
            )}
            <TabsContent value="discount" className="pt-2">
              <StoreDiscountButton embedded storeId={storeId} onChanged={changed} />
            </TabsContent>
            <TabsContent value="products" className="pt-2">
              <StorePricingProducts storeId={storeId} />
            </TabsContent>
          </Tabs>

          <DialogFooter className="flex-col items-stretch gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {isAr
                ? "عايز ترجّع المتجر لأسعار المنيو بالظبط؟ ده بيشيل العمولة وكل الخصومات مرة واحدة."
                : "Put the store back to its exact menu prices: removes the commission and every discount at once."}
            </p>
            <Button
              variant="destructive"
              className="gap-1.5"
              onClick={() => setConfirmReset(true)}
              disabled={resetting || !!summary?.atMenuPrices}
            >
              <RotateCcw className="h-4 w-4" />
              {isAr ? "إرجاع أسعار المنيو" : "Back to menu prices"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmReset} onOpenChange={next => !resetting && setConfirmReset(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isAr ? "إرجاع أسعار المنيو" : "Back to menu prices"}</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>{isAr ? "هيتم:" : "This will:"}</p>
                <ul className="list-disc space-y-1 ps-5">
                  {!isMartOrKiosk && (summary?.commission ?? 0) > 0 && (
                    <li>
                      {isAr ? "إلغاء عمولة المطعم" : "Remove the store commission"} (
                      {commissionText(summary!.commission, summary!.commissionType, isAr)})
                    </li>
                  )}
                  {!isMartOrKiosk && (summary?.productCommissionCount ?? 0) > 0 && (
                    <li>
                      {isAr
                        ? `إلغاء العمولة الخاصة من ${summary!.productCommissionCount} منتج`
                        : `Remove own commission from ${summary!.productCommissionCount} products`}
                    </li>
                  )}
                  {(summary?.discounts.products ?? 0) + (summary?.discounts.sizes ?? 0) > 0 && (
                    <li>
                      {isAr
                        ? `إزالة الخصم من ${summary!.discounts.products} منتج و${summary!.discounts.sizes} حجم`
                        : `Remove the discount from ${summary!.discounts.products} products and ${summary!.discounts.sizes} sizes`}
                    </li>
                  )}
                </ul>
                <p className="font-medium text-foreground">
                  {isAr
                    ? "الأسعار في الأبلكيشن هترجع زي منيو المطعم بالظبط. أسعار المطعم نفسها مش هتتغيّر. ومش هتقدر ترجع الخطوة دي غير لو حطيت العمولة والخصم تاني بإيدك."
                    : "App prices go back to the exact menu prices. Restaurant prices are not changed. This can't be undone automatically."}
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmReset(false)} disabled={resetting}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button variant="destructive" onClick={reset} disabled={resetting}>
              {resetting && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {isAr ? "أيوه، رجّع أسعار المنيو" : "Yes, back to menu prices"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Small status chip next to the store name, from the same summary. */
export function StorePricingChip({ storeId }: { storeId: number }) {
  const isAr = useLocale() === "ar";
  const { data, refetch } = useQuery({
    queryKey: ["storePricing", storeId],
    queryFn: () => fetchHelper({ endPoint: ["stores", storeId, "storePricing"], isLocalized: false }),
    staleTime: 10_000
  });
  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(STORE_PRICING_CHANGED, onChange);
    window.addEventListener(CUSTOM_COMMISSION_CHANGED, onChange);
    window.addEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    return () => {
      window.removeEventListener(STORE_PRICING_CHANGED, onChange);
      window.removeEventListener(CUSTOM_COMMISSION_CHANGED, onChange);
      window.removeEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    };
  }, [refetch]);
  const summary: StorePricingSummary | null = (data as any)?.success ? (data as any).data : null;
  const parts = pricingStatusParts(summary, isAr);
  if (!parts.length) return null;
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium ${
        summary?.atMenuPrices
          ? "bg-muted/50 text-muted-foreground"
          : "border-amber-400/50 bg-amber-500/10 text-amber-800 dark:text-amber-300"
      }`}
    >
      {parts.join(" · ")}
    </div>
  );
}
