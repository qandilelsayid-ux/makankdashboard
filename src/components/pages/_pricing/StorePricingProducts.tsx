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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { Eraser, Loader2, Pencil, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CommissionType,
  commissionText,
  localText,
  money,
  PricingProduct,
  STORE_PRICING_CHANGED
} from "./pricing-utils";

type Filter = "all" | "any" | "discount" | "commission";

interface Props {
  storeId: number;
  /** Full list with edit / clear per product (the store pricing page). */
  manage?: boolean;
}

// Products of one store with the restaurant price, the discount, the
// commission and what the customer finally pays — and, on the pricing page,
// edit / clear for each product, so an offer is never made by editing a price.
export function StorePricingProducts({ storeId, manage = false }: Props) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [filter, setFilter] = useState<Filter>(manage ? "all" : "any");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<PricingProduct | null>(null);
  const [clearing, setClearing] = useState<PricingProduct | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, isFetching, refetch } = useQuery({
    queryKey: ["storePricingProducts", storeId, filter],
    queryFn: () =>
      fetchHelper({
        endPoint: ["stores", storeId, "storePricingProducts"],
        params: { filter },
        isLocalized: false
      }),
    staleTime: 10_000
  });

  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(STORE_PRICING_CHANGED, onChange);
    return () => window.removeEventListener(STORE_PRICING_CHANGED, onChange);
  }, [refetch]);

  const all: PricingProduct[] = (data as any)?.success && Array.isArray((data as any)?.data) ? (data as any).data : [];
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return all;
    return all.filter(p =>
      [localText(p.name, "ar"), localText(p.name, "en"), localText(p.category?.name, "ar")]
        .filter(Boolean)
        .some(v => v.toLowerCase().includes(term))
    );
  }, [all, search]);

  const filters: [Filter, string][] = [
    ...(manage ? ([["all", isAr ? "كل المنتجات" : "All products"]] as [Filter, string][]) : []),
    ["any", isAr ? "عليها عرض أو عمولة خاصة" : "With offer or own commission"],
    ["discount", isAr ? "عليها خصم" : "Discounted"],
    ["commission", isAr ? "عليها عمولة خاصة" : "Own commission"]
  ];

  const changed = () => window.dispatchEvent(new Event(STORE_PRICING_CHANGED));

  const clearProduct = async () => {
    if (!clearing) return;
    setBusy(true);
    const res = await fetchHelper({
      endPoint: ["stores", storeId, "storePricingProducts", clearing.id, "storePricingClear"],
      method: "POST"
    });
    setBusy(false);
    if (res.success) {
      toast.success(isAr ? "المنتج رجع لسعر المنيو" : "Product back to menu price");
      setClearing(null);
      changed();
    } else {
      toast.error(isAr ? "محصلش تغيير" : "Nothing changed", { description: res?.result?.message ?? "" });
    }
  };

  const discountCell = (p: { restaurantPrice: number; restaurantPriceAfterDiscount: number | null; discountPercent: number }) =>
    p.restaurantPriceAfterDiscount != null ? (
      <div className="flex flex-col">
        <Badge variant="secondary" className="w-fit">-{p.discountPercent}%</Badge>
        <span className="text-xs text-muted-foreground">
          {isAr ? "بعد الخصم" : "after"} {money(p.restaurantPriceAfterDiscount, isAr)}
        </span>
      </div>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const commissionCell = (p: PricingProduct, perUnit: number) => {
    const a = p.appliedCommission;
    if (!a || a.source === "none" || perUnit <= 0)
      return <span className="text-muted-foreground">{a?.source === "paused" ? (isAr ? "متوقفة" : "Paused") : "—"}</span>;
    return (
      <div className="flex flex-col">
        <span>
          {commissionText(a.commission, a.commissionType, isAr)}{" "}
          <span className="text-xs text-muted-foreground">= {money(perUnit, isAr)}</span>
        </span>
        <span className={`text-xs ${a.source === "product" ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
          {a.source === "product" ? (isAr ? "عمولة خاصة بالمنتج" : "Own commission") : isAr ? "عمولة المتجر" : "Store commission"}
        </span>
      </div>
    );
  };

  const customerCell = (p: { customerPrice: number; customerPriceBeforeDiscount: number | null }) => (
    <div className="flex flex-col whitespace-nowrap">
      {p.customerPriceBeforeDiscount != null && (
        <span className="text-xs text-muted-foreground line-through">{money(p.customerPriceBeforeDiscount, isAr)}</span>
      )}
      <span className="font-semibold">{money(p.customerPrice, isAr)}</span>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map(([value, label]) => (
          <Button key={value} size="sm" variant={filter === value ? "default" : "outline"} onClick={() => setFilter(value)}>
            {label}
          </Button>
        ))}
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute start-2 top-2 h-4 w-4 text-muted-foreground" />
          <Input
            className="h-8 ps-8"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={isAr ? "دوّر على منتج..." : "Search products..."}
          />
        </div>
        {isFetching ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <span className="text-xs text-muted-foreground">{isAr ? `${rows.length} منتج` : `${rows.length} products`}</span>
        )}
      </div>

      {!isFetching && rows.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          {filter === "all"
            ? isAr
              ? "مفيش منتجات."
              : "No products."
            : isAr
              ? "مفيش منتجات عليها عروض أو عمولة خاصة."
              : "No products with offers or own commission."}
        </p>
      ) : (
        <div className={`${manage ? "" : "max-h-[50vh]"} overflow-auto rounded-md border`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المنتج" : "Product"}</TableHead>
                <TableHead>{isAr ? "السعر الأصلي (المطعم)" : "Menu price"}</TableHead>
                <TableHead>{isAr ? "الخصم" : "Discount"}</TableHead>
                <TableHead>{isAr ? "العمولة" : "Commission"}</TableHead>
                <TableHead>{isAr ? "السعر النهائي للعميل" : "Customer pays"}</TableHead>
                {manage && <TableHead>{isAr ? "إجراءات" : "Actions"}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(p => {
                const hasSomething = p.customCommission != null || p.hasDiscount;
                return (
                  <Fragment key={p.id}>
                    <TableRow>
                      <TableCell>
                        <div className="font-medium">{localText(p.name, locale)}</div>
                        <div className="text-xs text-muted-foreground">{localText(p.category?.name, locale)}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{money(p.restaurantPrice, isAr)}</TableCell>
                      <TableCell>{discountCell(p)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {commissionCell(p, p.commissionPerUnit)}
                        {Number(p.platformDiscountShare) > 0 && (
                          <div className="text-xs text-muted-foreground">
                            {isAr ? `المنصة بتشيل ${p.platformDiscountShare}% من الخصم` : `Platform carries ${p.platformDiscountShare}%`}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>{customerCell(p)}</TableCell>
                      {manage && (
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setEditing(p)}>
                              <Pencil className="h-3.5 w-3.5" />
                              {isAr ? "تعديل" : "Edit"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 gap-1 text-destructive"
                              disabled={!hasSomething}
                              onClick={() => setClearing(p)}
                              title={isAr ? "مسح عمولة وخصم المنتج ده" : "Clear this product's commission and discount"}
                            >
                              <Eraser className="h-3.5 w-3.5" />
                              {isAr ? "مسح" : "Clear"}
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                    {p.sizes
                      .filter(z => manage || z.restaurantPriceAfterDiscount != null || p.customCommission != null)
                      .map(z => (
                        <TableRow key={`${p.id}-${z.id}`} className="bg-muted/30">
                          <TableCell className="ps-8 text-sm text-muted-foreground">↳ {localText(z.name, locale)}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{money(z.restaurantPrice, isAr)}</TableCell>
                          <TableCell className="text-sm">{discountCell(z)}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">
                            {z.commissionPerUnit > 0 ? money(z.commissionPerUnit, isAr) : "—"}
                          </TableCell>
                          <TableCell className="text-sm">{customerCell(z)}</TableCell>
                          {manage && <TableCell />}
                        </TableRow>
                      ))}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <ProductPricingEditor storeId={storeId} product={editing} onClose={() => setEditing(null)} onSaved={changed} />
      )}

      <Dialog open={!!clearing} onOpenChange={next => !busy && !next && setClearing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isAr ? "مسح عمولة وخصم المنتج" : "Clear product commission and discount"}</DialogTitle>
            <DialogDescription>
              {isAr
                ? `"${localText(clearing?.name, locale)}" هيرجع لسعر المنيو: هتتشال عمولته الخاصة والخصم اللي عليه (وعلى أحجامه). لو المتجر عليه عمولة، هتفضل عمولة المتجر على المنتج. سعر المطعم مش هيتغيّر.`
                : "This product goes back to its menu price: its own commission and its discount are removed. The store commission still applies."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setClearing(null)} disabled={busy}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button variant="destructive" onClick={clearProduct} disabled={busy}>
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {isAr ? "امسح" : "Clear"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Commission and discount of ONE product (the restaurant price itself is
// edited on the product page, with its own warning).
function ProductPricingEditor({
  storeId,
  product,
  onClose,
  onSaved
}: {
  storeId: number;
  product: PricingProduct;
  onClose: () => void;
  onSaved: () => void;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const hadOwnCommission = product.customCommission != null;
  const [commissionMode, setCommissionMode] = useState<"store" | "own">(hadOwnCommission ? "own" : "store");
  const [commission, setCommission] = useState(String(product.customCommission ?? ""));
  const [commissionType, setCommissionType] = useState<CommissionType>(product.customCommissionType ?? "PERCENTAGE");
  const [discountMode, setDiscountMode] = useState<"none" | "on">(product.hasDiscount ? "on" : "none");
  const [discountType, setDiscountType] = useState<CommissionType>("PERCENTAGE");
  const [discount, setDiscount] = useState(product.discountPercent > 0 ? String(product.discountPercent) : "");
  const [share, setShare] = useState(product.platformDiscountShare ? String(product.platformDiscountShare) : "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const steps: { label: string; call: () => Promise<any> }[] = [];
    if (commissionMode === "own") {
      const v = Number(commission);
      if (!Number.isFinite(v) || v < 0 || commission.trim() === "" || (commissionType === "PERCENTAGE" && v > 100)) {
        toast.error(isAr ? "اكتب عمولة صحيحة" : "Enter a valid commission");
        return;
      }
      steps.push({
        label: "commission",
        call: () =>
          fetchHelper({
            endPoint: ["stores", storeId, "storeCustomCommission"],
            method: "PATCH",
            body: { commission: v, commissionType, serviceIds: [product.id] }
          })
      });
    } else if (hadOwnCommission) {
      steps.push({
        label: "commission",
        call: () =>
          fetchHelper({
            endPoint: ["stores", storeId, "storeCustomCommissionRemove"],
            method: "PATCH",
            body: { serviceIds: [product.id] }
          })
      });
    }
    if (discountMode === "on") {
      const v = Number(discount);
      const s = Number(share) || 0;
      if (!Number.isFinite(v) || v <= 0 || (discountType === "PERCENTAGE" && v > 100)) {
        toast.error(isAr ? "اكتب خصم صحيح" : "Enter a valid discount");
        return;
      }
      steps.push({
        label: "discount",
        call: () =>
          fetchHelper({
            endPoint: ["stores", storeId, "storeDiscount"],
            method: "PATCH",
            body: {
              discountType,
              value: v,
              serviceIds: [product.id],
              ...(s > 0 ? { platformShare: Math.min(100, s) } : {})
            }
          })
      });
    } else if (product.hasDiscount) {
      steps.push({
        label: "discount",
        call: () =>
          fetchHelper({
            endPoint: ["stores", storeId, "storeDiscountRemove"],
            method: "PATCH",
            body: { serviceIds: [product.id] }
          })
      });
    }
    if (!steps.length) {
      onClose();
      return;
    }
    setSaving(true);
    for (const step of steps) {
      const res = await step.call();
      if (!res?.success) {
        setSaving(false);
        toast.error(isAr ? "التعديل ما اتعملش" : "Not saved", { description: res?.result?.message ?? "" });
        onSaved();
        return;
      }
    }
    setSaving(false);
    toast.success(isAr ? "اتحفظ" : "Saved");
    onSaved();
    onClose();
  };

  return (
    <Dialog open onOpenChange={next => !saving && !next && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{localText(product.name, locale)}</DialogTitle>
          <DialogDescription>
            {isAr
              ? `سعر المطعم ${money(product.restaurantPrice, true)}. عمولة وخصم المنتج ده بس، وباقي المنيو مش هيتأثر.`
              : `Restaurant price ${money(product.restaurantPrice, false)}. This product only.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label className="font-semibold">{isAr ? "العمولة" : "Commission"}</Label>
            <RadioGroup value={commissionMode} onValueChange={v => setCommissionMode(v as any)} className="grid grid-cols-2 gap-2">
              <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm">
                <RadioGroupItem value="store" />
                {isAr ? "زي عمولة المتجر" : "Same as store"}
              </Label>
              <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm">
                <RadioGroupItem value="own" />
                {isAr ? "عمولة خاصة بالمنتج" : "Own commission"}
              </Label>
            </RadioGroup>
            {commissionMode === "own" && (
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={0}
                  value={commission}
                  onChange={e => setCommission(e.target.value)}
                  placeholder={commissionType === "PERCENTAGE" ? "0 - 100" : "0"}
                />
                <RadioGroup value={commissionType} onValueChange={v => setCommissionType(v as CommissionType)} className="flex gap-2">
                  {(["PERCENTAGE", "FIXED"] as CommissionType[]).map(t => (
                    <Label key={t} className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-sm whitespace-nowrap">
                      <RadioGroupItem value={t} />
                      {t === "PERCENTAGE" ? "%" : isAr ? "ج.م" : "EGP"}
                    </Label>
                  ))}
                </RadioGroup>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="font-semibold">{isAr ? "الخصم" : "Discount"}</Label>
            <RadioGroup value={discountMode} onValueChange={v => setDiscountMode(v as any)} className="grid grid-cols-2 gap-2">
              <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm">
                <RadioGroupItem value="none" />
                {isAr ? "من غير خصم" : "No discount"}
              </Label>
              <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm">
                <RadioGroupItem value="on" />
                {isAr ? "عليه خصم" : "Discounted"}
              </Label>
            </RadioGroup>
            {discountMode === "on" && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={e => setDiscount(e.target.value)}
                    placeholder={discountType === "PERCENTAGE" ? "0 - 100" : "0"}
                  />
                  <RadioGroup value={discountType} onValueChange={v => setDiscountType(v as CommissionType)} className="flex gap-2">
                    {(["PERCENTAGE", "FIXED"] as CommissionType[]).map(t => (
                      <Label key={t} className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-sm whitespace-nowrap">
                        <RadioGroupItem value={t} />
                        {t === "PERCENTAGE" ? "%" : isAr ? "ج.م" : "EGP"}
                      </Label>
                    ))}
                  </RadioGroup>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isAr ? "نسبة المنصة من الخصم % (اختياري)" : "Platform share of the discount % (optional)"}
                  </Label>
                  <Input type="number" min={0} max={100} value={share} onChange={e => setShare(e.target.value)} placeholder="0" />
                </div>
              </div>
            )}
          </div>

          <p className="rounded-md bg-muted/50 p-2.5 text-xs text-muted-foreground">
            {isAr ? "سعر المطعم نفسه بيتعدّل من صفحة المنتج: " : "The restaurant price itself is edited on the product page: "}
            <Link href={`/stores/${storeId}/products/${product.id}/edit`} className="font-medium text-primary underline">
              {isAr ? "تعديل سعر المطعم" : "Edit restaurant price"}
            </Link>
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {isAr ? "إلغاء" : "Cancel"}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
            {isAr ? "حفظ" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
