import { expect, it } from "vitest";
import { requestError } from "./requestError";

const failed = (status: number, data: unknown) => ({ config: { method: "post" }, response: { status, data } });
it("shows a specific reason instead of a generic save failure", () => {
  const message = "فعّل حساب إنستا باي لمدينة الملعب من إعدادات دفع الحجز.";
  expect(requestError(failed(409, { message: "فشل الحفظ", result: { message } }))).toBe(message);
  expect(requestError({ code: 409, result: { message: "response." + message } })).toBe(message);
  expect(requestError(failed(400, { message: { ar: "راجع الملعب", en: "Check the pitch" } }), "en")).toBe("Check the pitch");
});
it("explains all distinct invalid fields", () => {
  expect(requestError(failed(422, { errors: { name: ["الاسم مطلوب", "الاسم مطلوب"], number: "walletNumber must be a string" } })))
    .toBe("الاسم مطلوب\nراجع حقل رقم أو عنوان التحويل.");
  expect(requestError(failed(400, { message: ["اختر المدينة", "أضف صورة"] }))).toContain("أضف صورة");
});
it("avoids raw exceptions and warns before repeating a write", () => {
  expect(requestError(failed(500, { message: "sensitive info" }))).toContain("قبل إعادة المحاولة");
  expect(requestError(failed(409, { message: "Prisma error" }))).not.toContain("Prisma");
  expect(requestError(failed(403, {}))).toContain("صلاحيات");
  expect(requestError({ config: { method: "POST" }, code: "ERR_NETWORK" })).toContain("تحقق من اتصال الإنترنت");
  expect(requestError(failed(413, "<html>"))).toContain("أصغر");
});
