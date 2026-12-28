import { describe, expect, it } from "vitest";
import { courierEstimate } from "./courierEstimate";

describe("private courier delivery time", () => {
  it("accepts Arabic and Latin digits and single times", () => {
    expect(courierEstimate(" ٣٠ ", "٤٥")).toEqual({ minMinutes: 30, maxMinutes: 45 });
    expect(courierEstimate("25", "")).toEqual({ minMinutes: 25, maxMinutes: 25 });
    expect(courierEstimate("۱", "1440")).toEqual({ minMinutes: 1, maxMinutes: 1440 });
  });

  it.each([["", "30"], ["0", ""], ["45", "40"], ["-3", ""], ["1.5", ""], ["30", "1441"], ["1e2", ""]])(
    "rejects an invalid range %s to %s", (from, to) => expect(courierEstimate(from, to)).toBeNull(),
  );
});
