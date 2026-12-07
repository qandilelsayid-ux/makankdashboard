// Search text folding shared by every list search in the dashboard. It matches
// the backend's store search: أ/إ/آ = ا, ة = ه, ى/ئ = ي, ؤ = و, harakat and
// tatweel ignored, English case ignored. So "الاسناوى" finds "الأسناوي".
export function normalizeSearch(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when any of the texts contains the search term (any part, any spelling). */
export function matchesSearch(term: string, ...texts: unknown[]): boolean {
  const needle = normalizeSearch(term);
  if (!needle) return true;
  return texts.some(text => {
    if (text && typeof text === "object") {
      return Object.values(text as Record<string, unknown>).some(v => normalizeSearch(v).includes(needle));
    }
    return normalizeSearch(text).includes(needle);
  });
}
