import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { getLocalizedText, moveArrayItem, type LocalizedText } from "@/pages/dashboard/home-builder/homeBuilderUtils";

type Product = { id: number; name: string | LocalizedText; status?: string };
type Shelf = {
  id: number;
  title: LocalizedText;
  order: number;
  active: boolean;
  Items?: { serviceId: number; Service?: Product }[];
};
type Draft = Pick<Shelf, "id" | "title" | "order" | "active"> & { productIds: number[] };

export default function CatalogSectionsPanel({
  catalog, storeId, products,
}: {
  catalog: "mart" | "kiosk";
  storeId: number;
  products: Product[];
}) {
  const locale = useLocale();
  const ar = locale === "ar";
  const queryClient = useQueryClient();
  const queryKey = ["catalog-sections", catalog, storeId];
  const [draft, setDraft] = useState<Draft>();
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<Shelf>();
  const [saveError, setSaveError] = useState("");
  const sections = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await fetchHelper<Shelf[]>({ endPoint: `${catalog}/admin/sections/${storeId}` as any });
      if (!res.success || !Array.isArray(res.data)) throw new Error(res.message);
      return res.data;
    },
  });
  const save = useMutation({
    mutationFn: async (shelf: Draft) => {
      const arTitle = shelf.title.ar?.trim() || shelf.title.en?.trim() || "";
      const enTitle = shelf.title.en?.trim() || arTitle;
      const body = {
        ...(shelf.id ? {} : { storeId }),
        title: { ar: arTitle, en: enTitle },
        order: shelf.order,
        active: shelf.active,
        serviceIds: shelf.productIds,
      };
      const res = await fetchHelper({
        endPoint: `${catalog}/admin/section${shelf.id ? `/${shelf.id}` : ""}` as any,
        method: shelf.id ? "PATCH" : "POST",
        body,
      });
      if (!res.success || !res.data?.id) throw new Error(res.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      setDraft(undefined);
      toast.success(ar ? "تم حفظ الرف" : "Shelf saved");
    },
    onError: (error) => setSaveError(error.message || (ar ? "تعذّر الحفظ" : "Could not save the shelf")),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetchHelper({ endPoint: `${catalog}/admin/section/${id}` as any, method: "DELETE" });
      if (!res.success) throw new Error(res.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      setDeleting(undefined);
      toast.success(ar ? "تم حذف الرف" : "Shelf removed");
    },
    onError: (error) => toast.error(error.message || (ar ? "تعذّر الحذف" : "Could not remove the shelf")),
  });
  const edit = (shelf?: Shelf) => {
    setSearch("");
    setSaveError("");
    setDraft(shelf ? {
      id: shelf.id, title: shelf.title, active: shelf.active, order: shelf.order,
      productIds: (shelf.Items ?? []).map(({ serviceId }) => serviceId),
    } : { id: 0, title: { ar: "", en: "" }, active: true, order: (sections.data?.length ?? 0) + 1, productIds: [] });
  };
  const productName = (id: number) =>
    getLocalizedText(products.find((item) => item.id === id)?.name, locale) ||
    getLocalizedText(sections.data?.find((shelf) => shelf.id === draft?.id)?.Items?.find((item) => item.serviceId === id)?.Service?.name, locale) ||
    `#${id}`;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{ar ? "رفوف المنتجات" : "Product shelves"}</CardTitle>
        <Button onClick={() => edit()} disabled={!sections.data}>{ar ? "إضافة رف" : "Add shelf"}</Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {sections.isPending && <p role="status">{ar ? "جاري تحميل الرفوف…" : "Loading shelves…"}</p>}
        {sections.isError && <Button variant="outline" onClick={() => sections.refetch()}>
          {ar ? "تعذّر تحميل الرفوف. حاول تاني" : "Could not load shelves. Try again"}
        </Button>}
        {sections.data?.length === 0 && <p className="text-sm text-muted-foreground">{ar ? "لسه مفيش رفوف." : "No shelves yet."}</p>}
        {sections.data?.map((shelf) => (
          <div key={shelf.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
            <div>
              <p className="font-medium">{getLocalizedText(shelf.title, locale)}</p>
              <p className="text-sm text-muted-foreground">
                {shelf.active && shelf.Items?.length ? (ar ? "ظاهر" : "Visible") : (ar ? "مخفي" : "Hidden")}
                {" · "}{shelf.Items?.length ?? 0} {ar ? "منتج" : "products"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => edit(shelf)}>{ar ? "تعديل" : "Edit"}</Button>
              <Button variant="ghost" className="text-destructive" onClick={() => setDeleting(shelf)}>{ar ? "حذف" : "Remove"}</Button>
            </div>
          </div>
        ))}
      </CardContent>
      <Dialog open={!!draft} onOpenChange={(open) => !open && !save.isPending && setDraft(undefined)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{draft?.id ? (ar ? "تعديل الرف" : "Edit shelf") : (ar ? "إضافة رف" : "Add shelf")}</DialogTitle></DialogHeader>
          {draft && <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (save.isPending) return;
            if (!(draft.title.ar?.trim() || draft.title.en?.trim())) {
              setSaveError(ar ? "اكتب عنوان الرف." : "Enter a shelf title.");
              return;
            }
            if (draft.active && !draft.productIds.length) {
              setSaveError(ar ? "اختار منتج واحد على الأقل عشان الرف يظهر." : "Pick at least one product to show this shelf.");
              return;
            }
            setSaveError("");
            save.mutate(draft);
          }}>
            <fieldset className="space-y-3" disabled={save.isPending}>
              <div className="grid grid-cols-2 gap-2">
                {(["ar", "en"] as const).map((language) => (
                  <Label key={language} className="space-y-1.5">
                    <span>{language === "ar" ? (ar ? "العنوان بالعربي" : "Arabic title") : (ar ? "العنوان بالإنجليزي" : "English title")}</span>
                    <Input value={draft.title[language] ?? ""} onChange={(event) => setDraft({ ...draft, title: { ...draft.title, [language]: event.target.value } })} />
                  </Label>
                ))}
              </div>
              <div className="flex items-end gap-4">
                <Label className="space-y-1.5"><span>{ar ? "الترتيب" : "Order"}</span>
                  <Input type="number" min={0} step={1} value={draft.order} onChange={(event) => setDraft({ ...draft, order: Number(event.target.value) })} />
                </Label>
                <Label className="mb-2 flex items-center gap-2">
                  <Switch checked={draft.active} onCheckedChange={(active) => setDraft({ ...draft, active })} />
                  {ar ? "إظهار الرف" : "Show shelf"}
                </Label>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {draft.productIds.map((id, index) => (
                  <div className="flex items-center justify-between gap-2 rounded border px-2" key={id}>
                    <span className="truncate text-sm">{productName(id)}</span>
                    <div className="flex shrink-0">
                      <Button type="button" variant="ghost" size="sm" disabled={index === 0} aria-label={ar ? "لأعلى" : "Move up"}
                        onClick={() => setDraft({ ...draft, productIds: moveArrayItem(draft.productIds, index, -1) })}>↑</Button>
                      <Button type="button" variant="ghost" size="sm" disabled={index === draft.productIds.length - 1} aria-label={ar ? "لأسفل" : "Move down"}
                        onClick={() => setDraft({ ...draft, productIds: moveArrayItem(draft.productIds, index, 1) })}>↓</Button>
                      <Button type="button" variant="ghost" size="sm" className="text-destructive"
                        onClick={() => setDraft({ ...draft, productIds: draft.productIds.filter((item) => item !== id) })}>{ar ? "إزالة" : "Remove"}</Button>
                    </div>
                  </div>
                ))}
              </div>
              <Input aria-label={ar ? "ابحث عن منتج" : "Find a product"} placeholder={ar ? "ابحث عن منتج لإضافته" : "Find a product to add"}
                value={search} onChange={(event) => setSearch(event.target.value)} />
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {products.filter((product) => !draft.productIds.includes(product.id) &&
                  (!product.status || product.status === "ACTIVE") &&
                  `${productName(product.id)} ${product.id}`.toLowerCase().includes(search.trim().toLowerCase()))
                  .slice(0, 40).map((product) => (
                    <Button type="button" key={product.id} variant="outline" className="w-full justify-start"
                      onClick={() => setDraft({ ...draft, productIds: [...draft.productIds, product.id] })}>
                      + {productName(product.id)}
                    </Button>
                  ))}
              </div>
            </fieldset>
            {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
            <DialogFooter><Button type="submit" disabled={save.isPending}>{ar ? "حفظ الرف" : "Save shelf"}</Button></DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!deleting} onOpenChange={(open) => !open && !remove.isPending && setDeleting(undefined)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ar ? "حذف الرف؟" : "Remove this shelf?"}</DialogTitle></DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(undefined)}>{ar ? "إلغاء" : "Cancel"}</Button>
            <Button variant="destructive" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting.id)}>{ar ? "حذف الرف" : "Remove shelf"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
