"use client";

import { fetchHelper } from "@/api/fetch";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import { CommissionPauseToggle, COMMISSION_PAUSE_CHANGED } from "@/components/pages/_stores/details/CommissionPauseToggle";
import { StorePricingProducts } from "@/components/pages/_pricing/StorePricingProducts";
import { StorePricingDialog } from "@/components/pages/_pricing/StorePricingDialog";
import {
  commissionText,
  localText,
  PricingOverview,
  PricingOverviewStore,
  STORE_PRICING_CHANGED
} from "@/components/pages/_pricing/pricing-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

type Filter = "any" | "commission" | "discount" | "menu";

// Every store with what sits between its menu prices and the app prices:
// commission, product commissions, discounts, pause — and the products behind
// them, so the team can see at a glance which stores have offers and fix them
// from one place (never by editing product prices by hand).
export default function PricingPage() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [filter, setFilter] = useState<Filter>("any");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [store, setStore] = useState<PricingOverviewStore | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setTerm(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [search]);

  const params = { filter, page, limit: 50, ...(term.trim() ? { search: term.trim() } : {}) };
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["pricingOverview", params],
    queryFn: () => fetchHelper({ endPoint: ["pricingOverview"], params, isLocalized: false }),
    staleTime: 10_000
  });

  useEffect(() => {
    const onChange = () => refetch();
    window.addEventListener(STORE_PRICING_CHANGED, onChange);
    window.addEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    return () => {
      window.removeEventListener(STORE_PRICING_CHANGED, onChange);
      window.removeEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    };
  }, [refetch]);

  const overview: PricingOverview | null = (data as any)?.success ? (data as any).data : null;
  const totals = overview?.totals;
  const pages = overview ? Math.max(1, Math.ceil(overview.total / overview.limit)) : 1;

  const cards: [Filter, string, number | undefined][] = [
    ["any", isAr ? "متاجر عليها عمولة أو خصم" : "Stores with commission or offers", totals ? totals.stores - totals.atMenuPrices : undefined],
    ["commission", isAr ? "عليها عمولة" : "With commission", totals?.withCommission],
    ["discount", isAr ? "عليها خصم" : "With offers", totals?.withDiscount],
    ["menu", isAr ? "بأسعار المنيو" : "At menu prices", totals?.atMenuPrices]
  ];

  return (
    <>
      <CustomHeader />
      <Card className="mb-4">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{isAr ? "الأسعار والعروض" : "Prices & offers"}</CardTitle>
            <CardDescription>
              {isAr
                ? "كل متجر عليه عمولة أو خصم، والمنتجات اللي عليها عروض. العروض بتتعمل بالعمولة والخصم بس، ومتغيّرش سعر منتج بإيدك عشان تعمل عرض."
                : "Every store with a commission or offer, and the products behind them."}
            </CardDescription>
          </div>
          <CommissionPauseToggle />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {cards.map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setFilter(value);
                  setPage(1);
                }}
                className={`rounded-lg border p-3 text-start transition-colors ${
                  filter === value ? "border-primary bg-primary/10" : "hover:bg-muted/50"
                }`}
              >
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="text-2xl font-semibold">{count ?? "—"}</div>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="ps-8"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={isAr ? "اسم المتجر أو رقمه..." : "Store name or id..."}
              />
            </div>
            {isFetching && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
            {totals && totals.paused > 0 && !totals.allPaused && (
              <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">
                {isAr ? `العمولة متوقفة في ${totals.paused} متجر` : `Commission paused in ${totals.paused} stores`}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{isAr ? "المتجر" : "Store"}</TableHead>
                <TableHead>{isAr ? "عمولة المطعم" : "Store commission"}</TableHead>
                <TableHead>{isAr ? "منتجات بعمولة خاصة" : "Own commission"}</TableHead>
                <TableHead>{isAr ? "منتجات عليها خصم" : "Discounted products"}</TableHead>
                <TableHead>{isAr ? "أحجام عليها خصم" : "Discounted sizes"}</TableHead>
                <TableHead>{isAr ? "إجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(overview?.stores ?? []).map(s => (
                <TableRow key={s.id}>
                  <TableCell>
                    <Link href={`/stores/${s.id}`} className="font-medium hover:underline">
                      {localText(s.name, locale) || `#${s.id}`}
                    </Link>
                    <div className="flex flex-wrap gap-1 pt-0.5 text-xs text-muted-foreground">
                      <span>#{s.id}</span>
                      <span>· {isAr ? `${s.products} منتج` : `${s.products} products`}</span>
                      {s.isMartOrKiosk && <Badge variant="secondary">{isAr ? "ماركت/كشك" : "Mart/Kiosk"}</Badge>}
                      {s.paused && (
                        <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-300">
                          {isAr ? "العمولة متوقفة" : "Paused"}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{s.commission > 0 ? commissionText(s.commission, s.commissionType, isAr) : "—"}</TableCell>
                  <TableCell>{s.productCommissions || "—"}</TableCell>
                  <TableCell>{s.discountedProducts || "—"}</TableCell>
                  <TableCell>{s.discountedSizes || "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setStore(s)}>
                        {isAr ? "المنتجات" : "Products"}
                      </Button>
                      <StorePricingDialog
                        storeId={s.id}
                        isMartOrKiosk={s.isMartOrKiosk}
                        initialCommission={s.commission}
                        initialCommissionType={s.commissionType}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!isFetching && overview && overview.stores.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    {filter === "menu"
                      ? isAr
                        ? "مفيش متاجر بالشروط دي."
                        : "No stores match."
                      : isAr
                        ? "مفيش متاجر عليها عمولة أو خصم بالشروط دي."
                        : "No stores with commission or offers match."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {overview && pages > 1 && (
            <div className="flex items-center justify-center gap-3 border-t p-3 text-sm">
              <Button size="icon" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronRight className="h-4 w-4 ltr:rotate-180" />
              </Button>
              <span>
                {page} / {pages}
              </span>
              <Button size="icon" variant="outline" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>
                <ChevronLeft className="h-4 w-4 ltr:rotate-180" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!store} onOpenChange={next => !next && setStore(null)}>
        <DialogContent className="sm:max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{store ? localText(store.name, locale) : ""}</DialogTitle>
            <DialogDescription>
              {isAr ? "المنتجات اللي عليها خصم أو عمولة خاصة، بسعر المطعم وسعر العميل." : "Products with an offer or own commission."}
            </DialogDescription>
          </DialogHeader>
          {store && <StorePricingProducts storeId={store.id} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
