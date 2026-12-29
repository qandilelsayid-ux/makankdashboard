import { expect, it } from "vitest";
import { cupRequest } from "./cupForm";

function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ title: " رمضان ", fee: "٠", limit: "٨", contract: "on", ...values }))
    data.set(key, value);
  return data;
}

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
