import { describe, expect, it } from "vitest";
import { attachNotificationImage, notificationImageError } from "@/components/pages/_notifications/notificationImage";

describe("notification image uploads", () => {
  it("keeps the file and attachment flag in the outgoing multipart request", async () => {
    const file = new File(["picture"], "photo.png", { type: "image/png" });
    const data = new FormData();
    data.set("title", "عرض");
    expect(notificationImageError(file)).toBe("");
    attachNotificationImage(data, file);
    const sent = await new Request("https://example.com", { method: "POST", body: data }).formData();
    expect(sent.get("title")).toBe("عرض");
    expect(sent.get("imageAttached")).toBe("true");
    expect(await (sent.get("image") as File).text()).toBe("picture");
  });

  it("flags unsupported, empty and oversized files", () => {
    expect(notificationImageError(new File(["x"], "x.svg", { type: "image/svg+xml" }))).not.toBe("");
    expect(notificationImageError(new File([], "x.jpg", { type: "image/jpeg" }))).not.toBe("");
    expect(notificationImageError({ type: "image/webp", size: 10 * 1024 * 1024 + 1 } as File)).not.toBe("");
  });
});
