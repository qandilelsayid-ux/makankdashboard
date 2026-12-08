"use client";

import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiQuery } from "@/hooks/useApiQuery";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCheck, ChevronDown, ChevronLeft, FileSpreadsheet, Loader2, Printer, Undo2 } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CommissionDay,
  CommissionOrder,
  dayLabel,
  dayStatusLabel,
  DriverCommissionReport,
  exportCommissionExcel,
  localName,
  money,
  orderStatusLabel,
  printCommissionReport,
  timeLabel
} from "./commission-utils";
import { Period } from "./PeriodPicker";

const collectable = (d: CommissionDay) => d.status === "due" || d.status === "partial";

const statusTone: Record<string, string> = {
  collected: "border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  partial: "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  due: "border-red-300 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  before: "text-muted-foreground",
  none: "text-muted-foreground"
};

// One driver's commission split by Cairo day: what he owes the admin each
// day, which days were collected ("تم التحصيل") and every order behind them.
export function DriverCommissionDays({
  deliveryId,
  driverName,
  period
}: {
  deliveryId: number;
  driverName?: string;
  period: Period;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [undoDay, setUndoDay] = useState<CommissionDay | null>(null);
  const [busy, setBusy] = useState(false);

  const params = { fromDate: period.fromDate, toDate: period.toDate, deliveryId };
  const { data, isFetching } = useApiQuery({
    queryKey: ["driverCommissionReport", params],
    endPoint: ["driverCommissionReport"],
    params,
    staleTime: 15_000
  });
  const report: DriverCommissionReport | null = (data as any)?.success === false ? null : ((data as any)?.data ?? null);
  const me = report?.drivers?.[0];
  const days = report?.days ?? [];
  const ordersByDay = (report?.orders ?? []).reduce<Record<string, CommissionOrder[]>>((acc, o) => {
    (acc[o.day] ??= []).push(o);
    return acc;
  }, {});
  const m = (n: number) => money(n, isAr);
  const name = driverName ?? me?.name;

  const collectableDays = days.filter(collectable);
  const pickedDays = useMemo(() => days.filter(d => picked[d.date] && collectable(d)), [days, picked]);
  const pickedTotal = pickedDays.reduce((s, d) => s + d.remaining, 0);
  const allPicked = collectableDays.length > 0 && collectableDays.every(d => picked[d.date]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["driverCommissionReport"] });

  const collect = async () => {
    setBusy(true);
    const res = await fetchHelper({
      endPoint: ["driverCommissionCollect"],
      method: "POST",
      body: { deliveryId, days: pickedDays.map(d => d.date) }
    });
    setBusy(false);
    if (res.success) {
      toast.success(isAr ? "تم التحصيل" : "Collected", {
        description: isAr ? `${pickedDays.length} يوم بإجمالي ${m(pickedTotal)}` : `${pickedDays.length} days, ${m(pickedTotal)}`
      });
      setPicked({});
      setConfirming(false);
      refresh();
    } else {
      toast.error(isAr ? "محصلش تحصيل" : "Not collected", { description: (res as any)?.message ?? res?.result?.message ?? "" });
    }
  };

  const undo = async () => {
    if (!undoDay) return;
    setBusy(true);
    const res = await fetchHelper({
      endPoint: ["driverCommissionUncollect"],
      method: "POST",
      body: { deliveryId, day: undoDay.date }
    });
    setBusy(false);
    if (res.success) {
      toast.success(isAr ? "اتلغى التحصيل" : "Collection undone");
      setUndoDay(null);
      refresh();
    } else {
      toast.error(isAr ? "محصلش تغيير" : "Nothing changed", { description: (res as any)?.message ?? "" });
    }
  };

  const cards: [string, string, string?][] = [
    [isAr ? "العمولة في الفترة" : "Commission", m(me?.commission ?? 0), "text-primary"],
    [isAr ? "أوردرات بعمولة / بدون" : "With / without commission", `${me?.withCommissionCount ?? 0} / ${me?.withoutCommissionCount ?? 0}`],
    [isAr ? "المطلوب منه للإدارة في الفترة" : "Due to admin (period)", m(me?.due ?? 0)],
    [isAr ? "اتحصّل منه" : "Collected", m(me?.collected ?? 0), "text-emerald-600 dark:text-emerald-400"],
    [isAr ? "الباقي في الفترة" : "Remaining (period)", m(me?.remaining ?? 0), "text-amber-700 dark:text-amber-300"],
    [isAr ? "الباقي عليه لحد النهارده" : "Outstanding now", m(me?.outstanding ?? 0), "text-red-600 dark:text-red-400"]
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map(([label, value, tone]) => (
          <div key={label} className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className={`text-lg font-semibold ${tone ?? ""}`}>{isFetching && !report ? "…" : value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3">
        <div className="text-sm">
          {pickedDays.length > 0 ? (
            <span className="font-medium">
              {isAr ? `اخترت ${pickedDays.length} يوم: ` : `${pickedDays.length} days picked: `}
              <span className="text-primary">{m(pickedTotal)}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">
              {isAr
                ? "علّم على الأيام اللي المندوب سلّم حسابها، ودوس \"تم التحصيل\". كل يوم بيتحصّل مرة واحدة بس."
                : "Tick the days the driver handed over, then press \"Collected\"."}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="gap-1.5" disabled={!pickedDays.length || busy} onClick={() => setConfirming(true)}>
            <CheckCheck className="h-4 w-4" />
            {isAr ? "تم التحصيل" : "Collected"}
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" disabled={!report} onClick={() => report && exportCommissionExcel(report, isAr, name)}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" disabled={!report} onClick={() => report && printCommissionReport(report, isAr, name)}>
            <Printer className="h-4 w-4" />
            {isAr ? "طباعة" : "Print"}
          </Button>
        </div>
      </div>

      {isFetching && !report ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : days.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          {isAr ? "مفيش أوردرات للمندوب ده في الفترة دي." : "No orders for this driver in this period."}
        </p>
      ) : (
        <div className="overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allPicked}
                    disabled={!collectableDays.length}
                    onCheckedChange={v =>
                      setPicked(v ? Object.fromEntries(collectableDays.map(d => [d.date, true])) : {})
                    }
                    aria-label={isAr ? "اختار كل الأيام المستحقة" : "Pick all due days"}
                  />
                </TableHead>
                <TableHead className="text-start">{isAr ? "اليوم" : "Day"}</TableHead>
                <TableHead className="text-start">{isAr ? "الأوردرات" : "Orders"}</TableHead>
                <TableHead className="text-start">{isAr ? "بعمولة / بدون" : "With / without"}</TableHead>
                <TableHead className="text-start">{isAr ? "ملغي" : "Cancelled"}</TableHead>
                <TableHead className="text-start">{isAr ? "العمولة" : "Commission"}</TableHead>
                <TableHead className="text-start">{isAr ? "المطلوب منه للإدارة" : "Due to admin"}</TableHead>
                <TableHead className="text-start">{isAr ? "الحالة" : "Status"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {days.map(d => {
                const isOpen = !!open[d.date];
                return (
                  <Fragment key={d.date}>
                    <TableRow className="cursor-pointer" onClick={() => setOpen(s => ({ ...s, [d.date]: !s[d.date] }))}>
                      <TableCell onClick={e => e.stopPropagation()}>
                        {collectable(d) && (
                          <Checkbox
                            checked={!!picked[d.date]}
                            onCheckedChange={v => setPicked(s => ({ ...s, [d.date]: !!v }))}
                            aria-label={dayLabel(d.date, isAr)}
                          />
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4 ltr:rotate-180" />}
                          {dayLabel(d.date, isAr)}
                        </span>
                      </TableCell>
                      <TableCell>{d.ordersCount}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className="font-medium">{d.withCommissionCount}</span>
                        <span className="text-muted-foreground"> / {d.withoutCommissionCount}</span>
                      </TableCell>
                      <TableCell>{d.cancelledCount || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{m(d.commission)}</TableCell>
                      <TableCell className="whitespace-nowrap font-semibold">
                        {m(d.due)}
                        {d.status === "partial" && (
                          <div className="text-[11px] font-normal text-amber-700 dark:text-amber-300">
                            {isAr ? `الباقي ${m(d.remaining)}` : `Remaining ${m(d.remaining)}`}
                          </div>
                        )}
                      </TableCell>
                      <TableCell onClick={e => e.stopPropagation()}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className={statusTone[d.status]}>
                            {dayStatusLabel(d.status, isAr)}
                          </Badge>
                          {(d.status === "collected" || d.status === "partial") && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              title={isAr ? "إلغاء التحصيل" : "Undo collection"}
                              onClick={() => setUndoDay(d)}
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                        {d.collectedAt && (
                          <div className="pt-0.5 text-[11px] text-muted-foreground">
                            {new Date(d.collectedAt).toLocaleString(isAr ? "ar-EG" : "en-GB", {
                              timeZone: "Africa/Cairo",
                              dateStyle: "medium",
                              timeStyle: "short"
                            })}
                            {d.collectedBy ? ` · ${d.collectedBy}` : ""}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell colSpan={8} className="p-2">
                          <DayOrders orders={ordersByDay[d.date] ?? []} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        {isAr
          ? `العمولة بتتحسب على الأوردرات المكتملة بس، ومرة واحدة لكل أوردر، واليوم بيقفل 12 بالليل. "المطلوب منه للإدارة" = العمولة ورسوم الخدمة، وفي المطاعم الشريكة الأوردر كله من غير التوصيل، كاش أو أونلاين. التحصيل بيتسجل من ${report?.trackFrom ?? "1 ديسمبر"}، ومش بيغيّر محفظة المندوب.`
          : "Commission counts completed orders only, once each. Collection is a ledger of its own and never changes the driver wallet."}
      </p>

      <Dialog open={confirming} onOpenChange={v => !busy && setConfirming(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isAr ? "تأكيد التحصيل" : "Confirm collection"}</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>
                  {isAr
                    ? `هتسجّل إن ${name ?? "المندوب"} سلّم حساب الأيام دي:`
                    : `Record that ${name ?? "the driver"} handed over these days:`}
                </p>
                <ul className="space-y-1 rounded-md border p-2">
                  {pickedDays.map(d => (
                    <li key={d.date} className="flex justify-between gap-3">
                      <span>{dayLabel(d.date, isAr)}</span>
                      <span className="font-medium text-foreground">{m(d.remaining)}</span>
                    </li>
                  ))}
                </ul>
                <p className="font-semibold text-foreground">
                  {isAr ? "الإجمالي: " : "Total: "}
                  {m(pickedTotal)}
                </p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
              {isAr ? "إلغاء" : "Cancel"}
            </Button>
            <Button onClick={collect} disabled={busy}>
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {isAr ? "أيوه، تم التحصيل" : "Yes, collected"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!undoDay} onOpenChange={v => !busy && !v && setUndoDay(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isAr ? "إلغاء التحصيل" : "Undo collection"}</DialogTitle>
            <DialogDescription>
              {isAr
                ? `يوم ${undoDay ? dayLabel(undoDay.date, isAr) : ""} هيرجع "مستحق" تاني (${m(undoDay?.collected ?? 0)}). استخدمها لو التحصيل اتسجّل بالغلط بس.`
                : "This day goes back to due. Use it only for a mistaken collection."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setUndoDay(null)} disabled={busy}>
              {isAr ? "رجوع" : "Back"}
            </Button>
            <Button variant="destructive" onClick={undo} disabled={busy}>
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {isAr ? "ألغي التحصيل" : "Undo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DayOrders({ orders }: { orders: CommissionOrder[] }) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const m = (n: number) => money(n, isAr);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="text-start">{isAr ? "رقم الأوردر" : "Order"}</TableHead>
          <TableHead className="text-start">{isAr ? "الوقت" : "Time"}</TableHead>
          <TableHead className="text-start">{isAr ? "العميل" : "Customer"}</TableHead>
          <TableHead className="text-start">{isAr ? "المطعم" : "Store"}</TableHead>
          <TableHead className="text-start">{isAr ? "قيمة الأوردر" : "Order value"}</TableHead>
          <TableHead className="text-start">{isAr ? "العمولة" : "Commission"}</TableHead>
          <TableHead className="text-start">{isAr ? "المطلوب منه للإدارة" : "Due to admin"}</TableHead>
          <TableHead className="text-start">{isAr ? "حالة الأوردر" : "Order"}</TableHead>
          <TableHead className="text-start">{isAr ? "حالة العمولة" : "Commission"}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map(o => (
          <TableRow key={o.id}>
            <TableCell>
              <Link href={`/orders/${o.id}`} className="font-medium text-primary hover:underline">
                #{o.id}
              </Link>
            </TableCell>
            <TableCell className="whitespace-nowrap">{timeLabel(o.at, isAr)}</TableCell>
            <TableCell>{o.customer ?? "—"}</TableCell>
            <TableCell>{localName(o.store?.name, locale) || "—"}</TableCell>
            <TableCell className="whitespace-nowrap">
              {o.status === "DELIVERED" ? m(o.total) : "—"}
              {o.status === "DELIVERED" && !o.isCash && <div className="text-[11px] text-muted-foreground">{isAr ? "مدفوع أونلاين" : "Paid online"}</div>}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {o.commission > 0 ? m(o.commission) : <span className="text-muted-foreground">{isAr ? "بدون" : "None"}</span>}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {o.due > 0 ? m(o.due) : "—"}
              {o.isPartnerStore && o.due > 0 && (
                <div className="text-[11px] text-muted-foreground">{isAr ? "مطعم شريك: الأوردر من غير التوصيل" : "Partner: order minus delivery"}</div>
              )}
            </TableCell>
            <TableCell>
              <Badge
                variant="outline"
                className={
                  o.status === "DELIVERED"
                    ? "border-emerald-400 text-emerald-700 dark:text-emerald-300"
                    : "border-red-300 text-red-700 dark:text-red-300"
                }
              >
                {orderStatusLabel(o.status, isAr)}
              </Badge>
            </TableCell>
            <TableCell>
              {o.commissionStatus === "collected" ? (
                <Badge variant="outline" className={statusTone.collected}>{isAr ? "اتحصّلت" : "Collected"}</Badge>
              ) : o.commissionStatus === "due" ? (
                <Badge variant="outline" className={statusTone.due}>{isAr ? "مستحقة" : "Due"}</Badge>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
