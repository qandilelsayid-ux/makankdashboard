import * as XLSX from "xlsx";

// Shapes of GET /api/statistics/driver-commission (backend:
// statistics/driver-commission-report.ts). Commission = the platform
// commission recorded on a DELIVERED order; cancelled orders count with 0.

export interface CommissionTotals {
  ordersCount: number;
  deliveredCount: number;
  cancelledCount: number;
  withCommissionCount: number;
  withoutCommissionCount: number;
  ordersValue: number;
  commissionOrdersValue: number;
  commission: number;
  serviceFee: number;
  /** What the driver owes the admin (commission + fee; partner: order minus delivery). */
  due: number;
}

export interface DriverCommissionRow extends CommissionTotals {
  deliveryId: number;
  name: string;
  phone: string | null;
  lastOrderAt: string | null;
  /** Collected / still due in the selected period. */
  collected: number;
  remaining: number;
  /** Still to collect from the tracking start until today, whatever the period. */
  outstanding: number;
  rank: number;
}

export type DayStatus = "before" | "none" | "due" | "collected" | "partial";

export interface CommissionDay extends CommissionTotals {
  date: string;
  deliveryId: number;
  status: DayStatus;
  collected: number;
  remaining: number;
  collectedAt: string | null;
  collectedBy: string | null;
}

export interface CommissionOrder {
  id: number;
  day: string;
  at: string;
  status: "DELIVERED" | "CANCELLED" | "REJECTED" | string;
  customer: string | null;
  store: { id: number; name: any } | null;
  total: number;
  shipping: number;
  commission: number;
  serviceFee: number;
  due: number;
  isCash: boolean;
  isPartnerStore: boolean;
  deliveryId: number;
  commissionStatus: "collected" | "due" | null;
}

export interface DriverCommissionReport {
  fromDate: string;
  toDate: string;
  trackFrom: string;
  totals: CommissionTotals & { driversCount: number; collected: number; remaining: number; outstanding: number };
  drivers: DriverCommissionRow[];
  days?: CommissionDay[];
  orders?: CommissionOrder[];
}

export type PeriodKey = "today" | "yesterday" | "week" | "month" | "lastMonth" | "custom";

/** Cairo calendar day "YYYY-MM-DD" (the backend groups days the same way). */
export function cairoDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

function shiftDay(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** From/to days of a quick period. Weeks start on Saturday (Egypt). */
export function periodRange(key: Exclude<PeriodKey, "custom">): { fromDate: string; toDate: string } {
  const today = cairoDay();
  switch (key) {
    case "today":
      return { fromDate: today, toDate: today };
    case "yesterday": {
      const y = shiftDay(today, -1);
      return { fromDate: y, toDate: y };
    }
    case "week": {
      const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
      return { fromDate: shiftDay(today, -((weekday + 1) % 7)), toDate: today };
    }
    case "month":
      return { fromDate: `${today.slice(0, 8)}01`, toDate: today };
    case "lastMonth": {
      const firstThis = `${today.slice(0, 8)}01`;
      const lastPrev = shiftDay(firstThis, -1);
      return { fromDate: `${lastPrev.slice(0, 8)}01`, toDate: lastPrev };
    }
  }
}

export function money(n: number, isAr: boolean) {
  return `${(Number(n) || 0).toLocaleString(isAr ? "ar-EG" : "en-US", { maximumFractionDigits: 2 })} ${isAr ? "ج.م" : "EGP"}`;
}

export function dayLabel(key: string, isAr: boolean) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC"
  });
}

export function timeLabel(at: string, isAr: boolean) {
  return new Date(at).toLocaleTimeString(isAr ? "ar-EG" : "en-GB", {
    timeZone: "Africa/Cairo",
    hour: "numeric",
    minute: "2-digit"
  });
}

export function orderStatusLabel(status: string, isAr: boolean) {
  if (status === "DELIVERED") return isAr ? "مكتمل" : "Completed";
  if (status === "CANCELLED") return isAr ? "ملغي" : "Cancelled";
  if (status === "REJECTED") return isAr ? "مرفوض" : "Rejected";
  return status;
}

export function dayStatusLabel(status: DayStatus, isAr: boolean) {
  switch (status) {
    case "collected":
      return isAr ? "اتحصّل" : "Collected";
    case "partial":
      return isAr ? "اتحصّل جزء (فيه أوردرات بعد التحصيل)" : "Partly collected";
    case "due":
      return isAr ? "مستحق" : "Due";
    case "before":
      return isAr ? "قبل بداية التحصيل" : "Before tracking";
    default:
      return isAr ? "مفيش مطلوب" : "Nothing due";
  }
}

export const localName = (v: any, locale: string) =>
  typeof v === "string" ? v : v?.[locale] ?? v?.ar ?? v?.en ?? "";

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** One .xlsx: the summary per driver, and (for one driver) his days and orders. */
export function exportCommissionExcel(report: DriverCommissionReport, isAr: boolean, driverName?: string) {
  const wb = XLSX.utils.book_new();
  const period = `${report.fromDate} → ${report.toDate}`;
  const driverRows = report.drivers.map(d => [
    d.rank,
    d.name,
    d.phone ?? "",
    d.ordersCount,
    d.deliveredCount,
    d.withCommissionCount,
    d.withoutCommissionCount,
    d.cancelledCount,
    r2(d.ordersValue),
    r2(d.commissionOrdersValue),
    r2(d.commission),
    r2(d.due),
    r2(d.collected),
    r2(d.remaining),
    r2(d.outstanding)
  ]);
  const head = isAr
    ? ["الترتيب", "المندوب", "الموبايل", "كل الأوردرات", "مكتمل", "بعمولة", "بدون عمولة", "ملغي/مرفوض", "قيمة الأوردرات", "قيمة الأوردرات بعمولة", "العمولة", "المطلوب منه للإدارة", "اتحصّل", "الباقي في الفترة", "الباقي عليه لحد النهارده"]
    : ["Rank", "Driver", "Phone", "All orders", "Completed", "With commission", "Without", "Cancelled", "Orders value", "Value with commission", "Commission", "Due to admin", "Collected", "Remaining (period)", "Outstanding now"];
  const t = report.totals;
  const summary = XLSX.utils.aoa_to_sheet([
    [isAr ? "تقرير عمولات المناديب" : "Driver commission report", period],
    [],
    head,
    ...driverRows,
    [],
    [isAr ? "الإجمالي" : "Total", "", "", t.ordersCount, t.deliveredCount, t.withCommissionCount, t.withoutCommissionCount, t.cancelledCount, r2(t.ordersValue), r2(t.commissionOrdersValue), r2(t.commission), r2(t.due), r2(t.collected), r2(t.remaining), r2(t.outstanding)]
  ]);
  XLSX.utils.book_append_sheet(wb, summary, isAr ? "المناديب" : "Drivers");

  if (report.days?.length) {
    const days = XLSX.utils.aoa_to_sheet([
      isAr
        ? ["اليوم", "كل الأوردرات", "مكتمل", "بعمولة", "بدون عمولة", "ملغي/مرفوض", "قيمة الأوردرات", "العمولة", "المطلوب منه للإدارة", "اتحصّل", "الباقي", "الحالة", "تاريخ التحصيل"]
        : ["Day", "All orders", "Completed", "With commission", "Without", "Cancelled", "Orders value", "Commission", "Due to admin", "Collected", "Remaining", "Status", "Collected at"],
      ...report.days.map(d => [d.date, d.ordersCount, d.deliveredCount, d.withCommissionCount, d.withoutCommissionCount, d.cancelledCount, r2(d.ordersValue), r2(d.commission), r2(d.due), r2(d.collected), r2(d.remaining), dayStatusLabel(d.status, isAr), d.collectedAt ? new Date(d.collectedAt).toLocaleString(isAr ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo" }) : ""])
    ]);
    XLSX.utils.book_append_sheet(wb, days, isAr ? "يوم بيوم" : "By day");
  }
  if (report.orders?.length) {
    const orders = XLSX.utils.aoa_to_sheet([
      isAr
        ? ["رقم الأوردر", "اليوم", "الوقت", "العميل", "المطعم", "قيمة الأوردر", "العمولة", "المطلوب منه للإدارة", "الدفع", "حالة الأوردر", "حالة العمولة"]
        : ["Order", "Day", "Time", "Customer", "Store", "Order value", "Commission", "Due to admin", "Payment", "Order status", "Commission status"],
      ...report.orders.map(o => [
        o.id,
        o.day,
        timeLabel(o.at, isAr),
        o.customer ?? "",
        localName(o.store?.name, isAr ? "ar" : "en"),
        r2(o.total),
        r2(o.commission),
        r2(o.due),
        o.isCash ? (isAr ? "كاش" : "Cash") : isAr ? "أونلاين" : "Online",
        orderStatusLabel(o.status, isAr),
        o.commissionStatus === "collected" ? (isAr ? "اتحصّلت" : "Collected") : o.commissionStatus === "due" ? (isAr ? "مستحقة" : "Due") : ""
      ])
    ]);
    XLSX.utils.book_append_sheet(wb, orders, isAr ? "الأوردرات" : "Orders");
  }
  const who = driverName ? `_${driverName.replace(/[\\/:*?"<>|\s]+/g, "_")}` : "";
  XLSX.writeFile(wb, `عمولات_المناديب${who}_${report.fromDate}_${report.toDate}.xlsx`);
}

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** Opens a clean printable page (no sidebar / buttons) and prints it. */
export function printCommissionReport(report: DriverCommissionReport, isAr: boolean, driverName?: string) {
  const m = (n: number) => money(n, isAr);
  const t = report.totals;
  const table = (head: string[], rows: (string | number)[][]) =>
    `<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows
      .map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  const sections: string[] = [];
  if (!driverName) {
    sections.push(
      table(
        isAr
          ? ["#", "المندوب", "كل الأوردرات", "بعمولة", "بدون عمولة", "ملغي", "العمولة", "المطلوب منه", "اتحصّل", "الباقي"]
          : ["#", "Driver", "Orders", "With commission", "Without", "Cancelled", "Commission", "Due", "Collected", "Remaining"],
        report.drivers.map(d => [d.rank, d.name, d.ordersCount, d.withCommissionCount, d.withoutCommissionCount, d.cancelledCount, m(d.commission), m(d.due), m(d.collected), m(d.remaining)])
      )
    );
  }
  if (report.days?.length) {
    sections.push(
      `<h2>${isAr ? "يوم بيوم" : "By day"}</h2>` +
        table(
          isAr ? ["اليوم", "الأوردرات", "بعمولة", "بدون عمولة", "ملغي", "العمولة", "المطلوب منه للإدارة", "الحالة"] : ["Day", "Orders", "With", "Without", "Cancelled", "Commission", "Due to admin", "Status"],
          report.days.map(d => [dayLabel(d.date, isAr), d.ordersCount, d.withCommissionCount, d.withoutCommissionCount, d.cancelledCount, m(d.commission), m(d.due), dayStatusLabel(d.status, isAr)])
        )
    );
  }
  if (report.orders?.length) {
    sections.push(
      `<h2>${isAr ? "الأوردرات" : "Orders"}</h2>` +
        table(
          isAr ? ["الأوردر", "اليوم", "الوقت", "العميل", "القيمة", "العمولة", "المطلوب منه للإدارة", "الحالة"] : ["Order", "Day", "Time", "Customer", "Value", "Commission", "Due to admin", "Status"],
          report.orders.map(o => [`#${o.id}`, o.day, timeLabel(o.at, isAr), o.customer ?? "", m(o.total), m(o.commission), m(o.due), orderStatusLabel(o.status, isAr)])
        )
    );
  }
  const title = isAr ? "تقرير عمولات المناديب" : "Driver commission report";
  const html = `<!DOCTYPE html><html dir="${isAr ? "rtl" : "ltr"}" lang="${isAr ? "ar" : "en"}"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:system-ui,Tahoma,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0}h2{font-size:15px;margin:20px 0 8px}
.meta{color:#555;margin:4px 0 14px}.cards{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}.card{border:1px solid #ccc;border-radius:8px;padding:8px 12px}
.card b{display:block;font-size:16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ccc;padding:5px 6px;text-align:start}th{background:#f2f2f2}</style></head>
<body><h1>${esc(title)}${driverName ? ` — ${esc(driverName)}` : ""}</h1><div class="meta">${esc(report.fromDate)} → ${esc(report.toDate)}</div>
<div class="cards"><div class="card">${isAr ? "العمولة" : "Commission"}<b>${esc(m(t.commission))}</b></div>
<div class="card">${isAr ? "أوردرات بعمولة" : "With commission"}<b>${t.withCommissionCount}</b></div>
<div class="card">${isAr ? "بدون عمولة" : "Without"}<b>${t.withoutCommissionCount}</b></div>
<div class="card">${isAr ? "ملغي" : "Cancelled"}<b>${t.cancelledCount}</b></div>
<div class="card">${isAr ? "المطلوب للإدارة" : "Due to admin"}<b>${esc(m(t.due))}</b></div>
<div class="card">${isAr ? "اتحصّل" : "Collected"}<b>${esc(m(t.collected))}</b></div>
<div class="card">${isAr ? "الباقي" : "Remaining"}<b>${esc(m(t.remaining))}</b></div></div>
${sections.join("")}</body></html>`;
  const w = window.open("", "_blank", "width=1000,height=800");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}
