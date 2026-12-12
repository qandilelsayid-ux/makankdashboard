import { describe, expect, it } from "vitest";
import { boardTotals, failureText, startDistance, stateLabel, stateVariant, type ShiftBoardRow } from "@/components/pages/_delivery/shift-board";

const row = (state: ShiftBoardRow["state"], extra: Partial<ShiftBoardRow> = {}): ShiftBoardRow => ({
  id: 1,
  scheduleId: 10,
  deliveryId: 5,
  name: "مندوب",
  shiftDate: "2026-12-12",
  startsAt: "2026-12-12T16:00:00.000Z",
  endsAt: "2026-12-13T00:00:00.000Z",
  checkInAt: null,
  arrivalStatus: "PENDING",
  departureStatus: "PENDING",
  lateMinutes: 0,
  connected: false,
  state,
  minutesUntilStart: 0,
  ...extra
});

describe("startDistance", () => {
  it("counts down to an upcoming shift", () => {
    expect(startDistance(90, false)).toBe("in 1h 30m");
    expect(startDistance(45, true)).toBe("بعد 45د");
  });
  it("says now at zero", () => {
    expect(startDistance(0, false)).toBe("now");
  });
  it("counts up once the shift has started", () => {
    expect(startDistance(-35, false)).toBe("started 35m ago");
    expect(startDistance(-120, true)).toBe("بدأ من 2س");
  });
});

describe("stateLabel and stateVariant", () => {
  it("keeps an upcoming shift distinct from an absent one", () => {
    expect(stateLabel("UPCOMING", false)).toBe("Not started");
    expect(stateLabel("ABSENT", false)).toBe("Absent");
    expect(stateVariant("UPCOMING")).toBe("outline");
    expect(stateVariant("ABSENT")).toBe("destructive");
    expect(stateVariant("ON_TIME")).toBe("success");
  });
  it("keeps a missed check-in on an open shift apart from a day's absence, in both languages", () => {
    expect(stateLabel("MISSED", false)).toBe("Missed check-in");
    expect(stateLabel("MISSED", true)).toBe("فات التسجيل");
    expect(stateLabel("MISSED", false)).not.toBe(stateLabel("ABSENT", false));
    expect(stateLabel("MISSED", true)).not.toBe(stateLabel("ABSENT", true));
    expect(stateVariant("MISSED")).toBe("warning");
    expect(stateVariant("MISSED")).not.toBe(stateVariant("ABSENT"));
  });
});

describe("boardTotals", () => {
  it("counts not-started and awaiting check-in together, and keeps late and absent apart", () => {
    const totals = boardTotals([
      row("UPCOMING"),
      row("PENDING"),
      row("ON_TIME"),
      row("LATE", { lateMinutes: 12 }),
      row("ABSENT")
    ]);
    expect(totals).toEqual({ upcoming: 2, onTime: 1, late: 1, missed: 0, absent: 1 });
  });
  it("counts a missed check-in on an open shift without adding to today's absences", () => {
    const totals = boardTotals([row("MISSED"), row("MISSED"), row("ABSENT")]);
    expect(totals.missed).toBe(2);
    expect(totals.absent).toBe(1);
  });
});

describe("failureText", () => {
  it("tells a permission failure apart from an empty board", () => {
    expect(failureText({ code: 403, message: "Forbidden resource" }, false))
      .toContain("do not have permission");
    expect(failureText({ code: 403, message: "Forbidden resource" }, true))
      .toContain("مش عندك صلاحية");
  });
  it("says the API is older than the dashboard when the route is missing", () => {
    expect(failureText({ code: 404, message: "Cannot GET /api/driver-attendance/board" }, false))
      .toContain("does not serve this route yet");
    expect(failureText({ code: 404, message: "Cannot GET" }, true))
      .toContain("السيرفر مش شايف المسار");
  });
  it("keeps the server message for any other failure", () => {
    expect(failureText({ code: 500, message: "Internal server error" }, false)).toBe("Internal server error");
  });
  it("falls back to a plain message when there is none", () => {
    expect(failureText(null, false)).toBe("Could not load the board.");
    expect(failureText({}, true)).toBe("تعذر تحميل اللوحة.");
  });
});
