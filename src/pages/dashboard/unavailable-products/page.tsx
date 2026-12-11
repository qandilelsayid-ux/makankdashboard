"use client";

import { fetchHelper } from "@/api/fetch";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import { StorePicker } from "@/components/common/StorePicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale } from "@/lib/i18n";
import { queryClient } from "@/lib/queryClient";
import { useCityStore } from "@/store/cityStore";
import { useQuery } from "@tanstack/react-query";
import { Loader2, PauseCircle, PlayCircle, Search, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type Kind = "all" | "paused" | "unavailable";
type Row = {
  id: number;
  name: any;
  image?: string | null;
  price: number;
  pausedAt?: string | null;
  paused: boolean;
  Category?: { id: number; name: any } | null;
  Store?: { id: number; name: any; logo?: string | null; cityId?: number | null } | null;
};
type Result = {
  data: Row[];
  totals: { paused: number; unavailable: number };
  pagination: { page: number; limit: number; total: number; pages: number };
};

const localName = (name: any, isAr: boolean) =>
  typeof name === "string" ? name : (isAr ? name?.ar || name?.en : name?.en || name?.ar) || "";

// "المنتجات الموقوفة وغير المتاحة" (client, 12 Dec): every product customers
// can't see right now, and one button that reopens the paused ones.
export default function UnavailableProductsPage() {
  const isAr = useLocale() === "ar";
  const cityId = useCityStore((state) => state.selectedCityId);
  const [kind, setKind] = useState<Kind>("all");
  const [storeId, setStoreId] = useState("all");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const t = (ar: string, en: string) => (isAr ? ar : en);

  useEffect(() => {
    const id = setTimeout(() => setTerm(search.trim()), 350);
    return () => clearTimeout(id);
  }, [search]);
  useEffect(() => setPage(1), [kind, storeId, term, cityId]);

  const scope = {
    ...(storeId !== "all" ? { storeId: Number(storeId) } : {}),
    ...(cityId ? { cityId } : {})
  };
  const { data, isLoading } = useQuery({
    queryKey: ["services", "unavailable", kind, storeId, term, page, cityId],
    queryFn: () => fetchHelper<Result>({ endPoint: ["services", "servicesUnavailable"], params: { ...scope, kind, search: term || undefined, page, limit: 50 } }),
    staleTime: 15_000
  });
  const result = (data as any)?.data as Result | undefined;
  const rows = result?.data ?? [];
  const totals = result?.totals ?? { paused: 0, unavailable: 0 };
  const pages = result?.pagination?.pages ?? 1;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["services"] });

  const reopen = async (ids?: number[]) => {
    if (!ids) {
      const where = storeId !== "all" ? t("في المطعم ده", "in this store") : t("في كل المطاعم", "in every store");
      if (!window.confirm(t(
        `هتفتح كل المنتجات الموقوفة مؤقتًا ${where} (${totals.paused} منتج) وهيظهروا للعملاء. المنتجات "غير المتاحة" مش هتتفتح. متأكد؟`,
        `Reopen every paused product ${where} (${totals.paused})? Unavailable products stay off.`
      ))) return;
    }
    setBusy(ids ? `row-${ids[0]}` : "all");
    const res = await fetchHelper<{ reopened: number }>({
      endPoint: ["services", "servicesReopenPaused"],
      method: "PATCH",
      body: ids ? { ids } : scope
    });
    setBusy(null);
    if (res.success) {
      toast.success(t(`تم فتح ${res.data?.reopened ?? 0} منتج`, `Reopened ${res.data?.reopened ?? 0} products`));
      refresh();
    } else toast.error(t("ما اتفتحوش، حاول تاني", "Could not reopen, try again"));
  };

  // A product turned off as "غير متاح" is turned back on one at a time.
  const makeAvailable = async (id: number) => {
    setBusy(`row-${id}`);
    const res = await fetchHelper({ endPoint: ["services", id], method: "PATCH", body: { available: true } });
    setBusy(null);
    if (res.success) {
      toast.success(t("المنتج بقى متاح", "Product is available"));
      refresh();
    } else toast.error(t("حصل خطأ، حاول تاني", "Something went wrong"));
  };

  const tabs: { key: Kind; label: string; count?: number }[] = [
    { key: "all", label: t("الكل", "All"), count: totals.paused + totals.unavailable },
    { key: "paused", label: t("موقوف مؤقتًا", "Paused for now"), count: totals.paused },
    { key: "unavailable", label: t("غير متاح", "Unavailable"), count: totals.unavailable }
  ];

  return (
    <div className="space-y-5">
      <CustomHeader />
      <h1 className="text-xl font-bold">{t("المنتجات الموقوفة وغير المتاحة", "Paused & unavailable products")}</h1>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-950/20">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="flex items-center gap-1 text-sm text-muted-foreground"><PauseCircle className="h-4 w-4" />{t("موقوف مؤقتًا", "Paused for now")}</p>
              <p className="text-2xl font-bold">{totals.paused}</p>
              <p className="text-xs text-muted-foreground">{t("بيتفتحوا كلهم مرة واحدة بالزرار", "Reopened all at once with the button")}</p>
            </div>
            <Button onClick={() => reopen()} disabled={!totals.paused || busy !== null} className="gap-1 bg-amber-600 hover:bg-amber-700">
              {busy === "all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
              {storeId !== "all" ? t("افتح الموقوف في المطعم ده", "Reopen this store's paused") : t("افتح كل الموقوف مؤقتًا", "Reopen all paused")}
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-sm text-muted-foreground"><XCircle className="h-4 w-4" />{t("غير متاح حاليًا", "Unavailable")}</p>
            <p className="text-2xl font-bold">{totals.unavailable}</p>
            <p className="text-xs text-muted-foreground">{t("مقفولين لحد ما حد يفتحهم بإيده، والزرار مش بيفتحهم", "Stay off until turned on by hand; the button leaves them")}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => (
          <Button key={tab.key} size="sm" variant={kind === tab.key ? "default" : "outline"} onClick={() => setKind(tab.key)}>
            {tab.label} ({tab.count ?? 0})
          </Button>
        ))}
        <div className="min-w-[220px]">
          <StorePicker value={storeId} onChange={(value) => setStoreId(value || "all")} cityId={cityId} allOption={{ value: "all", label: t("كل المطاعم", "All stores") }} />
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="ps-8" placeholder={t("دوّر باسم المنتج أو المطعم", "Search product or store")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("المنتج", "Product")}</TableHead>
                <TableHead>{t("المطعم", "Store")}</TableHead>
                <TableHead>{t("التصنيف", "Category")}</TableHead>
                <TableHead>{t("الحالة", "State")}</TableHead>
                <TableHead>{t("موقوف من", "Paused since")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
              )}
              {!isLoading && !rows.length && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">{t("مفيش منتجات مقفولة هنا 👍", "Nothing hidden here 👍")}</TableCell></TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {row.image ? <img src={row.image} alt="" className="h-9 w-9 rounded object-cover" /> : null}
                      <div>
                        <p className="font-medium">{localName(row.name, isAr)}</p>
                        <p className="text-xs text-muted-foreground">#{row.id} · {row.price} {t("ج.م", "EGP")}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{localName(row.Store?.name, isAr)} <span className="text-xs text-muted-foreground">#{row.Store?.id}</span></TableCell>
                  <TableCell>{localName(row.Category?.name, isAr)}</TableCell>
                  <TableCell>
                    {row.paused
                      ? <Badge className="bg-amber-500 hover:bg-amber-500">{t("موقوف مؤقتًا", "Paused")}</Badge>
                      : <Badge variant="secondary">{t("غير متاح", "Unavailable")}</Badge>}
                  </TableCell>
                  <TableCell className="text-xs">{row.pausedAt ? new Date(row.pausedAt).toLocaleString(isAr ? "ar-EG" : "en-GB", { dateStyle: "short", timeStyle: "short" }) : "—"}</TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => (row.paused ? reopen([row.id]) : makeAvailable(row.id))}>
                      {busy === `row-${row.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : row.paused ? t("افتح", "Reopen") : t("اتاحة", "Make available")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t("السابق", "Previous")}</Button>
          <span className="text-sm">{t(`صفحة ${page} من ${pages}`, `Page ${page} of ${pages}`)}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t("التالي", "Next")}</Button>
        </div>
      )}
    </div>
  );
}
