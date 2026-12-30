import { afterEach, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import { apiClient } from "@/lib/axios";
import { fetchHelper } from "@/api/fetch";
import { toast } from "sonner";

vi.mock("@/lib/env", () => ({ getEnv: () => "https://example.invalid" }));
vi.mock("@/lib/navigation", () => ({ localizePath: (path: string) => path }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
const original = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = original;
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function failingResponse(status: number, data: unknown) {
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: () => null });
  apiClient.defaults.adapter = async config => {
    throw new AxiosError("Request failed", "ERR_BAD_REQUEST", config, undefined,
      { status, data, config, statusText: "Failed", headers: {} });
  };
}

it("keeps the city setup reason and HTTP status through the dashboard save path", async () => {
  const reason = "أضف حساب إنستا باي لمدينة الملعب من إعدادات دفع الحجز.";
  failingResponse(409, { message: "فشل الحفظ", result: { message: reason } });
  const response = await fetchHelper({
    endPoint: ["bookingPaymentSettings"], method: "POST", silent: true
  });
  expect(response).toMatchObject({ success: false, code: 409, message: reason });
  expect(toast.error).not.toHaveBeenCalled();
  await expect(apiClient.post("/api/booking-operations/53/pitch/31", { op: "create" }))
    .rejects.toMatchObject({ message: reason, response: { status: 409 } });
  expect(toast.error).toHaveBeenCalledOnce();
  expect(toast.error).toHaveBeenCalledWith(reason);
});

it("does not display internal server errors after a bonus settings save", async () => {
  failingResponse(500, { message: "test internal server details" });
  const response = await fetchHelper({
    endPoint: ["loyalty", "loyaltySettings"], method: "PATCH", silent: true
  });
  expect(response.success).toBe(false);
  expect(response.message).toContain("تأكيد الحفظ");
  expect(response.message).not.toContain("internal");
});
