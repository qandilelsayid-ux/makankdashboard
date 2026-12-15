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
import { ArrowLeftRight, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { matchesSearch } from "@/utils/arabicSearch";
import { toast } from "sonner";

interface OrderItemActionsProps {
  orderId: number;
  itemId: number;
  productName: string;
  quantity: number;
  baseUnitPrice?: number | null;
  storeId?: number;
  serviceId?: number;
}

type PickProduct = {
  id: number;
  name: any;
  price: number;
  priceAfterDiscount?: number | null;
  available?: boolean;
  Sizes?: { id: number; name: any; price: number; priceAfterDiscount?: number | null }[];
};
const nameOf = (v: any, isAr: boolean) => (typeof v === "string" ? v : (isAr ? v?.ar || v?.en : v?.en || v?.ar) || "");

// Admin: change the restaurant's price of a product on a live order (the
// commission is added automatically) or remove it. The customer is notified,
// and a customer who paid from the app wallet gets the difference back there.
export default function OrderItemActions({ orderId, itemId, productName, quantity, baseUnitPrice, storeId, serviceId }: OrderItemActionsProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const router = useRouter();
  const [mode, setMode] = useState<"price" | "remove" | "replace" | null>(null);
  // Swap the product for another one of the same restaurant (16 Dec).
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState<PickProduct | null>(null);
  const [sizeId, setSizeId] = useState<number | null>(null);
  const productsQuery = useQuery({
    queryKey: ["services", "replacePicker", storeId],
    enabled: mode === "replace" && !!storeId,
    queryFn: () => fetchHelper({ endPoint: ["services"], params: { storeId, limit: 500, available: true, status: "ACTIVE" }, isLocalized: false }),
    staleTime: 30_000
  });
  const products: PickProduct[] = useMemo(() => {
    const raw = (productsQuery.data as any)?.data;
    const list: PickProduct[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
    return list.filter(p => p.id !== serviceId || (p.Sizes?.length ?? 0) > 1);
  }, [productsQuery.data, serviceId]);
  const shown = useMemo(
    () => (search.trim() ? products.filter(p => matchesSearch(search, p.name, String(p.id))) : products).slice(0, 60),
    [products, search]
  );
  const [price, setPrice] = useState("");
  // The edit can change the price per unit, the quantity, or both (11 Dec).
  const [qty, setQty] = useState(String(quantity));
  const [busy, setBusy] = useState(false);

  const currentUnit = baseUnitPrice ?? null;

  const open = (next: "price" | "remove" | "replace") => {
    setPrice(next === "price" && currentUnit !== null ? String(currentUnit) : "");
    setQty(String(quantity));
    setSearch("");
    setPick(null);
    setSizeId(null);
    setMode(next);
  };

  const done = (res: any) => {
    if (res?.success) {
      const refund = Number(res?.data?.walletRefund ?? 0);
      toast.success(
        mode === "remove"
          ? (isAr ? "اتشال الصنف من الأوردر" : "Product removed")
          : mode === "replace"
            ? (isAr ? "الصنف اتبدّل" : "Product replaced")
            : isAr ? "الصنف اتعدّل" : "Product updated",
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
    const newQty = Number(qty);
    if (!Number.isInteger(newQty) || newQty < 1) {
      toast.error(isAr ? "الكمية لازم تكون رقم صحيح من 1 وطالع" : "Quantity must be a whole number from 1");
      return;
    }
    const priceChanged = currentUnit === null || Math.abs(value - Number(currentUnit)) > 0.001;
    const qtyChanged = newQty !== quantity;
    if (!priceChanged && !qtyChanged) {
      setMode(null);
      return;
    }
    setBusy(true);
    done(
      await fetchHelper({
        endPoint: ["orders", orderId, "orderItems", itemId],
        method: "PATCH",
        body: { ...(priceChanged ? { unitPrice: value } : {}), ...(qtyChanged ? { quantity: newQty } : {}) }
      })
    );
    setBusy(false);
  };

  const replace = async () => {
    if (!pick) {
      toast.error(isAr ? "اختار الصنف البديل" : "Pick the replacement product");
      return;
    }
    const sizes = pick.Sizes ?? [];
    if (sizes.length > 1 && !sizeId) {
      toast.error(isAr ? "اختار الحجم" : "Pick the size");
      return;
    }
    const newQty = Number(qty);
    if (!Number.isInteger(newQty) || newQty < 1) {
      toast.error(isAr ? "الكمية لازم تكون رقم صحيح من 1 وطالع" : "Quantity must be a whole number from 1");
      return;
    }
    setBusy(true);
    done(
      await fetchHelper({
        endPoint: ["orders", orderId, "orderItems", itemId],
        method: "PATCH",
        body: {
          replaceServiceId: pick.id,
          ...(sizeId ? { replaceSizeId: sizeId } : sizes.length === 1 ? { replaceSizeId: sizes[0].id } : {}),
          ...(newQty !== quantity ? { quantity: newQty } : {})
        }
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
          aria-label={isAr ? "تعديل السعر أو الكمية" : "Edit price or quantity"}
          title={isAr ? "تعديل السعر أو الكمية" : "Edit price or quantity"}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        {storeId ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => open("replace")}
            aria-label={isAr ? "بدّل الصنف" : "Replace product"}
            title={isAr ? "بدّل الصنف بصنف تاني" : "Replace with another product"}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </Button>
        ) : null}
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
              {mode === "remove"
                ? (isAr ? "مسح صنف من الأوردر" : "Remove product")
                : mode === "replace"
                  ? (isAr ? "تبديل الصنف" : "Replace product")
                  : isAr ? "تعديل سعر أو كمية الصنف" : "Edit product price or quantity"}
            </DialogTitle>
            <DialogDescription>
              {mode === "replace"
                ? isAr
                  ? `اختار صنف من نفس المطعم بدل "${productName}" (مثلاً الفراخ خلصت فتبدّلها بلحمة). الصنف الجديد بيتحسب بسعره وعمولته وخصمه الحاليين، والإضافات القديمة بتتشال، والإجمالي بيتحسب من جديد والعميل بيوصله إشعار.`
                  : `Pick a product of the same restaurant instead of "${productName}". It is priced at its current price, commission and offer; old add-ons are dropped and the customer is notified.`
                : mode === "remove"
                ? isAr
                  ? `هيتشال "${productName}" من الأوردر والحساب هيتعمل من جديد. العميل هيوصله إشعار، ولو دافع من المحفظة الفرق هيرجع لمحفظته.`
                  : `"${productName}" will be removed and the order re-priced. The customer is notified; wallet payments get the difference back.`
                : isAr
                  ? `غيّر السعر الأساسي للقطعة من "${productName}" (قبل الإضافات) أو الكمية أو الاتنين. العمولة والخصم والإجمالي هيتحسبوا من جديد، والعميل هيوصله إشعار.`
                  : `Enter the new base price per unit of "${productName}" before add-ons. The order's commission and discount will be recalculated from that price.`}
            </DialogDescription>
          </DialogHeader>

          {mode === "price" && (
            <div className="space-y-2">
              <Label htmlFor={`order-item-price-${itemId}`}>
                {isAr ? "السعر الأساسي للقطعة" : "Base price per unit"}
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
                step="0.01"
                value={price}
                onChange={e => setPrice(e.target.value)}
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                {isAr ? "السعر للقطعة الواحدة." : "The price is per unit."}
              </p>
              <Label htmlFor={`order-item-qty-${itemId}`} className="pt-2 block">
                {isAr ? "الكمية" : "Quantity"}
                <span className="ms-2 text-xs text-muted-foreground">({isAr ? "دلوقتي" : "now"}: {quantity})</span>
              </Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" className="h-9 w-9"
                  onClick={() => setQty(q => String(Math.max(1, (Number(q) || 1) - 1)))}>−</Button>
                <Input
                  id={`order-item-qty-${itemId}`}
                  type="number"
                  min={1}
                  step="1"
                  className="w-24 text-center"
                  value={qty}
                  onChange={e => setQty(e.target.value)}
                />
                <Button type="button" variant="outline" size="icon" className="h-9 w-9"
                  onClick={() => setQty(q => String((Number(q) || 0) + 1))}>+</Button>
              </div>
            </div>
          )}

          {mode === "replace" && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="ps-8" placeholder={isAr ? "دوّر على الصنف البديل" : "Search the replacement"} value={search} onChange={e => setSearch(e.target.value)} autoFocus />
              </div>
              <div className="max-h-60 overflow-y-auto rounded-md border">
                {productsQuery.isLoading && <div className="p-3 text-center"><Loader2 className="mx-auto h-4 w-4 animate-spin" /></div>}
                {!productsQuery.isLoading && !shown.length && (
                  <div className="p-3 text-center text-sm text-muted-foreground">{isAr ? "مفيش أصناف متاحة" : "No available products"}</div>
                )}
                {shown.map(p => {
                  const sale = p.priceAfterDiscount && p.priceAfterDiscount < p.price ? p.priceAfterDiscount : null;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => { setPick(p); setSizeId(null); }}
                      className={`flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-start text-sm last:border-b-0 hover:bg-muted ${pick?.id === p.id ? "bg-primary/10 font-semibold" : ""}`}
                    >
                      <span>{nameOf(p.name, isAr)} <span className="text-xs text-muted-foreground">#{p.id}</span></span>
                      <span className="whitespace-nowrap text-xs">
                        {sale ? <><s className="text-muted-foreground">{p.price}</s> {sale}</> : p.price} {isAr ? "ج.م" : "EGP"}
                      </span>
                    </button>
                  );
                })}
              </div>
              {pick && (pick.Sizes?.length ?? 0) > 1 && (
                <div className="flex flex-wrap gap-2">
                  {pick.Sizes!.map(s => (
                    <Button key={s.id} type="button" size="sm" variant={sizeId === s.id ? "default" : "outline"} onClick={() => setSizeId(s.id)}>
                      {nameOf(s.name, isAr)} · {s.priceAfterDiscount && s.priceAfterDiscount < s.price ? s.priceAfterDiscount : s.price}
                    </Button>
                  ))}
                </div>
              )}
              <Label htmlFor={`order-item-rqty-${itemId}`} className="block pt-1">{isAr ? "الكمية" : "Quantity"}</Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" className="h-9 w-9"
                  onClick={() => setQty(q => String(Math.max(1, (Number(q) || 1) - 1)))}>−</Button>
                <Input id={`order-item-rqty-${itemId}`} type="number" min={1} step="1" className="w-24 text-center" value={qty} onChange={e => setQty(e.target.value)} />
                <Button type="button" variant="outline" size="icon" className="h-9 w-9"
                  onClick={() => setQty(q => String((Number(q) || 0) + 1))}>+</Button>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setMode(null)} disabled={busy}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              variant={mode === "remove" ? "destructive" : "default"}
              onClick={mode === "remove" ? remove : mode === "replace" ? replace : savePrice}
              disabled={busy}
            >
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {mode === "remove" ? (isAr ? "امسح الصنف" : "Remove") : mode === "replace" ? (isAr ? "بدّل الصنف" : "Replace") : isAr ? "احفظ التعديل" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
