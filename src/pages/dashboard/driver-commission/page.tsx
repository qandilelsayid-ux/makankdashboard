"use client";

import { useMemo, useState } from "react";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { useLocale, useTranslations } from "@/lib/i18n";
import { useApiQuery } from "@/hooks/useApiQuery";

interface DriverRow {
  deliveryId: number;
  name: string;
  phone: string | null;
  ordersCount: number;
  commission: number;
  serviceFee: number;
  cashOrdersCount: number;
  cashCommission: number;
  currentUnsettled: number;
  lastOrderAt: string | null;
}

interface OrderRow {
  id: number;
  deliveredAt: string;
  store: { id: number; name: any } | null;
  total: number;
  commission: number;
  storeCommission: number;
  globalCommission: number;
  serviceFee: number;
  isCash: boolean;
  isPartnerStore: boolean;
}

interface Report {
  totals: { ordersCount: number; commission: number; serviceFee: number; cashCommission: number };
  drivers: DriverRow[];
  orders?: OrderRow[];
}

const today = () => new Date().toISOString().slice(0, 10);
const firstOfMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1, 12).toISOString().slice(0, 10);
};

// Platform commission per driver for a period, and every order of one driver.
export default function DriverCommissionPage() {
  const t = useTranslations();
  const locale = useLocale();
  const [fromDate, setFromDate] = useState(firstOfMonth());
  const [toDate, setToDate] = useState(today());
  const [search, setSearch] = useState("");
  const [driver, setDriver] = useState<DriverRow | null>(null);

  const money = (n: number) =>
    `${(Number(n) || 0).toLocaleString(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 })} ${
      locale === "ar" ? "ج.م" : "EGP"
    }`;
  const date = (v: string | null) =>
    v
      ? new Date(v).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB", {
          timeZone: "Africa/Cairo",
          dateStyle: "medium",
          timeStyle: "short"
        })
      : "—";
  const text = (v: any) => (typeof v === "string" ? v : v?.[locale] ?? v?.ar ?? v?.en ?? "");

  const params = { fromDate, toDate, ...(driver ? { deliveryId: driver.deliveryId } : {}) };
  const { data, isFetching } = useApiQuery({
    queryKey: ["driverCommissionReport", params],
    endPoint: ["driverCommissionReport"],
    params,
    staleTime: 15_000
  });
  const report: Report | null = (data as any)?.success === false ? null : ((data as any)?.data ?? null);

  const drivers = useMemo(() => {
    const list = report?.drivers ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return list;
    return list.filter(d => d.name?.toLowerCase().includes(term) || (d.phone ?? "").includes(term));
  }, [report, search]);

  const totals = driver ? report?.drivers?.[0] : report?.totals;

  return (
    <>
      <CustomHeader />
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>{t("driverCommissionReport")}</CardTitle>
          <CardDescription>{t("driverCommissionReportHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t("dcr_from")}</span>
            <Input type="date" value={fromDate} max={toDate} onChange={e => setFromDate(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-muted-foreground">{t("dcr_to")}</span>
            <Input type="date" value={toDate} min={fromDate} onChange={e => setToDate(e.target.value)} />
          </label>
          {!driver && (
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="ps-8"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={locale === "ar" ? "اسم المندوب أو رقمه..." : "Driver name or phone..."}
              />
            </div>
          )}
          {driver && (
            <Button variant="outline" className="gap-1.5" onClick={() => setDriver(null)}>
              <ArrowRight className="h-4 w-4 ltr:rotate-180" />
              {t("dcr_back")}
            </Button>
          )}
          {isFetching && <Loader2 className="mb-2 h-5 w-5 animate-spin text-muted-foreground" />}
        </CardContent>
      </Card>

      {totals && (
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            [t("dcr_orders"), String(totals.ordersCount ?? 0)],
            [t("dcr_commission"), money(totals.commission)],
            [t("dcr_serviceFee"), money(totals.serviceFee)],
            [t("dcr_cashCommission"), money(totals.cashCommission)]
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-lg font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!driver ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dcr_driver")}</TableHead>
                  <TableHead className="text-center">{t("dcr_orders")}</TableHead>
                  <TableHead className="text-center">{t("dcr_commission")}</TableHead>
                  <TableHead className="text-center">{t("dcr_serviceFee")}</TableHead>
                  <TableHead className="text-center">{t("dcr_cashCommission")}</TableHead>
                  <TableHead className="text-center">{t("dcr_currentUnsettled")}</TableHead>
                  <TableHead className="text-center">{t("dcr_lastOrder")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drivers.map(d => (
                  <TableRow key={d.deliveryId} className="cursor-pointer hover:bg-muted/50" onClick={() => setDriver(d)}>
                    <TableCell>
                      <p className="font-medium text-primary underline-offset-2 hover:underline">{d.name}</p>
                      {d.phone && <p className="text-xs text-muted-foreground" dir="ltr">{d.phone}</p>}
                    </TableCell>
                    <TableCell className="text-center">{d.ordersCount}</TableCell>
                    <TableCell className="text-center font-semibold">{money(d.commission)}</TableCell>
                    <TableCell className="text-center">{money(d.serviceFee)}</TableCell>
                    <TableCell className="text-center">{money(d.cashCommission)}</TableCell>
                    <TableCell className="text-center">{money(d.currentUnsettled)}</TableCell>
                    <TableCell className="text-center text-xs">{date(d.lastOrderAt)}</TableCell>
                  </TableRow>
                ))}
                {!isFetching && drivers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      {t("dcr_noData")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-baseline gap-2 text-base">
              <span>{driver.name}</span>
              {driver.phone && (
                <span className="text-sm font-normal text-muted-foreground" dir="ltr">
                  {driver.phone}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dcr_order")}</TableHead>
                  <TableHead>{t("dcr_date")}</TableHead>
                  <TableHead>{t("dcr_store")}</TableHead>
                  <TableHead className="text-center">{t("dcr_orderTotal")}</TableHead>
                  <TableHead className="text-center">{t("dcr_storeCommission")}</TableHead>
                  <TableHead className="text-center">{t("dcr_globalCommission")}</TableHead>
                  <TableHead className="text-center">{t("dcr_commission")}</TableHead>
                  <TableHead className="text-center">{t("dcr_serviceFee")}</TableHead>
                  <TableHead className="text-center">{t("dcr_payment")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(report?.orders ?? []).map(o => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">#{o.id}</TableCell>
                    <TableCell className="text-xs">{date(o.deliveredAt)}</TableCell>
                    <TableCell>
                      {text(o.store?.name) || "—"}
                      {o.isPartnerStore && (
                        <Badge variant="outline" className="ms-1 text-[10px]">
                          {t("dcr_partner")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">{money(o.total)}</TableCell>
                    <TableCell className="text-center">{money(o.storeCommission)}</TableCell>
                    <TableCell className="text-center">{money(o.globalCommission)}</TableCell>
                    <TableCell className="text-center font-semibold">{money(o.commission)}</TableCell>
                    <TableCell className="text-center">{money(o.serviceFee)}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={o.isCash ? "default" : "secondary"}>{o.isCash ? t("dcr_cash") : t("dcr_online")}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!isFetching && (report?.orders ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                      {t("dcr_noData")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
