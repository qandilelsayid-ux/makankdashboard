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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface OrderItemActionsProps {
  orderId: number;
  itemId: number;
  productName: string;
  quantity: number;
  /** The restaurant's current price for the whole line (no commission). */
  restaurantLine?: number | null;
}

// Admin: change the restaurant's price of a product on a live order (the
// commission is added automatically) or remove it. The customer is notified,
// and a customer who paid from the app wallet gets the difference back there.
export default function OrderItemActions({ orderId, itemId, productName, quantity, restaurantLine }: OrderItemActionsProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const router = useRouter();
  const [mode, setMode] = useState<"price" | "remove" | null>(null);
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);

  const currentUnit =
    restaurantLine !== null && restaurantLine !== undefined && quantity > 0
      ? Math.round((Number(restaurantLine) / quantity) * 100) / 100
      : null;

  const open = (next: "price" | "remove") => {
    setPrice(next === "price" && currentUnit !== null ? String(currentUnit) : "");
    setMode(next);
  };

  const done = (res: any) => {
    if (res?.success) {
      const refund = Number(res?.data?.walletRefund ?? 0);
      toast.success(
        mode === "remove" ? (isAr ? "اتشال الصنف من الأوردر" : "Product removed") : isAr ? "السعر اتعدّل" : "Price updated",
        {
          description:
            refund > 0
              ? isAr
                ? `رجع ${refund} ج.م لمحفظة العميل، ووصله إشعار.`
                : `${refund} EGP back to the customer's wallet; the customer was notified.`
              : isAr
                ? "العميل وصله إشعار بالتعديل."
                : "The customer was notified."
        }
      );
      setMode(null);
      router.refresh();
    } else {
      toast.error(isAr ? "التعديل ما اتعملش" : "Not changed", {
        description: res?.result?.message ?? res?.message ?? ""
      });
    }
  };

  const savePrice = async () => {
    const value = Number(price);
    if (!Number.isFinite(value) || value < 0 || price.trim() === "") {
      toast.error(isAr ? "اكتب سعر صحيح" : "Enter a valid price");
      return;
    }
    setBusy(true);
    done(
      await fetchHelper({
        endPoint: ["orders", orderId, "orderItems", itemId],
        method: "PATCH",
        body: { unitPrice: value }
      })
    );
    setBusy(false);
  };

  const remove = async () => {
    setBusy(true);
    done(await fetchHelper({ endPoint: ["orders", orderId, "orderItems", itemId], method: "DELETE" }));
    setBusy(false);
  };

  return (
    <>
      <div className="flex items-center gap-1 print:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => open("price")}
          aria-label={isAr ? "تعديل السعر" : "Edit price"}
          title={isAr ? "تعديل السعر" : "Edit price"}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-destructive"
          onClick={() => open("remove")}
          aria-label={isAr ? "مسح الصنف" : "Remove product"}
          title={isAr ? "مسح الصنف" : "Remove product"}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Dialog open={mode !== null} onOpenChange={next => !next && setMode(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {mode === "remove" ? (isAr ? "مسح صنف من الأوردر" : "Remove product") : isAr ? "تعديل سعر الصنف" : "Edit product price"}
            </DialogTitle>
            <DialogDescription>
              {mode === "remove"
                ? isAr
                  ? `هيتشال "${productName}" من الأوردر والحساب هيتعمل من جديد. العميل هيوصله إشعار، ولو دافع من المحفظة الفرق هيرجع لمحفظته.`
                  : `"${productName}" will be removed and the order re-priced. The customer is notified; wallet payments get the difference back.`
                : isAr
                  ? `اكتب سعر المطعم الجديد للقطعة من "${productName}" (من غير العمولة). العمولة هتتضاف أوتوماتيك، والعميل هيوصله إشعار.`
                  : `Enter the restaurant's new price per unit of "${productName}" (without commission). The commission is added automatically and the customer is notified.`}
            </DialogDescription>
          </DialogHeader>

          {mode === "price" && (
            <div className="space-y-2">
              <Label htmlFor={`order-item-price-${itemId}`}>
                {isAr ? "سعر المطعم للقطعة" : "Restaurant price per unit"}
                {currentUnit !== null && (
                  <span className="ms-2 text-xs text-muted-foreground">
                    ({isAr ? "دلوقتي" : "now"}: {currentUnit})
                  </span>
                )}
              </Label>
              <Input
                id={`order-item-price-${itemId}`}
                type="number"
                min={0}
                value={price}
                onChange={e => setPrice(e.target.value)}
                autoFocus
              />
              {quantity > 1 && (
                <p className="text-xs text-muted-foreground">
                  {isAr ? `الكمية ${quantity}، والسعر للقطعة الواحدة.` : `Quantity ${quantity}; the price is per unit.`}
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setMode(null)} disabled={busy}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              variant={mode === "remove" ? "destructive" : "default"}
              onClick={mode === "remove" ? remove : savePrice}
              disabled={busy}
            >
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {mode === "remove" ? (isAr ? "امسح الصنف" : "Remove") : isAr ? "احفظ السعر" : "Save price"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
