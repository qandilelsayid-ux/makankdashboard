"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { useLocale } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CUSTOM_COMMISSION_CHANGED } from "../_stores/details/StoreCustomCommissionBadge";
import { commissionText, STORE_PRICING_CHANGED, StorePricingSummary } from "./pricing-utils";

// "Back to menu prices" for one store: removes the store commission, every
// product commission and every discount at once, after saying exactly what
// will be removed. Restaurant prices themselves are never touched.
export function ResetMenuPricesButton({
  storeId,
  size = "default",
  disabled = false
}: {
  storeId: number;
  size?: "default" | "sm";
  disabled?: boolean;
}) {
  const isAr = useLocale() === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const { data, isFetching } = useQuery({
    queryKey: ["storePricing", storeId],
    queryFn: () => fetchHelper({ endPoint: ["stores", storeId, "storePricing"], isLocalized: false }),
    staleTime: 10_000,
    enabled: open
  });
  const summary: StorePricingSummary | null = (data as any)?.success ? (data as any).data : null;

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
      setOpen(false);
      window.dispatchEvent(new Event(CUSTOM_COMMISSION_CHANGED));
      window.dispatchEvent(new Event(STORE_PRICING_CHANGED));
      router.refresh();
    } else {
      toast.error(isAr ? "محصلش تغيير" : "Nothing changed", { description: res?.result?.message ?? "" });
    }
  };

  const nothing = summary?.atMenuPrices;
  const discounted = (summary?.discounts.products ?? 0) + (summary?.discounts.sizes ?? 0);

  return (
    <>
      <Button variant="destructive" size={size} className="gap-1.5" onClick={() => setOpen(true)} disabled={disabled}>
        <RotateCcw className="h-4 w-4" />
        {isAr ? "إرجاع أسعار المنيو" : "Back to menu prices"}
      </Button>

      <Dialog open={open} onOpenChange={next => !resetting && setOpen(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isAr ? "إرجاع أسعار المنيو" : "Back to menu prices"}</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-sm">
                {isFetching && !summary ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : nothing ? (
                  <p>{isAr ? "مفيش عمولة أو خصم مسجلين حاليًا. لو السعر المخزن مختلف عن المنيو، استخدم استرجاع الأسعار من مرجع." : "No commission or discounts are currently set. To correct stored prices, use the verified menu price restore."}</p>
                ) : (
                  <>
                    <p>{isAr ? "هيتم:" : "This will:"}</p>
                    <ul className="list-disc space-y-1 ps-5">
                      {!summary?.isMartOrKiosk && (summary?.commission ?? 0) > 0 && (
                        <li>
                          {isAr ? "إلغاء عمولة المطعم" : "Remove the store commission"} (
                          {commissionText(summary!.commission, summary!.commissionType, isAr)})
                        </li>
                      )}
                      {!summary?.isMartOrKiosk && (summary?.productCommissionCount ?? 0) > 0 && (
                        <li>
                          {isAr
                            ? `إلغاء العمولة الخاصة من ${summary!.productCommissionCount} منتج`
                            : `Remove own commission from ${summary!.productCommissionCount} products`}
                        </li>
                      )}
                      {discounted > 0 && (
                        <li>
                          {isAr
                            ? `إزالة الخصم من ${summary!.discounts.products} منتج و${summary!.discounts.sizes} حجم`
                            : `Remove the discount from ${summary!.discounts.products} products and ${summary!.discounts.sizes} sizes`}
                        </li>
                      )}
                    </ul>
                    <p className="font-medium text-foreground">
                      {isAr
                        ? "بعد المسح، التطبيق هيعرض أسعار المنيو المخزنة. لو الأسعار المخزنة غلط، استخدم استرجاع الأسعار من مرجع."
                        : "After clearing the adjustments, the app uses the stored menu prices. Use the verified restore to correct stored prices."}
                    </p>
                  </>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={resetting}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button variant="destructive" onClick={reset} disabled={resetting || !summary || !!nothing}>
              {resetting && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {isAr ? "أيوه، رجّع أسعار المنيو" : "Yes, back to menu prices"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
