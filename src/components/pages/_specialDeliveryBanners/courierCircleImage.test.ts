import { describe, expect, it } from "vitest";
import { circleImageForm, circleImageError } from "./courierCircleImage";

describe("private courier circle image", () => {
  it("submits one file and only the selected city's circle, without the old link", () => {
    const image = new File(["photo"], "شعار.png", { type: "image/png" });
    const form = circleImageForm(53, {
      text: "عرض",
      enabled: true,
      branchId: 15,
      image: "https://example.com/old.jpg",
    }, image);
    expect(form.get("cityId")).toBe("53");
    expect(form.getAll("image")).toEqual([image]);
    expect(JSON.parse(String(form.get("circle")))).toEqual({
      text: "عرض", enabled: true, branchId: 15, image: "",
    });
    expect(form.has("cards")).toBe(false);
    expect(form.has("deliveryEstimate")).toBe(false);
  });

  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s", (type) => {
    expect(circleImageError(new File(["image"], "logo", { type }), true)).toBeNull();
  });

  it("rejects empty, unsupported or oversized files before sending", () => {
    expect(circleImageError(new File([], "logo.png", { type: "image/png" }), true)).toBeTruthy();
    expect(circleImageError(new File(["x"], "logo", { type: "image/svg+xml" }), false)).toBeTruthy();
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "logo.jpg", { type: "image/jpeg" });
    expect(circleImageError(file, true)).toContain("٥");
  });
});
