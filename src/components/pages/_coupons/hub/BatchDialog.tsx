import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/axios";
import { toast } from "sonner";
import { Download, Loader2, Printer } from "lucide-react";
import { discountText, downloadCodesCsv, fmtDate, printCodes } from "./coupon-utils";

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/**
 * Generate many different single-use codes for printed cards. Every code is
 * hidden (not in the app) and works once, for one customer.
 */
export function BatchDialog({
  open,
  onOpenChange,
  locale,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  locale: string;
  onCreated?: () => void;
}) {
  const ar = locale === "ar";
  const [title, setTitle] = useState("");
  const [prefix, setPrefix] = useState("MK");
  const [count, setCount] = useState("100");
  const [discountType, setDiscountType] = useState<"AMOUNT" | "PERCENTAGE">("AMOUNT");
  const [value, setValue] = useState("");
  const [cap, setCap] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(inDays(30));
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ batchCode: string; codes: string[] } | null>(null);

  const reset = () => {
    setResult(null);
    setTitle("");
    setValue("");
    setCap("");
    setMinOrder("");
  };

  const discountLabel = discountText(
    { discountType, discountValue: Number(value) || 0, maxDiscountValue: Number(cap) || 0 },
    ar
  );

  const submit = async () => {
    if (!title.trim()) return toast.error(ar ? "اكتب اسم الحملة" : "Enter a campaign name");
    if (!(Number(value) > 0)) return toast.error(ar ? "اكتب قيمة الخصم" : "Enter the discount");
    if (!(Number(count) >= 1 && Number(count) <= 2000)) return toast.error(ar ? "عدد الأكواد من 1 لـ 2000" : "Count must be 1–2000");
    setSaving(true);
    try {
      const res = await apiClient.post("/api/coupons/batches", {
        title: { ar: title.trim(), en: title.trim() },
        prefix,
        count: Number(count),
        discountType,
        discountValue: Number(value),
        ...(discountType === "PERCENTAGE" && Number(cap) > 0 ? { maxDiscountValue: Number(cap) } : {}),
        minOrderAmount: Number(minOrder) || 0,
        startDate: new Date(`${start}T00:00:00`).toISOString(),
        endDate: new Date(`${end}T23:59:00`).toISOString(),
      });
      const data = res?.data?.data ?? res?.data;
      setResult({ batchCode: data.batchCode, codes: data.codes ?? [] });
      toast.success(ar ? `اتولّد ${data.count} كود` : `${data.count} codes generated`);
      onCreated?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل توليد الأكواد" : "Failed to generate codes"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{ar ? "أكواد مطبوعة (كارت لكل عميل)" : "Printed codes (one per card)"}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed pt-1">
            {ar
              ? "بيتولّد كود مختلف لكل كارت. كل كود مخفي (مش بيظهر في الأبلكيشن) وبيشتغل مرة واحدة بس لعميل واحد، وبعدها يخلص."
              : "A different code per card. Each code is hidden (not in the app) and works once, for one customer."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-center dark:bg-emerald-950/30">
              <p className="text-2xl font-extrabold">{result.codes.length}</p>
              <p className="text-sm text-muted-foreground">{ar ? "كود جاهز للطباعة" : "codes ready to print"}</p>
              <p className="mt-1 font-mono text-xs" dir="ltr">{result.batchCode}</p>
            </div>
            <div className="max-h-32 overflow-y-auto rounded-lg bg-muted/40 p-2 font-mono text-xs leading-6" dir="ltr">
              {result.codes.slice(0, 30).join("  ·  ")}
              {result.codes.length > 30 ? "  …" : ""}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  printCodes({
                    title,
                    discount: discountLabel,
                    until: fmtDate(`${end}T23:59:00`, locale),
                    minOrder: Number(minOrder) || 0,
                    codes: result.codes,
                  })
                }
              >
                <Printer className="me-2 h-4 w-4" /> {ar ? "طباعة الكروت" : "Print cards"}
              </Button>
              <Button variant="outline" onClick={() => downloadCodesCsv(result.batchCode, result.codes.map((code) => ({ code })), title)}>
                <Download className="me-2 h-4 w-4" /> {ar ? "تنزيل Excel" : "Download Excel"}
              </Button>
            </div>
            <Button className="w-full" onClick={() => { reset(); onOpenChange(false); }}>
              {ar ? "تمام" : "Done"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-1.5">
              <Label>{ar ? "اسم الحملة (بيتطبع على الكارت)" : "Campaign name (printed on the card)"}</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={ar ? "مثال: خصم افتتاح المحلة" : "e.g. Opening discount"} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{ar ? "عدد الكروت" : "How many cards"}</Label>
                <Input type="number" min={1} max={2000} value={count} onChange={(e) => setCount(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>{ar ? "بداية الكود" : "Code prefix"}</Label>
                <Input
                  dir="ltr"
                  value={prefix}
                  maxLength={8}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                />
                <p className="text-[11px] text-muted-foreground" dir="ltr">{prefix || "MK"}7QF3KD</p>
              </div>
            </div>
            <DiscountFields
              ar={ar}
              discountType={discountType}
              setDiscountType={setDiscountType}
              value={value}
              setValue={setValue}
              cap={cap}
              setCap={setCap}
            />
            <div className="grid gap-1.5">
              <Label>{ar ? "أقل قيمة طلب (اختياري)" : "Minimum order (optional)"}</Label>
              <Input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="0" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{ar ? "يبدأ" : "From"}</Label>
                <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label>{ar ? "ينتهي" : "Until"}</Label>
                <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
              </div>
            </div>
            <Button className="w-full" onClick={submit} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? `ولّد ${Number(count) || 0} كود` : `Generate ${Number(count) || 0} codes`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Amount / percentage switch + value (+ cap for percentage). */
export function DiscountFields({
  ar,
  discountType,
  setDiscountType,
  value,
  setValue,
  cap,
  setCap,
}: {
  ar: boolean;
  discountType: "AMOUNT" | "PERCENTAGE";
  setDiscountType?: (v: "AMOUNT" | "PERCENTAGE") => void;
  value: string;
  setValue: (v: string) => void;
  cap: string;
  setCap: (v: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <Label>{ar ? "الخصم" : "Discount"}{!setDiscountType && " (%)"}</Label>
      <div className="flex gap-2">
        {setDiscountType && <div className="inline-flex shrink-0 rounded-lg border p-0.5">
          {(["AMOUNT", "PERCENTAGE"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDiscountType(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                discountType === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {t === "AMOUNT" ? (ar ? "مبلغ (ج)" : "Amount") : ar ? "نسبة (%)" : "Percent"}
            </button>
          ))}
        </div>}
        <Input
          type="number"
          min={1}
          max={discountType === "PERCENTAGE" ? 100 : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={discountType === "PERCENTAGE" ? (ar ? "مثال: 15" : "e.g. 15") : ar ? "مثال: 20" : "e.g. 20"}
        />
      </div>
      {discountType === "PERCENTAGE" && (
        <Input
          type="number"
          min={0}
          value={cap}
          onChange={(e) => setCap(e.target.value)}
          placeholder={ar ? "أقصى خصم بالجنيه (اختياري)" : "Max discount in EGP (optional)"}
        />
      )}
    </div>
  );
}
