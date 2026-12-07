"use client";

import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale } from "@/lib/i18n";
import { matchesSearch } from "@/utils/arabicSearch";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  commissionText,
  localText,
  money,
  PricingProduct,
  STORE_PRICING_CHANGED
} from "./pricing-utils";

type Filter = "any" | "discount" | "commission";

interface Props {
  storeId: number;
  /** Let the table grow with the page (the store pricing page) instead of scrolling inside a box. */
  fullHeight?: boolean;
}

// Read-only list of a store's products that have an offer or their own
// commission: restaurant price, discount, commission and what the customer
// finally pays. Commission and discounts are changed from "الأسعار والعروض".
export function StorePricingProducts({ storeId, fullHeight = false }: Props) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [filter, setFilter] = useState<Filter>("any");
  const [search, setSearch] = useState("");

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
    if (!search.trim()) return all;
    return all.filter(p => matchesSearch(search, p.name, p.category?.name, String(p.id)));
  }, [all, search]);

  const filters: [Filter, string][] = [
    ["any", isAr ? "عليها عرض أو عمولة خاصة" : "With offer or own commission"],
    ["discount", isAr ? "عليها خصم" : "Discounted"],
    ["commission", isAr ? "عليها عمولة خاصة" : "Own commission"]
  ];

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
          {isAr ? "مفيش منتجات عليها عروض أو عمولة خاصة." : "No products with offers or own commission."}
        </p>
      ) : (
        <div className={`${fullHeight ? "" : "max-h-[50vh]"} overflow-auto rounded-md border`}>
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-background">
              <TableRow>
                <TableHead className="text-start">{isAr ? "المنتج" : "Product"}</TableHead>
                <TableHead className="text-start">{isAr ? "سعر المطعم" : "Restaurant price"}</TableHead>
                <TableHead className="text-start">{isAr ? "الخصم" : "Discount"}</TableHead>
                <TableHead className="text-start">{isAr ? "العمولة" : "Commission"}</TableHead>
                <TableHead className="text-start">{isAr ? "السعر النهائي للعميل" : "Customer pays"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(p => {
                return (
                  <Fragment key={p.id}>
                    <TableRow>
                      <TableCell>
                        <div className="font-medium">
                          {localText(p.name, locale)} <bdi className="text-xs text-muted-foreground">#{p.id}</bdi>
                        </div>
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
                    </TableRow>
                    {p.sizes
                      .filter(z => z.restaurantPriceAfterDiscount != null || p.customCommission != null)
                      .map(z => (
                        <TableRow key={`${p.id}-${z.id}`} className="bg-muted/30">
                          <TableCell className="ps-8 text-sm text-muted-foreground">
                            ↳ {localText(z.name, locale)} <bdi>#{z.id}</bdi>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{money(z.restaurantPrice, isAr)}</TableCell>
                          <TableCell className="text-sm">{discountCell(z)}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">
                            {z.commissionPerUnit > 0 ? money(z.commissionPerUnit, isAr) : "—"}
                          </TableCell>
                          <TableCell className="text-sm">{customerCell(z)}</TableCell>
                        </TableRow>
                      ))}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

    </div>
  );
}
