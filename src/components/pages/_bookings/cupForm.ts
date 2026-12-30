function digits(value: FormDataEntryValue | null) {
  return String(value ?? "").trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[٫,]/g, ".");
}

export const formats = [
  { value: "MANUAL", title: "جدول يدوي", hint: "تختار الفريقين والموعد لكل مباراة." },
  { value: "GROUPS", title: "مجموعات ثم خروج المغلوب", hint: "يتأهل أول فريقين من كل مجموعة للدور التالي." },
  { value: "KNOCKOUT", title: "خروج المغلوب", hint: "الفائز يتأهل للدور التالي مباشرة." },
];

export function groupOptions(count: string) {
  const teams = Number(digits(count));
  if (!Number.isInteger(teams) || teams > 128) return [];
  return [2, 4, 8, 16, 32]
    .filter(n => teams % n === 0 && teams / n >= 3 && teams / n <= 8)
    .map(groups => ({ groups, perGroup: teams / groups }));
}

export function cupRequest(data: FormData, format: string) {
  const title = String(data.get("title") ?? "").trim();
  const prize = String(data.get("prize") ?? "").trim() || "بدون جوائز";
  const count = digits(data.get("limit"));
  const teamLimit = Number(count);
  const groupCount = format === "GROUPS" ? Number(digits(data.get("groups"))) : 0;
  const fee = digits(data.get("fee"));
  if (!title || title.length > 90) throw new Error("اكتب اسم البطولة من حرف إلى ٩٠ حرفًا");
  if (prize.length > 90) throw new Error("وصف الجوائز لا يتجاوز ٩٠ حرفًا");
  if (!/^\d+$/.test(count) || teamLimit < 2 || teamLimit > 128)
    throw new Error("عدد الفرق من ٢ إلى ١٢٨ فريقًا");
  if (!formats.some(f => f.value === format)) throw new Error("اختر نظام البطولة");
  if (format === "GROUPS" && !groupOptions(count).some(g => g.groups === groupCount))
    throw new Error("وزّع الفرق بالتساوي، من ٣ إلى ٨ فرق في كل مجموعة");
  if (!/^\d+(?:\.\d{1,2})?$/.test(fee) || Number(fee) > 1_000_000)
    throw new Error("اكتب قيمة الاشتراك بالجنيه حتى خانتين عشريتين، أو صفر للبطولة المجانية");
  if (!data.has("contract")) throw new Error("أكّد التعاقد مع الملعب قبل إنشاء البطولة");
  return { op: "create", format, title, prize, teamLimit, groupCount, feeCents: Math.round(Number(fee) * 100) };
}
