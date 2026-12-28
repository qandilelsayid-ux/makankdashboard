import { resolveDashboardImageUrl } from "@/pages/dashboard/home-builder/homeBuilderUtils";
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

function BannerPreview({ banner }: { banner: Banner }) {
  const image = resolveDashboardImageUrl(banner.image);
  if (!image) return null;
  const title = banner.title.trim();
  const text = banner.description.trim();
  return (
    <figure className="max-w-sm overflow-hidden rounded-2xl border bg-white text-slate-900">
      <img src={image} alt="معاينة بانر الشحن" className="aspect-[5/2] w-full bg-slate-900 object-contain" />
      {(title || text) && (
        <figcaption className="m-3 break-words border-s-[3px] border-orange-500 ps-3">
          {title && <div className="text-[15px] font-extrabold leading-snug">{title}</div>}
          {text && text !== title && <p className="whitespace-pre-line text-[13px] leading-relaxed text-slate-600">{text}</p>}
        </figcaption>
      )}
    </figure>
  );
}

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
// 16 Dec: shipment types the customer picks from, and the motorcycle's limits.
type ShipmentType = {
  id: string; nameAr: string; nameEn: string; enabled: boolean; motorcycleAllowed: boolean;
  maxWeightKg: number | null; serviceFee: number | null;
};
type Vehicle = {
  type: "MOTORCYCLE"; maxWeightKg: number | null; maxLengthCm: number | null; maxWidthCm: number | null;
  maxHeightCm: number | null; maxVolumeCm3: number | null; dimensionsRequired: boolean; photoRequired: boolean;
};
const emptyVehicle: Vehicle = {
  type: "MOTORCYCLE", maxWeightKg: null, maxLengthCm: null, maxWidthCm: null, maxHeightCm: null,
  maxVolumeCm3: null, dimensionsRequired: false, photoRequired: false,
};
const defaultTypes = [
  "مستندات وأوراق", "مستلزمات شخصية", "ملابس", "إكسسوارات", "منتجات صغيرة",
  "أطعمة ومستلزمات مغلفة", "طرود صغيرة", "طرود متوسطة",
];
const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
type ShippingForm = {
  cityId: number; shippingType: ShippingType; instructions: string; banners: Banner[]; fields: Field[];
  weightMode: "MANUAL" | "LIST"; weightRequired: boolean; weightsKg: number[];
  showNotes: boolean; paymentTypes: PaymentType[];
  serviceFeeEnabled?: boolean; serviceFeeAmount?: number; shipmentTypes?: ShipmentType[]; vehicle?: Vehicle;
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
  const [tab, setTab] = useState<"banners" | "fields" | "options" | "pricing">("banners");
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
      {([ ["banners", "البانرات والتعليمات"], ["fields", "حقول الطلب"], ["options", "الوزن والدفع"], ["pricing", "الرسوم والأنواع والموتوسيكل"] ] as const).map(([key, label]) =>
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
          <CatalogImageField showThumbnail={false} catalog="governorate-shipping" label="صورة البانر" value={banner.image}
            onUploadingChange={(active) => setUploading((count) => count + (active ? 1 : -1))}
            onChange={(image) => editBanner(banner.id, { image })} />
          <Input aria-label="عنوان البانر" maxLength={100} placeholder="العنوان (اختياري)" value={banner.title} onChange={(e) => editBanner(banner.id, { title: e.target.value })} />
          <Input aria-label="نص البانر" maxLength={180} placeholder="النص (اختياري)" value={banner.description} onChange={(e) => editBanner(banner.id, { description: e.target.value })} />
          <p className="text-xs text-muted-foreground">العنوان والوصف بيظهروا تحت الصورة. لو التصميم فيه كتابة، ممكن تسيب الخانتين فاضيين.</p>
          <BannerPreview banner={banner} />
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
      {tab === "pricing" && (() => {
        const types = form.shipmentTypes ?? [];
        const vehicle = { ...emptyVehicle, ...(form.vehicle ?? {}) };
        const editType = (id: string, changes: Partial<ShipmentType>) =>
          edit({ shipmentTypes: types.map((t) => (t.id === id ? { ...t, ...changes } : t)) });
        const editVehicle = (changes: Partial<Vehicle>) => edit({ vehicle: { ...vehicle, ...changes } });
        const newType = (nameAr = ""): ShipmentType => ({
          id: crypto.randomUUID().slice(0, 12), nameAr, nameEn: "", enabled: true, motorcycleAllowed: true, maxWeightKg: null, serviceFee: null,
        });
        return <>
          <div className="space-y-2 rounded-lg border p-4">
            <p className="font-semibold">رسوم خدمة الشحن (بند منفصل عن سعر الشحن)</p>
            <Toggle label="تفعيل الرسوم العامة على كل الرحلات" checked={!!form.serviceFeeEnabled} onChange={(serviceFeeEnabled) => edit({ serviceFeeEnabled })} />
            <label className="grid max-w-xs gap-1 text-sm">قيمة الرسوم العامة (ج.م)
              <Input type="number" min="0" step="0.5" value={form.serviceFeeAmount ?? 0} onChange={(e) => edit({ serviceFeeAmount: Number(e.target.value) || 0 })} />
            </label>
            <p className="text-xs text-muted-foreground">
              أي رحلة ليها رسوم خاصة (من تبويب المسارات) بتاخد رسومها بدل العامة، إلا لو اخترت هناك تضيف الاتنين.
              وتقدر تحط رسوم إضافية لكل نوع شحنة تحت، ولكل فئة وزن من تبويب الحمولة والأوزان.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">أنواع الشحنات</p>
              <div className="flex gap-2">
                {!types.length && <Button type="button" variant="outline" size="sm" onClick={() => edit({ shipmentTypes: defaultTypes.map((n) => newType(n)) })}>إضافة الأنواع المقترحة</Button>}
                <Button type="button" variant="outline" size="sm" disabled={types.length >= 40} onClick={() => edit({ shipmentTypes: [...types, newType()] })}>إضافة نوع</Button>
              </div>
            </div>
            {!types.length && <p className="text-sm text-muted-foreground">مفيش أنواع، فالعميل مش هيختار نوع للشحنة.</p>}
            {types.map((t, i) => <div key={t.id} className="space-y-2 rounded-md border p-3">
              <div className="grid gap-2 sm:grid-cols-4">
                <Input aria-label="اسم النوع" placeholder="اسم النوع بالعربي" value={t.nameAr} onChange={(e) => editType(t.id, { nameAr: e.target.value })} />
                <Input aria-label="الاسم بالإنجليزي" placeholder="بالإنجليزي (اختياري)" value={t.nameEn} onChange={(e) => editType(t.id, { nameEn: e.target.value })} />
                <Input type="number" min="0" step="0.1" aria-label="أقصى وزن" placeholder="أقصى وزن كجم (اختياري)" value={t.maxWeightKg ?? ""} onChange={(e) => editType(t.id, { maxWeightKg: numOrNull(e.target.value) })} />
                <Input type="number" min="0" step="0.5" aria-label="رسوم إضافية" placeholder="رسوم إضافية ج.م (اختياري)" value={t.serviceFee ?? ""} onChange={(e) => editType(t.id, { serviceFee: numOrNull(e.target.value) })} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-4">
                  <Toggle label="مفعّل" checked={t.enabled} onChange={(enabled) => editType(t.id, { enabled })} />
                  <Toggle label="ينفع يتشحن بالموتوسيكل" checked={t.motorcycleAllowed} onChange={(motorcycleAllowed) => editType(t.id, { motorcycleAllowed })} />
                </div>
                <EntryActions index={i} last={i === types.length - 1} move={(delta) => edit({ shipmentTypes: moveEntry(types, i, delta) })}
                  remove={() => edit({ shipmentTypes: types.filter((x) => x.id !== t.id) })} />
              </div>
            </div>)}
            <p className="text-xs text-muted-foreground">النوع اللي مش "ينفع يتشحن بالموتوسيكل" بيبقى ممنوع ومش بيظهر للعميل.</p>
          </div>

          <div className="space-y-3 rounded-lg border p-4">
            <p className="font-semibold">حدود الموتوسيكل (وسيلة النقل الوحيدة حاليًا)</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ["maxWeightKg", "أقصى وزن (كجم)"], ["maxLengthCm", "أقصى طول (سم)"], ["maxWidthCm", "أقصى عرض (سم)"],
                ["maxHeightCm", "أقصى ارتفاع (سم)"], ["maxVolumeCm3", "أقصى حجم (سم³)"],
              ] as const).map(([key, label]) => <label key={key} className="grid gap-1 text-sm">{label}
                <Input type="number" min="0" placeholder="بدون حد" value={vehicle[key] ?? ""} onChange={(e) => editVehicle({ [key]: numOrNull(e.target.value) } as Partial<Vehicle>)} />
              </label>)}
            </div>
            <div className="flex flex-wrap gap-4">
              <Toggle label="الأبعاد إلزامية" checked={vehicle.dimensionsRequired} onChange={(dimensionsRequired) => editVehicle({ dimensionsRequired })} />
              <Toggle label="صورة الشحنة إلزامية" checked={vehicle.photoRequired} onChange={(photoRequired) => editVehicle({ photoRequired })} />
            </div>
            <p className="text-xs text-muted-foreground">أي شحنة وزنها أو أبعادها أو حجمها أكبر من الحدود دي بتترفض قبل ما الطلب يتعمل.</p>
          </div>
        </>;
      })()}
    </fieldset>
    <Button type="button" disabled={!draft || uploading > 0 || save.isPending} onClick={() => save.mutate(form)}>
      {save.isPending ? "جاري الحفظ…" : "حفظ صفحة الشحن"}
    </Button>
  </div>;
}
