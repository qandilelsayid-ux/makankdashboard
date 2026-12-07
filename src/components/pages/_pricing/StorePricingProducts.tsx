"use client";

import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { commissionText, localText, money, PricingProduct, STORE_PRICING_CHANGED } from "./pricing-utils";

type Filter = "any" | "discount" | "commission";

// Products of one store that carry an offer and/or their own commission, with
// the restaurant's price and the customer's price side by side — so nobody has
// to guess (or edit a price by hand) to know what the customer pays.
export function StorePricingProducts({ storeId }: { storeId: number }) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [filter, setFilter] = useState<Filter>("any");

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

  const rows: PricingProduct[] = (data as any)?.success && Array.isArray((data as any)?.data) ? (data as any).data : [];

  const filters: [Filter, string][] = [
    ["any", isAr ? "الكل" : "All"],
    ["discount", isAr ? "عليها خصم" : "Discounted"],
    ["commission", isAr ? "عليها عمولة خاصة" : "Own commission"]
  ];

  const priceCell = (p: PricingProduct | PricingProduct["sizes"][number]) => (
    <>
      <TableCell className="whitespace-nowrap">
        {p.restaurantPriceAfterDiscount != null ? (
          <>
            <span className="text-muted-foreground line-through me-1">{money(p.restaurantPrice, isAr)}</span>
            <span className="font-medium">{money(p.restaurantPriceAfterDiscount, isAr)}</span>
          </>
        ) : (
          money(p.restaurantPrice, isAr)
        )}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {p.customerPriceBeforeDiscount != null && (
          <span className="text-muted-foreground line-through me-1">{money(p.customerPriceBeforeDiscount, isAr)}</span>
        )}
        <span className="font-semibold">{money(p.customerPrice, isAr)}</span>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {p.discountPercent > 0 ? <Badge variant="secondary">-{p.discountPercent}%</Badge> : "—"}
      </TableCell>
    </>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={filter === value ? "default" : "outline"}
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {!isFetching && (
          <span className="text-xs text-muted-foreground">
            {isAr ? `${rows.length} منتج` : `${rows.length} products`}
          </span>
        )}
      </div>

      {!isFetching && rows.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          {isAr ? "مفيش منتجات عليها عروض أو عمولة خاصة." : "No products with offers or own commission."}
        </p>
      ) : (
        <div className="max-h-[50vh] overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المنتج" : "Product"}</TableHead>
                <TableHead>{isAr ? "سعر المطعم" : "Restaurant price"}</TableHead>
                <TableHead>{isAr ? "سعر العميل في الأبلكيشن" : "Customer price"}</TableHead>
                <TableHead>{isAr ? "الخصم" : "Discount"}</TableHead>
                <TableHead>{isAr ? "العمولة" : "Commission"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(p => (
                <FragmentRows key={p.id}>
                  <TableRow>
                    <TableCell>
                      <div className="font-medium">{localText(p.name, locale)}</div>
                      <div className="text-xs text-muted-foreground">{localText(p.category?.name, locale)}</div>
                    </TableCell>
                    {priceCell(p)}
                    <TableCell className="whitespace-nowrap">
                      {p.customCommission != null ? (
                        <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">
                          {commissionText(p.customCommission, p.customCommissionType, isAr)} {isAr ? "خاصة" : "own"}
                        </Badge>
                      ) : p.commissionPerUnit > 0 ? (
                        money(p.commissionPerUnit, isAr)
                      ) : (
                        "—"
                      )}
                      {Number(p.platformDiscountShare) > 0 && (
                        <div className="text-xs text-muted-foreground">
                          {isAr ? `المنصة بتشيل ${p.platformDiscountShare}% من الخصم` : `Platform carries ${p.platformDiscountShare}%`}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                  {p.sizes
                    .filter(z => z.restaurantPriceAfterDiscount != null || p.customCommission != null)
                    .map(z => (
                      <TableRow key={`${p.id}-${z.id}`} className="bg-muted/30">
                        <TableCell className="ps-8 text-sm text-muted-foreground">↳ {localText(z.name, locale)}</TableCell>
                        {priceCell(z)}
                        <TableCell className="whitespace-nowrap text-sm">
                          {z.commissionPerUnit > 0 ? money(z.commissionPerUnit, isAr) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                </FragmentRows>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function FragmentRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
