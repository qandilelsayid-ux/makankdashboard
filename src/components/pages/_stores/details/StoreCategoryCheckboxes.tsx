import { fetchHelper } from "@/api/fetch";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/lib/i18n";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface CategoryRow {
  id: number;
  name: Record<string, string> | string;
}

interface StoreCategoryCheckboxesProps {
  storeId: number;
  value: number[];
  onChange: (ids: number[]) => void;
}

// Every category of the store laid out as checkboxes, so several can be
// ticked at once without opening a dropdown and scrolling.
export function StoreCategoryCheckboxes({ storeId, value, onChange }: StoreCategoryCheckboxesProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const text = (v: unknown) =>
    typeof v === "string" ? v : (v as any)?.[locale] ?? (v as any)?.ar ?? (v as any)?.en ?? "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      // The API caps a page, so read page after page until all are loaded.
      const all: CategoryRow[] = [];
      for (let page = 1; page <= 20; page++) {
        const res = await fetchHelper({
          endPoint: ["storeCategories"],
          params: { storeId, page, limit: 50 },
          isLocalized: false
        });
        const rows: CategoryRow[] = Array.isArray(res.data)
          ? (res.data as CategoryRow[])
          : Array.isArray((res.data as any)?.data)
            ? (res.data as any).data
            : [];
        all.push(...rows);
        const total = Number((res as any).total ?? 0);
        if (!res.success || rows.length === 0 || (total && all.length >= total) || rows.length < 25) break;
      }
      const unique = [...new Map(all.map(c => [c.id, c])).values()];
      if (!cancelled) {
        setCategories(unique);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter(c => text(c.name).toLowerCase().includes(term) || String(c.id) === term);
  }, [categories, search]);

  const selected = new Set(value);
  const allShownSelected = shown.length > 0 && shown.every(c => selected.has(c.id));

  const toggle = (id: number, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onChange([...next]);
  };

  const toggleAllShown = () => {
    const next = new Set(selected);
    shown.forEach(c => (allShownSelected ? next.delete(c.id) : next.add(c.id)));
    onChange([...next]);
  };

  if (loading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }

  if (categories.length === 0) {
    return <p className="text-xs text-muted-foreground">{isAr ? "مفيش فئات للمتجر ده" : "This store has no categories"}</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {categories.length > 12 && (
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={isAr ? "دوّر على فئة..." : "Find a category..."}
            className="h-8 text-xs"
          />
        )}
        <button
          type="button"
          onClick={toggleAllShown}
          className="shrink-0 rounded-md border px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          {allShownSelected ? (isAr ? "إلغاء الكل" : "Clear all") : isAr ? "اختار الكل" : "Select all"}
        </button>
        <span className="shrink-0 text-xs text-muted-foreground">
          {isAr ? `${value.length} مختارة` : `${value.length} selected`}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {shown.map(c => (
          <label
            key={c.id}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-sm ${
              selected.has(c.id) ? "border-primary bg-primary/5" : ""
            }`}
          >
            <Checkbox checked={selected.has(c.id)} onCheckedChange={v => toggle(c.id, v === true)} />
            <span className="truncate">{text(c.name)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
