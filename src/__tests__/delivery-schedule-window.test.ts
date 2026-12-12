import { describe, expect, it } from "vitest";
import { overnightRefusal, runsPastMidnight, timeSchema } from "@/components/pages/_delivery/delivery-schedule-window";

describe("runsPastMidnight", () => {
  it("reads an end before the start as one shift past midnight", () => {
    expect(runsPastMidnight("16:00", "04:00")).toBe(true);
    expect(runsPastMidnight("22:30", "00:15")).toBe(true);
  });
  it("leaves a same-day shift alone", () => {
    expect(runsPastMidnight("09:00", "17:00")).toBe(false);
    expect(runsPastMidnight("00:00", "23:59")).toBe(false);
  });
  it("says no when a time is still empty", () => {
    expect(runsPastMidnight("", "04:00")).toBe(false);
    expect(runsPastMidnight("16:00", "")).toBe(false);
  });
});

describe("timeSchema", () => {
  it("lets an overnight window through so the server can decide", () => {
    expect(timeSchema.safeParse({ openingTime: "16:00", closingTime: "04:00" }).success).toBe(true);
  });
  it("accepts a normal same-day window", () => {
    expect(timeSchema.safeParse({ openingTime: "09:00", closingTime: "17:00" }).success).toBe(true);
  });
  it("refuses an empty window, the one case the client can settle alone", () => {
    const equal = timeSchema.safeParse({ openingTime: "09:00", closingTime: "09:00" });
    expect(equal.success).toBe(false);
    if (!equal.success) {
      expect(equal.error.issues[0].path).toEqual(["closingTime"]);
      expect(equal.error.issues[0].message).toBe("وقت النهاية لازم يختلف عن وقت البداية");
    }
  });
  it("still requires both times", () => {
    expect(timeSchema.safeParse({ openingTime: "", closingTime: "17:00" }).success).toBe(false);
    expect(timeSchema.safeParse({ openingTime: "09:00", closingTime: "" }).success).toBe(false);
  });
});

describe("overnightRefusal", () => {
  const legacy = "Invalid schedule. Closing time must be after opening time";
  it("explains an older server's refusal of an overnight window in Arabic", () => {
    const text = overnightRefusal(legacy, "16:00", "04:00");
    expect(text).toContain("ما اتحفظتش");
    expect(text).toContain("لازم السيرفر يتحدّث");
  });
  it("leaves a refusal about anything else to the server's own words", () => {
    expect(overnightRefusal(legacy, "09:00", "17:00")).toBeNull();
    expect(overnightRefusal("time is overlapping with another schedule", "16:00", "04:00")).toBeNull();
    expect(overnightRefusal(null, "16:00", "04:00")).toBeNull();
    expect(overnightRefusal("", "16:00", "04:00")).toBeNull();
  });
});
