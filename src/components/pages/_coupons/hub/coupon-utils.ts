// Shared helpers for the coupons hub, wizard and print batches.

export type CouponRow = {
  id: number;
  title: any;
  code: string;
  type: "ALL_USERS" | "ALL_STORES" | "FIRST_ORDER" | "USER_WISE" | "STORE_WISE";
  discountType: "AMOUNT" | "PERCENTAGE";
  discountValue: number;
  maxDiscountValue: number;
  minOrderAmount: number;
  maxUsage: number;
  usageCount: number;
  startDate: string;
  endDate: string;
  active: boolean;
  expired: boolean;
  isHidden: boolean;
  batchCode?: string | null;
  CouponZones?: { zoneId: number; Zone?: { name: any } }[];
};

export type CouponState = "ACTIVE" | "USED_UP" | "EXPIRED" | "INACTIVE" | "SCHEDULED";

export const textOf = (v: any, locale = "ar"): string =>
  typeof v === "string" ? v : v?.[locale] ?? v?.ar ?? v?.en ?? "";

export function couponState(c: Pick<CouponRow, "active" | "startDate" | "endDate" | "usageCount" | "maxUsage">): CouponState {
  const now = Date.now();
  if (new Date(c.endDate).getTime() <= now) return "EXPIRED";
  if (c.usageCount >= c.maxUsage) return "USED_UP";
  if (!c.active) return "INACTIVE";
  if (new Date(c.startDate).getTime() > now) return "SCHEDULED";
  return "ACTIVE";
}

export const STATE_LABEL: Record<CouponState, { ar: string; en: string; cls: string }> = {
  ACTIVE: { ar: "شغّال", en: "Active", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" },
  SCHEDULED: { ar: "لسه ما بدأش", en: "Not started", cls: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300" },
  USED_UP: { ar: "خلص", en: "Used up", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
  EXPIRED: { ar: "انتهى", en: "Ended", cls: "bg-muted text-muted-foreground" },
  INACTIVE: { ar: "موقوف", en: "Off", cls: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300" },
};

export const TYPE_LABEL: Record<CouponRow["type"], { ar: string; en: string }> = {
  ALL_USERS: { ar: "لكل العملاء", en: "Everyone" },
  ALL_STORES: { ar: "كل المطاعم", en: "All stores" },
  FIRST_ORDER: { ar: "أول طلب", en: "First order" },
  USER_WISE: { ar: "لعملاء معيّنين", en: "Chosen customers" },
  STORE_WISE: { ar: "لمطاعم معيّنة", en: "Chosen stores" },
};

export function discountText(
  c: Pick<CouponRow, "discountType" | "discountValue" | "maxDiscountValue">,
  ar = true
): string {
  if (c.discountType === "PERCENTAGE") {
    const cap = c.maxDiscountValue > 0 && c.maxDiscountValue < 1_000_000 ? c.maxDiscountValue : 0;
    return ar
      ? `${c.discountValue}%${cap ? ` (بحد أقصى ${cap} ج)` : ""}`
      : `${c.discountValue}%${cap ? ` (max ${cap} EGP)` : ""}`;
  }
  return ar ? `${c.discountValue} ج` : `${c.discountValue} EGP`;
}

export const fmtDate = (d: string | Date | null | undefined, locale = "ar") =>
  d ? new Date(d).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-";

/** Random readable code: no 0/O/1/I/L. */
export function randomCode(prefix = "", len = 6) {
  const a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = prefix.toUpperCase().replace(/[^A-Z0-9]/g, "");
  for (let i = 0; i < len; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

/** Download codes as a CSV that opens in Excel (UTF-8 BOM for Arabic). */
export function downloadCodesCsv(fileName: string, rows: { code: string; used?: boolean }[], title = "") {
  const lines = ["﻿#,code,used" + (title ? ",title" : "")];
  rows.forEach((r, i) => {
    lines.push(`${i + 1},${r.code},${r.used ? "yes" : "no"}${title ? `,"${title.replace(/"/g, '""')}"` : ""}`);
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string);

/** Printable cards (A4, 3 per row): title, discount, code, validity. */
export function printCodes(opts: {
  title: string;
  discount: string;
  until: string;
  minOrder?: number;
  codes: string[];
}) {
  // Printed from a hidden frame in this page: no pop-up to be blocked.
  document.getElementById("coupon-print-frame")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "coupon-print-frame";
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", width: "0", height: "0", border: "0", right: "0", bottom: "0" });
  document.body.appendChild(frame);
  const w = frame.contentWindow;
  if (!w) return false;
  const cards = opts.codes
    .map(
      (code) => `<div class="card">
        <div class="t">${esc(opts.title)}</div>
        <div class="d">${esc(opts.discount)}</div>
        <div class="c">${esc(code)}</div>
        <div class="s">اكتب الكود في تطبيق مكانك عند الدفع${opts.minOrder ? ` — لطلب من ${opts.minOrder} ج` : ""}</div>
        <div class="s">صالح حتى ${esc(opts.until)} · مرة واحدة</div>
      </div>`
    )
    .join("");
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(opts.title)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    body { font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
    .card { border: 1.5px dashed #999; border-radius: 10px; padding: 5mm 4mm; text-align: center; break-inside: avoid; }
    .t { font-size: 12px; font-weight: 700; color: #333; }
    .d { font-size: 20px; font-weight: 800; color: #e85d04; margin: 2mm 0; }
    .c { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 18px; font-weight: 800; letter-spacing: 2px; background: #f4f4f4; border-radius: 6px; padding: 2mm; direction: ltr; }
    .s { font-size: 10px; color: #555; margin-top: 1.5mm; }
  </style></head><body><div class="grid">${cards}</div>
</body></html>`);
  w.document.close();
  setTimeout(() => {
    w.focus();
    w.print();
  }, 300);
  return true;
}
