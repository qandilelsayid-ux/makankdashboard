"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import CatalogImageField from "./CatalogImageField";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";

type TargetType = "category" | "product";
type BadgeConfig = {
  enabled: boolean;
  targetType?: TargetType;
  targetId?: number;
  text?: string;
  image?: string;
};
type CatalogItem = {
  id: number;
  name?: string | { ar?: string; en?: string };
  active?: boolean;
  status?: string;
  available?: boolean;
  stockQuantity?: number;
  Children?: CatalogItem[];
};

export default function CatalogFloatingBadgeForm({
  catalog,
  storeId,
  categories,
  products,
  loadingTargets,
}: {
  catalog: "mart" | "kiosk";
  storeId: number;
  categories: CatalogItem[];
  products: CatalogItem[];
  loadingTargets: boolean;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const fieldId = useId();
  const queryClient = useQueryClient();
  const queryKey = ["catalog-floating-badge", catalog, storeId];
  const endPoint = (catalog + "/admin/floating-badge/" + storeId) as any;
  const [draft, setDraft] = useState<BadgeConfig>();
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const load = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetchHelper<BadgeConfig>({ endPoint });
      if (!response.success || !response.data) throw new Error(response.message);
      return response.data;
    },
  });
  const save = useMutation({
    mutationFn: async (config: BadgeConfig) => {
      const response = await fetchHelper<BadgeConfig>({ endPoint, method: "PATCH", body: config });
      if (!response.success || !response.data) throw new Error(response.message);
      return response.data;
    },
    onSuccess: (config) => {
      queryClient.setQueryData(queryKey, config);
      setDraft(undefined);
      toast.success(isAr ? "تم حفظ إعدادات الدايرة" : "Floating badge saved");
    },
    onError: (error) => {
      toast.error(error.message || (isAr ? "تعذّر حفظ الإعدادات" : "Could not save settings"));
    },
  });
  const config = draft ?? load.data;
  const type = config?.targetType ?? "category";
  const name = (item: CatalogItem) => typeof item.name === "string"
    ? item.name
    : item.name?.[isAr ? "ar" : "en"] || item.name?.[isAr ? "en" : "ar"] || "#" + item.id;
  const choices = type === "category"
    ? categories.filter((item) => item.active !== false).flatMap((item) => [
        { id: item.id, label: name(item) },
        ...(item.Children ?? []).filter((child) => child.active !== false)
          .map((child) => ({ id: child.id, label: name(item) + " / " + name(child) })),
      ])
    : products.filter((item) => (!item.status || item.status === "ACTIVE") &&
        item.available !== false && (catalog !== "mart" || Number(item.stockQuantity) > 0))
        .map((item) => ({ id: item.id, label: name(item) }));
  const selected = choices.some((item) => item.id === config?.targetId);
  const searchKey = search.trim().toLowerCase();
  const visibleChoices = choices.filter((item) =>
    item.id === config?.targetId || item.label.toLowerCase().includes(searchKey) || String(item.id).includes(searchKey),
  );
  const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isAr ? "الدايرة الدوّارة" : "Floating badge"}</CardTitle>
      </CardHeader>
      <CardContent>
        {load.isPending ? (
          <p role="status">{isAr ? "جاري تحميل الإعدادات…" : "Loading settings…"}</p>
        ) : !config ? (
          <Button variant="outline" onClick={() => load.refetch()}>
            {isAr ? "تعذّر تحميل الإعدادات. حاول تاني" : "Could not load settings. Try again"}
          </Button>
        ) : (
          <form onSubmit={(event) => {
            event.preventDefault();
            if (uploading || save.isPending || (config.enabled && !selected)) return;
            save.mutate(config);
          }}>
            <fieldset className="max-w-xl space-y-4" disabled={save.isPending}>
              <div className="flex items-center gap-3">
                <Switch
                  id={fieldId + "-enabled"}
                  checked={config.enabled}
                  onCheckedChange={(enabled) => setDraft({ ...config, enabled })}
                />
                <Label htmlFor={fieldId + "-enabled"}>
                  {isAr ? "إظهار الدايرة في التطبيق" : "Show badge in the app"}
                </Label>
              </div>
              <div className="grid gap-2">
                <Label htmlFor={fieldId + "-type"}>{isAr ? "الدايرة تفتح إيه؟" : "Open"}</Label>
                <select id={fieldId + "-type"} className={selectClass} value={type} onChange={(event) => {
                  setSearch("");
                  setDraft({ ...config, targetType: event.target.value as TargetType, targetId: undefined, text: "", image: "" });
                }}>
                  <option value="category">{isAr ? "قسم" : "Category"}</option>
                  <option value="product">{isAr ? "منتج" : "Product"}</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label={isAr ? "ابحث في الكتالوج" : "Search catalog"}
                  placeholder={isAr ? "ابحث بالاسم أو الرقم" : "Search by name or ID"}
                />
                <Label htmlFor={fieldId + "-target"}>
                  {type === "category" ? (isAr ? "القسم" : "Category") : (isAr ? "المنتج" : "Product")}
                </Label>
                <select
                  id={fieldId + "-target"}
                  className={selectClass}
                  value={config.targetId ?? ""}
                  disabled={loadingTargets}
                  onChange={(event) => setDraft({
                    ...config,
                    targetType: type,
                    targetId: Number(event.target.value) || undefined,
                    text: "",
                    image: "",
                  })}
                >
                  <option value="">
                    {loadingTargets ? (isAr ? "جاري التحميل…" : "Loading…") : (isAr ? "اختار من الكتالوج" : "Choose from the catalog")}
                  </option>
                  {config.targetId && !selected && (
                    <option value={config.targetId} disabled>
                      {isAr ? "الاختيار المحفوظ غير متاح" : "Saved target is unavailable"}
                    </option>
                  )}
                  {visibleChoices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor={fieldId + "-text"}>{isAr ? "نص الدايرة (اختياري)" : "Badge text (optional)"}</Label>
                <Input id={fieldId + "-text"} maxLength={40} value={config.text ?? ""}
                  onChange={(event) => setDraft({ ...config, text: event.target.value })} />
              </div>
              <div className="grid gap-2">
                <CatalogImageField catalog={catalog} label={isAr ? "صورة الدايرة (اختياري)" : "Badge image (optional)"}
                  value={config.image ?? ""} onUploadingChange={setUploading}
                  onChange={(image) => setDraft({ ...config, image })} />
                <p className="text-sm text-muted-foreground">
                  {isAr ? "لو سيبته فاضي هتظهر صورة القسم أو المنتج." : "Leave blank to use the category or product image."}
                </p>
              </div>
              <Button type="submit" disabled={uploading || !draft || (config.enabled && (!selected || loadingTargets))}>
                {isAr ? "حفظ" : "Save"}
              </Button>
            </fieldset>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
