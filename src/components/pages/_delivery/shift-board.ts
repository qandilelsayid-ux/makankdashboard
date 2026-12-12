/**
 * View helpers for the driver shift board. Kept free of React and of the API
 * client so the labels and ordering rules can be tested on their own.
 */

export type ShiftBoardState = "UPCOMING" | "MISSED" | "PENDING" | "ON_TIME" | "LATE" | "ABSENT";

export type ShiftBoardRow = {
  id: number | null;
  scheduleId: number;
  deliveryId: number;
  name: string;
  shiftDate: string;
  startsAt: string;
  endsAt: string;
  checkInAt: string | null;
  arrivalStatus: Exclude<ShiftBoardState, "UPCOMING" | "MISSED">;
  departureStatus: "PENDING" | "NORMAL" | "EARLY" | "UNRECORDED";
  lateMinutes: number;
  connected: boolean;
  state: ShiftBoardState;
  minutesUntilStart: number;
};

export type ShiftBoardReport = {
  now: string;
  cityId: number | null;
  graceMinutes: number;
  horizonHours: number;
  rows: ShiftBoardRow[];
};

export const stateLabel = (state: ShiftBoardState, ar: boolean): string => ({
  UPCOMING: ar ? "لم يبدأ" : "Not started",
  MISSED: ar ? "فات التسجيل" : "Missed check-in",
  PENDING: ar ? "في انتظار الحضور" : "Awaiting check-in",
  ON_TIME: ar ? "حضر في الموعد" : "Checked in on time",
  LATE: ar ? "متأخر" : "Late",
  ABSENT: ar ? "غاب" : "Absent"
})[state];

const STATE_VARIANTS: Record<ShiftBoardState, "success" | "outline" | "destructive" | "muted" | "warning"> = {
  UPCOMING: "outline",
  MISSED: "warning",
  PENDING: "muted",
  ON_TIME: "success",
  LATE: "outline",
  ABSENT: "destructive"
};

export const stateVariant = (state: ShiftBoardState) => STATE_VARIANTS[state];

/**
 * How far the shift start is, in words. Positive is still to come, negative has
 * already started.
 */
export function startDistance(minutes: number, ar: boolean): string {
  const rounded = Math.round(minutes);
  const minutesOnly = Math.abs(rounded);
  const hours = Math.floor(minutesOnly / 60);
  const rest = minutesOnly % 60;
  const span = hours
    ? `${hours}${ar ? "س" : "h"}${rest ? ` ${rest}${ar ? "د" : "m"}` : ""}`
    : `${rest}${ar ? "د" : "m"}`;
  if (rounded > 0) return ar ? `بعد ${span}` : `in ${span}`;
  if (rounded === 0) return ar ? "دلوقتي" : "now";
  return ar ? `بدأ من ${span}` : `started ${span} ago`;
}

/** Counts for the three headline cards, one entry per driver and shift. */
export function boardTotals(rows: ShiftBoardRow[]) {
  const totals = { upcoming: 0, onTime: 0, late: 0, missed: 0, absent: 0 };
  for (const row of rows) {
    if (row.state === "UPCOMING" || row.state === "PENDING") totals.upcoming += 1;
    else if (row.state === "ON_TIME") totals.onTime += 1;
    else if (row.state === "LATE") totals.late += 1;
    else if (row.state === "MISSED") totals.missed += 1;
    else if (row.state === "ABSENT") totals.absent += 1;
  }
  return totals;
}

export type ShiftBoardFailure = { code?: number; message?: string };

/**
 * What the page shows when the board could not be loaded. A failed load is
 * never shown as an empty board: a 403 means the caller has no right to the
 * board, a 404 means the deployed API does not serve this route yet, and
 * anything else keeps the server's own message.
 */
export function failureText(failure: ShiftBoardFailure | null | undefined, ar: boolean): string {
  if (failure?.code === 403) {
    return ar
      ? "مش عندك صلاحية تشوف لوحة الورديات. اللوحة للأدمن الرئيسي أو أدمن المدينة."
      : "You do not have permission for the shift board. It is for the main admin or a city admin.";
  }
  if (failure?.code === 404) {
    return ar
      ? "السيرفر مش شايف المسار ده لسه. الداشبورد أحدث من نسخة الـ API المتشغلة."
      : "The API does not serve this route yet. The dashboard is newer than the deployed API.";
  }
  return failure?.message || (ar ? "تعذر تحميل اللوحة." : "Could not load the board.");
}
