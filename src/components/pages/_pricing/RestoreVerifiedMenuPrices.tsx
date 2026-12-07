import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocale } from "@/lib/i18n";
import { useState } from "react";
import { toast } from "sonner";
import { localText, money, STORE_PRICING_CHANGED } from "./pricing-utils";

type PriceEntry = { kind: string; id: number; originalPrice: number };
type PreviewEntry = PriceEntry & {
  currentPrice: number;
  name: Parameters<typeof localText>[0];
  blocked: boolean;
};

function readPrices(csv: string): PriceEntry[] {
  return csv.trim().split(/\r?\n/).filter(line => line.trim()).flatMap((line, index) => {
    const [kind, rawId, rawPrice, ...extra] = line.split(",").map(field => field.trim());
    if (index === 0 && kind === "kind" && rawId === "id" && rawPrice === "originalPrice") return [];
    if (extra.length || !["product", "size", "addon"].includes(kind) ||
        !/^\d+$/.test(rawId ?? "") || !/^\d+(\.\d{1,2})?$/.test(rawPrice ?? "")) {
      throw new Error(String(index + 1));
    }
    return [{ kind, id: Number(rawId), originalPrice: Number(rawPrice) }];
  });
}

export function RestoreVerifiedMenuPrices({ storeId }: { storeId: number }) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<PreviewEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const changes = preview.filter(row => row.currentPrice !== row.originalPrice);

  const request = async (apply: boolean) => {
    let rows: (PriceEntry | PreviewEntry)[];
    try {
      rows = apply ? preview : readPrices(csv);
    } catch (error) {
      toast.error(isAr ? `راجع تنسيق السطر ${(error as Error).message}` : `Check the format of row ${(error as Error).message}`);
      return;
    }
    if (!source.trim() || !rows.length || rows.length > 500) {
      toast.error(isAr ? "اكتب مرجع الأسعار وأدخل من 1 إلى 500 سطر" : "Enter the source and 1 to 500 rows");
      return;
    }
    setBusy(true);
    try {
      const res = await fetchHelper({
        endPoint: ["stores", storeId, "storePricingRestoreMenu"],
        method: "POST",
        body: {
          source: source.trim(),
          apply,
          rows: rows.map(row => ({
            kind: row.kind, id: row.id, originalPrice: row.originalPrice,
            ...(apply && "currentPrice" in row ? { currentPrice: row.currentPrice } : {})
          }))
        }
      });
      if (!res?.success) {
        toast.error(res?.result?.message ?? (isAr ? "تعذر استرجاع الأسعار" : "Could not restore prices"));
      } else if (apply) {
        toast.success(isAr ? `اترجع ${res.data.updated} سعر` : `${res.data.updated} prices restored`);
        window.dispatchEvent(new Event(STORE_PRICING_CHANGED));
        setOpen(false);
        setPreview([]);
        setSource("");
        setCsv("");
      } else {
        setPreview(res.data.rows);
      }
    } catch {
      toast.error(isAr ? "تعذر الاتصال بالخادم" : "Could not reach the server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">{isAr ? "استرجاع أسعار قديمة من مرجع" : "Restore verified menu prices"}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isAr ? "استرجاع أسعار المنيو من مرجع" : "Restore menu prices from a source"}</DialogTitle>
          <DialogDescription>
            {isAr
              ? "انسخ الأسعار من منيو معتمد أو سجل قديم. راجع السعر الحالي والسعر الأصلي قبل الحفظ."
              : "Use an original menu or a verified price history. Review the current and original price before saving."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="verified-menu-source">{isAr ? "مرجع الأسعار" : "Price source"}</Label>
          <Input id="verified-menu-source" maxLength={200} disabled={busy} value={source}
            onChange={event => { setSource(event.target.value); setPreview([]); }} />
          <Label htmlFor="verified-menu-prices">{isAr ? "بيانات CSV بالنوع والمعرّف والسعر الأصلي" : "CSV rows with kind, ID, and original price"}</Label>
          <Textarea id="verified-menu-prices" dir="ltr" rows={5} disabled={busy} value={csv}
            placeholder={"kind,id,originalPrice\nproduct,123,100\nsize,456,125\naddon,789,10"}
            onChange={event => { setCsv(event.target.value); setPreview([]); }} />
        </div>
        {preview.length > 0 && (
          <ul className="max-h-64 divide-y overflow-y-auto rounded-md border px-3 text-sm">
            {preview.map(row => (
              <li key={`${row.kind}:${row.id}`} className="flex flex-wrap justify-between gap-x-3 py-2">
                <span>{localText(row.name, locale)} <bdi>#{row.id}</bdi></span>
                <span>
                  {money(row.currentPrice, isAr)} → {money(row.originalPrice, isAr)}
                  {row.blocked && <span className="ms-2 text-destructive">{isAr ? "عليه خصم" : "Has a discount"}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => request(false)}>{isAr ? "معاينة" : "Preview"}</Button>
          <Button disabled={busy || !changes.length || changes.some(row => row.blocked)} onClick={() => request(true)}>
            {isAr ? `حفظ الأسعار (${changes.length})` : `Restore prices (${changes.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
