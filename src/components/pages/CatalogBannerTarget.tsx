import { getLocalizedText, type LocalizedText } from "@/pages/dashboard/home-builder/homeBuilderUtils";

type CatalogOption = { id: number; name: string | LocalizedText; active?: boolean; available?: boolean; status?: string };

export function catalogBannerDestination(target: string) {
  const [type, rawId] = target.split(":");
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) return {};
  return type === "category" ? { categoryId: id } : type === "product" ? { serviceId: id } : {};
}

export default function CatalogBannerTarget({
  value, onChange, categories, products,
}: {
  value: string;
  onChange: (value: string) => void;
  categories: CatalogOption[];
  products: CatalogOption[];
}) {
  return (
    <label className="grid gap-1 text-xs font-semibold">
      الوجهة عند الضغط على البانر
      <select className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">صورة فقط</option>
        <optgroup label="الفئات">
          {categories.filter((item) => item.active !== false).map((item) => (
            <option value={`category:${item.id}`} key={item.id}>{getLocalizedText(item.name)}</option>
          ))}
        </optgroup>
        <optgroup label="المنتجات">
          {products.filter((item) => item.available !== false && (!item.status || item.status === "ACTIVE"))
            .map((item) => (
              <option value={`product:${item.id}`} key={item.id}>{getLocalizedText(item.name)}</option>
            ))}
        </optgroup>
      </select>
    </label>
  );
}
