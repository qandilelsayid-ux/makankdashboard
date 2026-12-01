import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/axios";
import { useLocale } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, GripVertical, ListOrdered, Loader2 } from "lucide-react";

type Item = { id: number; name: any; image?: string | null; price?: number; sortOrder?: number };

const nameOf = (n: any, locale: string) => (typeof n === "string" ? n : n?.[locale] ?? n?.ar ?? n?.en ?? "");

/**
 * Order a category's products the way customers see them in the app: drag a
 * row (or use the arrows), then save.
 */
export default function ReorderProductsDialog({ storeId, categoryId }: { storeId: number; categoryId: number }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      // All products of this category (limit -1 = no paging), admin order first.
      const res = await apiClient.get("/api/services", {
        params: { storeId, categoryId, limit: -1 },
        headers: { islocalized: "false" },
      });
      const list: Item[] = res?.data?.data ?? [];
      setItems(
        [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id)
      );
      setDirty(false);
    } catch {
      toast.error(ar ? "تعذّر تحميل المنتجات" : "Could not load products");
    } finally {
      setLoading(false);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((prev) => {
      const next = [...prev];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiClient.patch("/api/services/reorder", { storeId, categoryId, ids: items.map((i) => i.id) });
      toast.success(ar ? "اتحفظ الترتيب، والأبلكيشن هيعرضه كده" : "Order saved");
      setOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل حفظ الترتيب" : "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setOpen(true);
          load();
        }}
        className="gap-2"
      >
        <ListOrdered className="h-4 w-4" /> {ar ? "ترتيب المنتجات" : "Reorder products"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{ar ? "ترتيب المنتجات في القسم" : "Order products in this category"}</DialogTitle>
            <DialogDescription className="pt-1 text-sm">
              {ar ? "اسحب المنتج لفوق أو لتحت، أو استخدم الأسهم. أول منتج هو اللي يظهر الأول للعميل." : "Drag a product, or use the arrows. The first one shows first in the app."}
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : !items.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{ar ? "مفيش منتجات في القسم ده" : "No products"}</p>
          ) : (
            <ol className="max-h-[55vh] space-y-1.5 overflow-y-auto pe-1">
              {items.map((it, i) => (
                <li
                  key={it.id}
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== i) {
                      move(dragIndex, i);
                      setDragIndex(i);
                    }
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`flex items-center gap-2 rounded-lg border bg-card p-2 ${dragIndex === i ? "opacity-60 ring-2 ring-primary" : ""}`}
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted-foreground" />
                  <span className="w-6 shrink-0 text-center text-xs font-bold text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{nameOf(it.name, locale) || `#${it.id}`}</span>
                  {it.price != null && <span className="shrink-0 text-xs text-muted-foreground">{it.price} {ar ? "ج" : "EGP"}</span>}
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={ar ? "لفوق" : "Up"}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={i === items.length - 1} onClick={() => move(i, i + 1)} aria-label={ar ? "لتحت" : "Down"}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ol>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>{ar ? "إلغاء" : "Cancel"}</Button>
            <Button onClick={save} disabled={saving || !dirty || !items.length}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? "احفظ الترتيب" : "Save order"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
