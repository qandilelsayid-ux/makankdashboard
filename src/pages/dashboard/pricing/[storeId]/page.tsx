"use client";

import { fetchHelper } from "@/api/fetch";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import { ResetMenuPricesButton } from "@/components/pages/_pricing/ResetMenuPricesButton";
import { RestoreVerifiedMenuPrices } from "@/components/pages/_pricing/RestoreVerifiedMenuPrices";
import { pricingStatusParts, StorePricingDialog } from "@/components/pages/_pricing/StorePricingDialog";
import { StorePricingProducts } from "@/components/pages/_pricing/StorePricingProducts";
import { localText, STORE_PRICING_CHANGED, StorePricingSummary } from "@/components/pages/_pricing/pricing-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";
import { Link, useParams } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useEffect } from "react";

// Every product of one store: menu price, discount, commission and what the
// customer finally pays, with edit / clear for each product.
export default function StorePricingPage() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const { storeId: raw } = useParams() as { storeId?: string };
  const storeId = Number(raw);

  const { data: storeRes } = useQuery({
    queryKey: ["pricingStoreName", storeId],
    queryFn: () => fetchHelper({ endPoint: ["stores", storeId], isLocalized: false }),
    enabled: storeId > 0,
    staleTime: 60_000
  });
  const store: any = (storeRes as any)?.success ? (storeRes as any).data : null;

  const { data, refetch } = useQuery({
    queryKey: ["storePricing", storeId],
    queryFn: () => fetchHelper({ endPoint: ["stores", storeId, "storePricing"], isLocalized: false }),
    enabled: storeId > 0,
    staleTime: 10_000
  });
  const summary: StorePricingSummary | null = (data as any)?.success ? (data as any).data : null;

  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(STORE_PRICING_CHANGED, onChange);
    return () => window.removeEventListener(STORE_PRICING_CHANGED, onChange);
  }, [refetch]);

  return (
    <>
      <CustomHeader />
      <Card className="mb-4">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle className="flex flex-wrap items-center gap-2">
              {localText(store?.name, locale) || `#${storeId}`}
              <Link href={`/stores/${storeId}`} className="text-sm font-normal text-primary" title={isAr ? "صفحة المتجر" : "Store page"}>
                <ExternalLink className="h-4 w-4" />
              </Link>
            </CardTitle>
            <CardDescription>
              {isAr
                ? "المنتجات اللي عليها خصم أو عمولة خاصة، بسعر المطعم والخصم والعمولة والسعر النهائي للعميل. العمولة والخصم بيتغيروا من زرار \"الأسعار والعروض\"، ومتغيّرش سعر المنتج بإيدك عشان تعمل عرض."
                : "Products with a discount or their own commission: restaurant price, discount, commission and the final customer price. Change them from \"Prices & offers\"."}
            </CardDescription>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {pricingStatusParts(summary, isAr).map(p => (
                <Badge key={p} variant="outline">
                  {p}
                </Badge>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link href="/pricing">
                <ArrowRight className="h-4 w-4 ltr:rotate-180" />
                {isAr ? "كل المتاجر" : "All stores"}
              </Link>
            </Button>
            {storeId > 0 && (
              <StorePricingDialog
                storeId={storeId}
                isMartOrKiosk={!!summary?.isMartOrKiosk}
                initialCommission={summary?.commission ?? 0}
                initialCommissionType={summary?.commissionType ?? "PERCENTAGE"}
              />
            )}
            {storeId > 0 && <ResetMenuPricesButton storeId={storeId} size="sm" disabled={!!summary?.atMenuPrices} />}
            {storeId > 0 && <RestoreVerifiedMenuPrices storeId={storeId} />}
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardContent className="p-3">{storeId > 0 && <StorePricingProducts storeId={storeId} fullHeight />}</CardContent>
      </Card>
    </>
  );
}
