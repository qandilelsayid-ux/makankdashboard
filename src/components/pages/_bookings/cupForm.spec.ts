import { expect, it } from "vitest";
import { cupRequest, groupOptions } from "./cupForm";

function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ title: " رمضان ", fee: "٠", limit: "٨", contract: "on", ...values }))
    data.set(key, value);
  return data;
}

it("shows only valid group sizes with Arabic or Latin numbers", () => {
  expect(groupOptions("٨")).toEqual([{ groups: 2, perGroup: 4 }]);
  expect(groupOptions("16")).toEqual([{ groups: 2, perGroup: 8 }, { groups: 4, perGroup: 4 }]);
  expect(groupOptions("7")).toEqual([]);
  expect(groupOptions("256")).toEqual([]);
  expect(() => cupRequest(form(), "INVALID")).toThrow(/نظام/);
});

it("submits a 30-team manual Ramadan tournament with the team fee in piastres", () => {
  expect(cupRequest(form({ limit: "٣٠", fee: "١٠٠٠", prize: "٥٠٠٠٠ جنيه" }), "MANUAL"))
    .toMatchObject({ title: "رمضان", teamLimit: 30, groupCount: 0, feeCents: 100000, prize: "٥٠٠٠٠ جنيه" });
});

it("sends a free eight-team tournament without a prize", () => {
  expect(cupRequest(form(), "MANUAL")).toEqual({
    op: "create", format: "MANUAL", title: "رمضان", prize: "بدون جوائز", teamLimit: 8, groupCount: 0, feeCents: 0,
  });
});
it("checks each required detail and converts Arabic decimal fees to piastres", () => {
  const missing = form();
  missing.delete("contract");
  expect(() => cupRequest(missing, "MANUAL")).toThrow(/التعاقد/);
  expect(() => cupRequest(form({ title: " " }), "MANUAL")).toThrow(/اسم البطولة/);
  expect(() => cupRequest(form({ fee: "-1" }), "MANUAL")).toThrow(/الاشتراك/);
  expect(() => cupRequest(form({ groups: "4" }), "GROUPS")).toThrow(/بالتساوي/);
  expect(cupRequest(form({ groups: "2", fee: "٢٥٫٥٠" }), "GROUPS")).toMatchObject({
    feeCents: 2550, groupCount: 2, teamLimit: 8,
  });
});
