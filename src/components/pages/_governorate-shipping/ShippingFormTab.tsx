import { fetchHelper } from "@/api/fetch";
import CatalogImageField from "@/components/pages/CatalogImageField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import type { ShippingType } from "./types";

const endpoint = ["governorateShipping", "govShippingAdmin", "govShippingForm"] as const;
const fieldTypes = { TEXT: "نص قصير", PARAGRAPH: "نص طويل", NUMBER: "رقم", SELECT: "قائمة اختيارات", CHECKBOX: "مربع تأكيد" };
const paymentLabels = { CASH_ON_PICKUP: "كاش عند استلام الطرد", CASH_ON_DELIVERY: "كاش عند تسليم الطرد" };
type PaymentType = keyof typeof paymentLabels;
type Entry = { id: string; enabled: boolean };
type Banner = Entry & { image: string; title: string; description: string };
type Field = Entry & {
  type: keyof typeof fieldTypes; label: string; labelEn: string; hint: string;
  required: boolean; showToDriver: boolean; options: string[];
};
type ShippingForm = {
  cityId: number; shippingType: ShippingType; instructions: string; banners: Banner[]; fields: Field[];
  weightMode: "MANUAL" | "LIST"; weightRequired: boolean; weightsKg: number[];
  showNotes: boolean; paymentTypes: PaymentType[];
};

const selectClass = "h-10 rounded-md border border-input bg-background px-3 text-sm";

function EntryActions({ index, last, move, remove }: {
  index: number; last: boolean; move: (delta: -1 | 1) => void; remove: () => void;
}) {
  return <div className="flex gap-2">
    <Button type="button" size="sm" variant="outline" disabled={index === 0} aria-label="تحريك لأعلى" onClick={() => move(-1)}>↑</Button>
    <Button type="button" size="sm" variant="outline" disabled={last} aria-label="تحريك لأسفل" onClick={() => move(1)}>↓</Button>
    <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={remove}>إزالة</Button>
  </div>;
}

function moveEntry<T>(items: T[], index: number, delta: number) {
  const next = [...items];
  [next[index], next[index + delta]] = [next[index + delta], next[index]];
  return next;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm"><Switch checked={checked} onCheckedChange={onChange} />{label}</label>;
}

export function ShippingFormTab({ cityId }: { cityId: number | null }) {
  const [type, setType] = useState<ShippingType>("GOVERNORATE");
  if (!cityId) return <p className="rounded-lg border p-4">اختار مدينة عشان تعدّل صفحة الشحن بتاعتها.</p>;
  return <Card dir="rtl">
    <CardHeader className="flex flex-wrap items-start justify-between gap-3 sm:flex-row sm:items-center">
      <CardTitle>بيلدر صفحة الشحن</CardTitle>
      <label className="flex items-center gap-2 text-sm">نوع الشحن
        <select className={selectClass} value={type} onChange={(e) => setType(e.target.value as ShippingType)}>
          <option value="GOVERNORATE">المحافظات</option><option value="VILLAGE">القرى</option>
        </select>
      </label>
    </CardHeader>
    <CardContent><ShippingFormEditor key={`${cityId}:${type}`} cityId={cityId} type={type} /></CardContent>
  </Card>;
}

function ShippingFormEditor({ cityId, type }: { cityId: number; type: ShippingType }) {
  const cache = useQueryClient();
  const queryKey = ["shipping-form", cityId, type];
  const [draft, setDraft] = useState<ShippingForm>();
  const [uploading, setUploading] = useState(0);
  const [weight, setWeight] = useState("");
  const [tab, setTab] = useState<"banners" | "fields" | "options">("banners");
  const config = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await fetchHelper<ShippingForm>({ endPoint: [...endpoint], params: { cityId, shippingType: type } });
      if (!res.success || res.data?.cityId !== cityId || res.data?.shippingType !== type) {
        throw new Error(res.message || "تعذّر تحميل إعدادات المدينة");
      }
      return res.data;
    },
  });
  const save = useMutation({
    mutationFn: async (body: ShippingForm) => {
      const res = await fetchHelper<ShippingForm>({ endPoint: [...endpoint], method: "PATCH", body });
      if (!res.success || !res.data) throw new Error(res.message || "تعذّر حفظ الإعدادات");
      return res.data;
    },
    onSuccess: (form) => {
      cache.setQueryData(queryKey, form);
      setDraft(undefined);
      toast.success("تم حفظ صفحة الشحن");
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const form = draft ?? config.data;
  if (config.isPending) return <p role="status">جاري تحميل الإعدادات…</p>;
  if (!form) return <Button variant="outline" onClick={() => config.refetch()}>تعذّر التحميل. حاول تاني</Button>;

  const edit = (changes: Partial<ShippingForm>) => setDraft((current) => ({ ...(current ?? form), ...changes }));
  const editBanner = (id: string, changes: Partial<Banner>) => setDraft((current) => {
    const value = current ?? form;
    return { ...value, banners: value.banners.map((banner) => banner.id === id ? { ...banner, ...changes } : banner) };
  });
  const editField = (id: string, changes: Partial<Field>) => edit({
    fields: form.fields.map((field) => field.id === id ? { ...field, ...changes } : field),
  });

  const addWeight = () => {
    const value = Number(weight);
    if (!Number.isFinite(value) || value <= 0 || Number(value.toFixed(3)) !== value) {
      toast.error("اكتب وزن موجب بالكيلو، لحد ٣ أرقام عشرية");
      return;
    }
    edit({ weightsKg: [...new Set([...form.weightsKg, value])].sort((a, b) => a - b) });
    setWeight("");
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" aria-label="إعدادات صفحة الشحن">
      {([ ["banners", "البانرات والتعليمات"], ["fields", "حقول الطلب"], ["options", "الوزن والدفع"] ] as const).map(([key, label]) =>
        <Button type="button" key={key} aria-pressed={tab === key} variant={tab === key ? "default" : "outline"} onClick={() => setTab(key)}>{label}</Button>,
      )}
    </div>
    <fieldset disabled={save.isPending} className="space-y-4">
      {tab === "banners" && <>
        <label className="grid gap-1 text-sm">تعليمات تظهر أعلى النموذج
          <Textarea maxLength={300} value={form.instructions} onChange={(e) => edit({ instructions: e.target.value })} />
        </label>
        {form.banners.map((banner, i) => <div className="space-y-3 rounded-lg border p-4" key={banner.id}>
          <div className="flex items-center justify-between gap-2">
            <Toggle label="إظهار البانر" checked={banner.enabled} onChange={(enabled) => editBanner(banner.id, { enabled })} />
            <EntryActions index={i} last={i === form.banners.length - 1} move={(delta) => edit({ banners: moveEntry(form.banners, i, delta) })}
              remove={() => edit({ banners: form.banners.filter((item) => item.id !== banner.id) })} />
          </div>
          <CatalogImageField catalog="governorate-shipping" label="صورة البانر" value={banner.image}
            onUploadingChange={(active) => setUploading((count) => count + (active ? 1 : -1))}
            onChange={(image) => editBanner(banner.id, { image })} />
          <Input aria-label="عنوان البانر" maxLength={100} placeholder="العنوان (اختياري)" value={banner.title} onChange={(e) => editBanner(banner.id, { title: e.target.value })} />
          <Input aria-label="نص البانر" maxLength={180} placeholder="النص (اختياري)" value={banner.description} onChange={(e) => editBanner(banner.id, { description: e.target.value })} />
        </div>)}
        <Button type="button" variant="outline" disabled={form.banners.length >= 10} onClick={() => edit({ banners: [...form.banners, {
          id: crypto.randomUUID(), image: "", title: "", description: "", enabled: true,
        }] })}>إضافة بانر</Button>
      </>}
      {tab === "fields" && <>
        <Toggle label="إظهار ملاحظات لفريق الشحن" checked={form.showNotes} onChange={(showNotes) => edit({ showNotes })} />
        {form.fields.map((field, i) => <div className="space-y-3 rounded-lg border p-4" key={field.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Toggle label="إظهار الحقل" checked={field.enabled} onChange={(enabled) => editField(field.id, { enabled })} />
            <EntryActions index={i} last={i === form.fields.length - 1} move={(delta) => edit({ fields: moveEntry(form.fields, i, delta) })}
              remove={() => edit({ fields: form.fields.filter((item) => item.id !== field.id) })} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input aria-label="اسم الحقل بالعربي" maxLength={90} placeholder="اسم الحقل بالعربي" value={field.label} onChange={(e) => editField(field.id, { label: e.target.value })} />
            <Input aria-label="اسم الحقل بالإنجليزي" maxLength={90} placeholder="اسم الحقل بالإنجليزي (اختياري)" value={field.labelEn} onChange={(e) => editField(field.id, { labelEn: e.target.value })} />
            <label className="grid gap-1 text-sm">نوع الحقل
              <select className={selectClass} value={field.type} onChange={(e) => editField(field.id, { type: e.target.value as Field["type"] })}>
                {Object.entries(fieldTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">توضيح للعميل (اختياري)
              <Input maxLength={150} value={field.hint} onChange={(e) => editField(field.id, { hint: e.target.value })} />
            </label>
          </div>
          {field.type === "SELECT" && <label className="grid gap-1 text-sm">الاختيارات، كل اختيار في سطر
            <Textarea value={field.options.join("\n")} onChange={(e) => editField(field.id, { options: e.target.value.split("\n") })} />
          </label>}
          <div className="flex flex-wrap gap-4">
            <Toggle label="إلزامي" checked={field.required} onChange={(required) => editField(field.id, { required })} />
          </div>
        </div>)}
        <Button type="button" variant="outline" disabled={form.fields.length >= 25} onClick={() => edit({ fields: [...form.fields, {
          id: crypto.randomUUID(), enabled: true, type: "TEXT", label: "", labelEn: "", hint: "", required: false, showToDriver: false, options: [],
        }] })}>إضافة حقل</Button>
      </>}
      {tab === "options" && <>
        <label className="grid gap-1 text-sm">طريقة إدخال الوزن
          <select className={selectClass} value={form.weightMode} onChange={(e) => edit({ weightMode: e.target.value as ShippingForm["weightMode"] })}>
            <option value="MANUAL">العميل يكتب الوزن</option><option value="LIST">العميل يختار وزن من قائمة</option>
          </select>
        </label>
        <Toggle label="الوزن إلزامي" checked={form.weightRequired} onChange={(weightRequired) => edit({ weightRequired })} />
        {form.weightMode === "LIST" && <div className="space-y-2">
          <div className="flex gap-2">
            <Input type="number" step="0.001" min="0.001" aria-label="الوزن بالكيلو" placeholder="الوزن بالكيلو" value={weight} onChange={(e) => setWeight(e.target.value)} />
            <Button type="button" variant="outline" disabled={!weight || form.weightsKg.length >= 40} onClick={addWeight}>إضافة الوزن</Button>
          </div>
          <div className="flex flex-wrap gap-2">{form.weightsKg.map((kg) => <Button key={kg} type="button" variant="outline"
            onClick={() => edit({ weightsKg: form.weightsKg.filter((item) => item !== kg) })} aria-label={`إزالة ${kg} كجم`}>{kg} كجم ×</Button>)}</div>
          <p className="text-sm text-muted-foreground">أسعار الحمولة وحدود الوزن لكل خيار بتتظبط من تبويب الحمولة والأوزان.</p>
        </div>}
        <p className="text-sm font-semibold">طرق الدفع المتاحة</p>
        {(Object.keys(paymentLabels) as PaymentType[]).map((type) => <Toggle key={type} label={paymentLabels[type]}
          checked={form.paymentTypes.includes(type)} onChange={(enabled) => edit({
            paymentTypes: enabled ? [...form.paymentTypes, type] : form.paymentTypes.filter((value) => value !== type),
          })} />)}
      </>}
    </fieldset>
    <Button type="button" disabled={!draft || uploading > 0 || save.isPending} onClick={() => save.mutate(form)}>
      {save.isPending ? "جاري الحفظ…" : "حفظ صفحة الشحن"}
    </Button>
  </div>;
}
