// The API may return a translated sentence, field errors or a nested result.
// Only render message fields, never stringify the whole response.
function reasons(value: unknown, ar: boolean, depth = 0): string[] {
  if (!value || depth > 4) return [];
  const next = (v: unknown) => reasons(v, ar, depth + 1);
  if (Array.isArray(value)) return value.flatMap(next);
  if (typeof value === "object") {
    const v = value as Record<string, unknown>;
    const fields = v.errors && typeof v.errors === "object" ? Object.values(v.errors) : v.errors;
    for (const candidate of [v.result, fields, v[ar ? "ar" : "en"], v.message, v.error]) {
      const detail = next(candidate);
      if (detail.length) return detail;
    }
    return [];
  }
  if (typeof value !== "string") return [];
  const text = value.trim().replace(/^response\./, "");
  if (!text || text.length > 450 || /[<>]|prisma|SQLSTATE|stack trace|\bat .*:\d+:\d+|exception|\[object Object\]|^P\d{4}\b/i.test(text)) return [];
  if (/^(فشل الحفظ|حدث خطأ أثناء الحفظ|حدث خطأ|save failed|failed to save|something went wrong|bad request|not found|unauthorized|forbidden|conflict|internal server error|network error|request failed.*|error|validation failed)[.!؟]?$/i.test(text)) return [];
  if (ar) {
    const field = /^(walletNumber|walletType|accountName|cityId|teamLimit|feeCents|title)\b/.exec(text)?.[1];
    if (field) {
      const labels: Record<string, string> = {
        walletNumber: "رقم أو عنوان التحويل", walletType: "وسيلة الدفع", accountName: "اسم المستفيد",
        cityId: "المدينة", teamLimit: "عدد الفرق", feeCents: "رسوم الاشتراك", title: "اسم البطولة"
      };
      return ["راجع حقل " + labels[field] + "."];
    }
  }
  return [text];
}

export function requestError(error: any, locale = "ar") {
  const ar = locale !== "en";
  const status = error?.response?.status ?? error?.code;
  const writing = /^(post|patch|put|delete)$/i.test(error?.config?.method ?? "");
  const copy = (arabic: string, english: string) => ar ? arabic : english;
  const uncertain = copy("تعذّر تأكيد الحفظ. حدّث القائمة وتأكد من النتيجة قبل إعادة المحاولة.",
    "Could not confirm the save. Refresh the list and check before retrying.");
  if (status >= 500) return writing ? uncertain : copy("الخدمة غير متاحة مؤقتًا. حاول بعد قليل.", "Service unavailable. Try again shortly.");
  if (status === 401) return copy("راجع بيانات الدخول وسجّل الدخول مرة أخرى.", "Check your sign-in details and sign in again.");
  if (status === "ERR_NETWORK" || status === "ECONNABORTED" || status === "ETIMEDOUT")
    return copy("تحقق من اتصال الإنترنت. ", "Check your connection. ") + (writing ? uncertain : copy("ثم أعد التحميل.", "Then reload."));
  const detail = reasons(error?.response?.data ?? error, ar);
  if (detail.length) return [...new Set(detail)].slice(0, 3).join("\n");
  switch (status) {
    case 403: return copy("راجع صلاحيات الحساب والمدينة المختارة.", "Check your permissions and selected city.");
    case 404: return copy("العنصر غير متاح. راجع المدينة وحدّث القائمة.", "Item unavailable. Check the city and refresh.");
    case 409: return copy("تغيّرت البيانات أو سُجّلت من قبل. حدّث القائمة وراجعها.", "Data changed or already exists. Refresh and check.");
    case 413: return copy("حجم الملف كبير. اختر ملفًا أصغر.", "Select a smaller file.");
    case 429: return copy("محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.", "Wait a moment before trying again.");
    case 400:
    case 422: return copy("راجع الحقول المطلوبة والقيم المدخلة ثم حاول مرة أخرى.", "Check required fields and values, then try again.");
    default: return writing ? uncertain : copy("تعذّر إتمام الطلب. حدّث الصفحة وحاول مرة أخرى.", "Refresh the page and try again.");
  }
}
