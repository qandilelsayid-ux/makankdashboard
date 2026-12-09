"use client";

import CustomHeader from "@/components/layouts/header/CustomHeader";
import { DriverCommissionDays } from "@/components/pages/_driverCommission/DriverCommissionDays";
import { defaultPeriod, Period, PeriodPicker } from "@/components/pages/_driverCommission/PeriodPicker";
import {
  dayLabel,
  DriverCommissionReport,
  DriverCommissionRow,
  exportCommissionExcel,
  money,
  orderStatusLabel,
  printCommissionReport
} from "@/components/pages/_driverCommission/commission-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiQuery } from "@/hooks/useApiQuery";
import { useLocale } from "@/lib/i18n";
import { Link, useRouter, useSearchParams } from "@/lib/navigation";
import { matchesSearch } from "@/utils/arabicSearch";
import { ArrowRight, ExternalLink, FileSpreadsheet, Loader2, Printer, Search, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

// "تقرير عمولات المناديب": platform commission per driver for any day or
// period, ranked, with every driver's days and orders one click away.
export default function DriverCommissionPage() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const router = useRouter();
  const searchParams = useSearchParams();
  const driverParam = Number(searchParams.get("driver")) || 0;

  const [period, setPeriod] = useState<Period>(() => defaultPeriod("today"));
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  // Who to list: everyone, drivers who still owe money for the period, or
  // drivers fully collected from.
  const [collectFilter, setCollectFilter] = useState<"all" | "due" | "collected">("all");
  useEffect(() => {
    const id = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const params = { fromDate: period.fromDate, toDate: period.toDate };
  const { data, isFetching } = useApiQuery({
    queryKey: ["driverCommissionReport", params],
    endPoint: ["driverCommissionReport"],
    params,
    staleTime: 15_000
  });
  const report: DriverCommissionReport | null = (data as any)?.success === false ? null : ((data as any)?.data ?? null);

  // A number typed in the search box is also looked up as an order number.
  const orderId = /^\d{3,}$/.test(term) ? Number(term) : 0;
  const { data: orderData, isFetching: orderLoading } = useApiQuery({
    queryKey: ["driverCommissionOrder", orderId],
    endPoint: ["driverCommissionReport"],
    params: { orderId },
    enabled: orderId > 0
  });
  const foundOrder = orderId ? ((orderData as any)?.data as DriverCommissionReport | undefined)?.orders?.[0] : undefined;
  const foundDriver = orderId ? ((orderData as any)?.data as DriverCommissionReport | undefined)?.drivers?.[0] : undefined;

  const isDue = (d: { remaining: number }) => Number(d.remaining) > 0.009;
  const isCollected = (d: { remaining: number; collected: number }) => !isDue(d) && Number(d.collected) > 0;
  const drivers = useMemo(() => {
    let list = report?.drivers ?? [];
    if (collectFilter === "due") list = list.filter(isDue);
    if (collectFilter === "collected") list = list.filter(isCollected);
    if (!term) return list;
    return list.filter(d => matchesSearch(term, d.name, d.phone ?? "", String(d.deliveryId)));
  }, [report, term, collectFilter]);
  const dueCount = (report?.drivers ?? []).filter(isDue).length;
  const collectedCount = (report?.drivers ?? []).filter(isCollected).length;
  const maxCommission = Math.max(1, ...(report?.drivers ?? []).map(d => d.commission));

  const selected: DriverCommissionRow | undefined =
    driverParam > 0 ? report?.drivers.find(d => d.deliveryId === driverParam) ?? (foundDriver?.deliveryId === driverParam ? foundDriver : undefined) : undefined;
  const openDriver = (id: number) => router.push(`/driver-commission?driver=${id}`);
  const closeDriver = () => router.push("/driver-commission");

  const m = (n: number) => money(n, isAr);
  const t = report?.totals;
  const cards: [string, string, string?][] = [
    [isAr ? "إجمالي عمولات المناديب" : "Total commission", m(t?.commission ?? 0), "text-primary"],
    [isAr ? "أوردرات بعمولة / بدون" : "With / without commission", `${t?.withCommissionCount ?? 0} / ${t?.withoutCommissionCount ?? 0}`],
    [isAr ? "المطلوب من المناديب في الفترة" : "Due from drivers (period)", m(t?.due ?? 0)],
    [isAr ? "اتحصّل" : "Collected", m(t?.collected ?? 0), "text-emerald-600 dark:text-emerald-400"],
    [isAr ? "الباقي في الفترة" : "Remaining (period)", m(t?.remaining ?? 0), "text-amber-700 dark:text-amber-300"],
    [isAr ? "مناديب اشتغلوا / ملغي" : "Drivers / cancelled", `${t?.driversCount ?? 0} / ${t?.cancelledCount ?? 0}`]
  ];

  return (
    <>
      <CustomHeader />
      <Card className="mb-4">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>{isAr ? "تقرير عمولات المناديب" : "Driver commission report"}</CardTitle>
            <CardDescription>
              {isAr
                ? "كل مندوب اشتغل كام أوردر، منهم كام بعمولة، وعمولته كام، في أي يوم أو فترة. العمولة بتتحسب على الأوردرات المكتملة بس ومرة واحدة لكل أوردر."
                : "Orders and platform commission per driver for any day or period. Completed orders only, once per order."}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={!report || !!selected}
              onClick={() => report && exportCommissionExcel(report, isAr)}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={!report || !!selected}
              onClick={() => report && printCommissionReport(report, isAr)}
            >
              <Printer className="h-4 w-4" />
              {isAr ? "طباعة" : "Print"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <PeriodPicker value={period} onChange={setPeriod} />
          <div className="text-xs text-muted-foreground">
            {period.fromDate === period.toDate
              ? dayLabel(period.fromDate, isAr)
              : `${dayLabel(period.fromDate, isAr)} ← ${dayLabel(period.toDate, isAr)}`}
          </div>
        </CardContent>
      </Card>

      {driverParam > 0 ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={closeDriver}>
                <ArrowRight className="h-4 w-4 ltr:rotate-180" />
                {isAr ? "كل المناديب" : "All drivers"}
              </Button>
              <CardTitle className="text-lg">{selected?.name ?? `#${driverParam}`}</CardTitle>
              {selected?.phone && <span className="text-sm text-muted-foreground" dir="ltr">{selected.phone}</span>}
            </div>
            <Link href={`/delivery/${driverParam}`} className="inline-flex items-center gap-1 text-sm text-primary">
              {isAr ? "صفحة المندوب" : "Driver page"}
              <ExternalLink className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent>
            <DriverCommissionDays deliveryId={driverParam} driverName={selected?.name} period={period} />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {cards.map(([label, value, tone]) => (
              <div key={label} className="rounded-lg border bg-card p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className={`text-xl font-semibold ${tone ?? ""}`}>{isFetching && !report ? "…" : value}</div>
              </div>
            ))}
          </div>

          <Card>
            <CardContent className="space-y-3 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[240px] flex-1">
                  <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="ps-8"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder={isAr ? "اسم المندوب أو موبايله أو رقم أوردر..." : "Driver name, phone or order number..."}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ["all", isAr ? `الكل (${report?.drivers?.length ?? 0})` : `All (${report?.drivers?.length ?? 0})`],
                    ["due", isAr ? `لسه عليهم (${dueCount})` : `Still owe (${dueCount})`],
                    ["collected", isAr ? `اتحصّل منهم (${collectedCount})` : `Collected (${collectedCount})`],
                  ] as const).map(([key, label]) => (
                    <Button
                      key={key}
                      type="button"
                      size="sm"
                      variant={collectFilter === key ? "default" : "outline"}
                      className="h-8 text-xs"
                      onClick={() => setCollectFilter(key)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                {isFetching && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
              </div>

              {orderId > 0 && (
                <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm">
                  {orderLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : foundOrder ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-semibold">{isAr ? `الأوردر #${foundOrder.id}` : `Order #${foundOrder.id}`}</span>
                      <span>{dayLabel(foundOrder.day, isAr)}</span>
                      <span>{isAr ? "المندوب:" : "Driver:"} {foundDriver?.name}</span>
                      <span>{isAr ? "العمولة:" : "Commission:"} {m(foundOrder.commission)}</span>
                      <Badge variant="outline">{orderStatusLabel(foundOrder.status, isAr)}</Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPeriod({ key: "custom", fromDate: foundOrder.day, toDate: foundOrder.day });
                          openDriver(foundOrder.deliveryId);
                        }}
                      >
                        {isAr ? "افتح يوم المندوب ده" : "Open that driver's day"}
                      </Button>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">{isAr ? "مفيش أوردر بالرقم ده عليه مندوب." : "No order with a driver has that number."}</span>
                  )}
                </div>
              )}

              <div className="overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 text-start">#</TableHead>
                      <TableHead className="text-start">{isAr ? "المندوب" : "Driver"}</TableHead>
                      <TableHead className="text-start">{isAr ? "الأوردرات" : "Orders"}</TableHead>
                      <TableHead className="text-start">{isAr ? "بعمولة / بدون" : "With / without"}</TableHead>
                      <TableHead className="text-start">{isAr ? "ملغي" : "Cancelled"}</TableHead>
                      <TableHead className="text-start">{isAr ? "قيمة الأوردرات" : "Orders value"}</TableHead>
                      <TableHead className="min-w-[200px] text-start">{isAr ? "العمولة" : "Commission"}</TableHead>
                      <TableHead className="text-start">{isAr ? "المطلوب منه" : "Due"}</TableHead>
                      <TableHead className="text-start">{isAr ? "اتحصّل / الباقي" : "Collected / remaining"}</TableHead>
                      <TableHead className="text-start">{isAr ? "الباقي عليه لحد النهارده" : "Outstanding now"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {drivers.map(d => (
                      <TableRow key={d.deliveryId} className="cursor-pointer" onClick={() => openDriver(d.deliveryId)}>
                        <TableCell>
                          {d.rank <= 3 ? (
                            <Trophy className={`h-4 w-4 ${d.rank === 1 ? "text-amber-500" : d.rank === 2 ? "text-slate-400" : "text-orange-700"}`} />
                          ) : (
                            <span className="text-muted-foreground">{d.rank}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-primary">{d.name}</div>
                          {d.phone && <div className="text-xs text-muted-foreground" dir="ltr">{d.phone}</div>}
                        </TableCell>
                        <TableCell>{d.ordersCount}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="font-medium">{d.withCommissionCount}</span>
                          <span className="text-muted-foreground"> / {d.withoutCommissionCount}</span>
                        </TableCell>
                        <TableCell>{d.cancelledCount || "—"}</TableCell>
                        <TableCell className="whitespace-nowrap">{m(d.ordersValue)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="w-24 whitespace-nowrap font-semibold">{m(d.commission)}</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${(d.commission / maxCommission) * 100}%` }} />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{m(d.due)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="text-emerald-600 dark:text-emerald-400">{m(d.collected)}</span>
                          <span className="text-muted-foreground"> / </span>
                          <span className="text-amber-700 dark:text-amber-300">{m(d.remaining)}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-semibold text-red-600 dark:text-red-400">{m(d.outstanding)}</TableCell>
                      </TableRow>
                    ))}
                    {!isFetching && drivers.length === 0 && !foundOrder && (
                      <TableRow>
                        <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                          {isAr ? "مفيش مناديب اشتغلوا في الفترة دي." : "No drivers worked in this period."}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                {isAr
                  ? `"الباقي عليه لحد النهارده" = كل الأيام اللي لسه ماتحصّلتش من ${report?.trackFrom ?? "1 ديسمبر"} لحد النهارده، مش الفترة المختارة بس. دوس على أي مندوب تشوف حسابه يوم بيوم وتسجّل التحصيل.`
                  : "\"Outstanding now\" = every day not yet collected since tracking started, whatever the period."}
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
