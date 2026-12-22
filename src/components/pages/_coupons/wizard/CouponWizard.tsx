import { useIsCityAdmin } from "@/hooks/useIsMainAdmin";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import SelectPaginated from "@/components/common/Inputs/select/SelectPaginatedInput";
import { apiClient } from "@/lib/axios";
import { useLocale } from "@/lib/i18n";
import { useRouter, useSearchParams } from "@/lib/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Bell,
  ChevronDown,
  EyeOff,
  Gift,
  Loader2,
  Printer,
  RefreshCw,
  Sparkles,
  Store,
  UserRound,
  Users,
} from "lucide-react";
import { BatchDialog, DiscountFields } from "../hub/BatchDialog";
import { discountText, fmtDate, randomCode } from "../hub/coupon-utils";

type Template = "PRINTED" | "PUBLIC" | "FIRST_ORDER" | "CUSTOMERS" | "STORES";

const TEMPLATES: {
  id: Template;
  icon: any;
  ar: string;
  arHint: string;
  en: string;
  enHint: string;
  type: "ALL_USERS" | "FIRST_ORDER" | "USER_WISE" | "STORE_WISE";
  hidden: boolean;
}[] = [
  {
    id: "PRINTED", icon: EyeOff, type: "ALL_USERS", hidden: true,
    ar: "كوبون مخفي بكود واحد", arHint: "مش بيظهر في الأبلكيشن. اطبعه على الفلاير، وأي حد يكتبه يستخدمه مرة.",
    en: "Hidden, one shared code", enHint: "Not shown in the app. Print it; anyone who types it uses it once.",
  },
  {
    id: "PUBLIC", icon: Gift, type: "ALL_USERS", hidden: false,
    ar: "كوبون لكل العملاء", arHint: "بيظهر للعملاء في الأبلكيشن، وممكن تبعت إشعار.",
    en: "For everyone", enHint: "Shown in the app; you can send a notification.",
  },
  {
    id: "FIRST_ORDER", icon: Sparkles, type: "FIRST_ORDER", hidden: false,
    ar: "أول طلب", arHint: "للعميل اللي لسه ما طلبش قبل كده.",
    en: "First order", enHint: "For customers with no orders yet.",
  },
  {
    id: "CUSTOMERS", icon: UserRound, type: "USER_WISE", hidden: false,
    ar: "لعملاء معيّنين", arHint: "تختار العملاء بالاسم، ومحدش غيرهم يقدر يستخدمه.",
    en: "Chosen customers", enHint: "Only the customers you pick.",
  },
  {
    id: "STORES", icon: Store, type: "STORE_WISE", hidden: false,
    ar: "لمطاعم معيّنة", arHint: "يشتغل على طلبات المطاعم اللي تختارها بس.",
    en: "Chosen stores", enHint: "Only on orders from the stores you pick.",
  },
];

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const ids = (v: any): number[] =>
  (Array.isArray(v) ? v : v ? [v] : []).map((o: any) => Number(o?.value ?? o?.id ?? o)).filter((n) => n > 0);

/** New coupon: pick a ready template, fill 3 basics, the rest is optional. */
export default function CouponWizard() {
  const locale = useLocale();
  const ar = locale === "ar";
  const router = useRouter();
  const requestedRestaurant = Number(useSearchParams().get("restaurantId"));
  const restaurantId = Number.isSafeInteger(requestedRestaurant) && requestedRestaurant > 0
    ? requestedRestaurant
    : null;
  const returnPath = restaurantId ? `/stores/${restaurantId}` : "/coupons";
  const [template, setTemplate] = useState<Template | null>(restaurantId ? "STORES" : null);
  const [batchOpen, setBatchOpen] = useState(false);

  const [title, setTitle] = useState(restaurantId ? (ar ? "خصم المطعم" : "Restaurant discount") : "");
  const [code, setCode] = useState(randomCode("MK", 5));
  const [discountBearer, setDiscountBearer] = useState<"PLATFORM" | "STORE">("PLATFORM");
  const [discountType, setDiscountType] = useState<"AMOUNT" | "PERCENTAGE">(restaurantId ? "PERCENTAGE" : "AMOUNT");
  const [value, setValue] = useState("");
  const [cap, setCap] = useState("");
  const [maxUsage, setMaxUsage] = useState("100");
  const [minOrder, setMinOrder] = useState("");
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(inDays(30));
  const [hidden, setHidden] = useState(!restaurantId);
  const [customers, setCustomers] = useState<any>([]);
  const [stores, setStores] = useState<any>([]);
  const [zones, setZones] = useState<any>([]);
  const [advanced, setAdvanced] = useState(false);
  const [notify, setNotify] = useState(false);
  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");
  const [saving, setSaving] = useState(false);

  const tpl = TEMPLATES.find((t) => t.id === template);
  const isCityAdmin = useIsCityAdmin();
  const needsZones = isCityAdmin && tpl?.type !== "STORE_WISE";

  const pick = (t: (typeof TEMPLATES)[number]) => {
    setTemplate(t.id);
    setHidden(t.hidden);
    setNotify(false);
    if (t.id === "CUSTOMERS") setMaxUsage("1");
    else if (t.id === "FIRST_ORDER") setMaxUsage("500");
    else setMaxUsage("100");
  };

  const summary = useMemo(() => {
    if (!tpl) return "";
    const d = discountText({ discountType, discountValue: Number(value) || 0, maxDiscountValue: Number(cap) || 0 }, ar);
    const who =
      tpl.id === "CUSTOMERS" ? (ar ? `لـ ${ids(customers).length} عميل` : `for ${ids(customers).length} customers`)
      : tpl.id === "STORES" ? (ar ? `على ${restaurantId ? 1 : ids(stores).length} مطعم` : `on ${restaurantId ? 1 : ids(stores).length} stores`)
      : tpl.id === "FIRST_ORDER" ? (ar ? "على أول طلب" : "on a first order")
      : ar ? "لأي عميل" : "for any customer";
    return ar
      ? `الكود ${code || "—"}: خصم ${d} ${who}${Number(minOrder) > 0 ? ` على طلب من ${minOrder} ج` : ""}. يتستخدم ${maxUsage || 0} مرة إجمالي، كل عميل مرة واحدة، من ${fmtDate(start)} لـ ${fmtDate(end)}.${hidden ? " مخفي: مش هيظهر في الأبلكيشن." : " هيظهر في الأبلكيشن."}`
      : `Code ${code}: ${d} off ${who}. ${maxUsage} uses in total, once per customer, ${start} → ${end}.${hidden ? " Hidden." : ""}`;
  }, [tpl, discountType, value, cap, ar, customers, stores, code, minOrder, maxUsage, start, end, hidden, restaurantId]);

  const submit = async () => {
    if (!tpl) return;
    const errs: string[] = [];
    if (!title.trim()) errs.push(ar ? "اسم الكوبون" : "name");
    if (!/^[A-Z0-9]{3,20}$/.test(code)) errs.push(ar ? "الكود (3–20 حرف/رقم إنجليزي)" : "code (3–20 letters/digits)");
    if (!(Number(value) > 0) || (discountType === "PERCENTAGE" && Number(value) > 100)) errs.push(ar ? "قيمة الخصم" : "discount");
    if (restaurantId && !Number.isInteger(Number(value))) errs.push(ar ? "اكتب النسبة كرقم صحيح" : "enter a whole percentage");
    if (!(Number(maxUsage) >= 1)) errs.push(ar ? "عدد مرات الاستخدام" : "uses");
    if (!(end > start)) errs.push(ar ? "تاريخ النهاية بعد البداية" : "end after start");
    if (tpl.id === "CUSTOMERS" && !ids(customers).length) errs.push(ar ? "اختار عميل واحد على الأقل" : "pick a customer");
    if (tpl.id === "STORES" && !restaurantId && !ids(stores).length) errs.push(ar ? "اختار مطعم واحد على الأقل" : "pick a store");
    if (needsZones && !ids(zones).length) errs.push(ar ? "اختار منطقة واحدة على الأقل من مدينتك" : "pick at least one zone in your city");
    if (errs.length) return toast.error((ar ? "راجع: " : "Check: ") + errs.join("، "));

    const percent = discountType === "PERCENTAGE";
    const body: Record<string, any> = {
      title: { ar: title.trim(), en: title.trim() },
      code,
      type: tpl.type,
      ...(tpl.type === "STORE_WISE" && { discountBearer }),
      discountType,
      discountValue: Number(value),
      // Percentage with no cap: a cap high enough never to bite.
      maxDiscountValue: percent ? Number(cap) || 1_000_000 : Number(value),
      minDiscountValue: 0,
      maxUsage: Number(maxUsage),
      usageCount: 0,
      minOrderAmount: Number(minOrder) || 0,
      startDate: new Date(`${start}T00:00:00`).toISOString(),
      endDate: new Date(`${end}T23:59:00`).toISOString(),
      isHidden: hidden,
    };
    if (tpl.id === "CUSTOMERS") body.userIds = ids(customers);
    if (tpl.id === "STORES" && !restaurantId) body.storeIds = ids(stores);
    if (ids(zones).length) body.zoneIds = ids(zones);
    if (!hidden && notify && notifTitle.trim() && notifBody.trim()) {
      body.notificationTitle = { ar: notifTitle.trim(), en: notifTitle.trim() };
      body.notificationDescription = { ar: notifBody.trim(), en: notifBody.trim() };
    }

    setSaving(true);
    try {
      await apiClient.post(restaurantId ? `/api/coupons/stores/${restaurantId}` : "/api/coupons", body);
      toast.success(ar ? `اتعمل الكوبون ${code}` : `Coupon ${code} created`);
      router.push(returnPath);
    } catch (err: any) {
      const msg = err?.response?.data?.message || "";
      toast.error(/code|unique|exist/i.test(msg) ? (ar ? "الكود ده موجود قبل كده، غيّره" : "This code already exists") : msg || (ar ? "فشل الحفظ" : "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  // Step 1: choose a template.
  if (!tpl) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
        <div>
          <h1 className="text-xl font-bold">{ar ? "كوبون جديد" : "New coupon"}</h1>
          <p className="text-sm text-muted-foreground">{ar ? "اختار نوع الكوبون:" : "Pick the kind of coupon:"}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => pick(t)}
              className="flex items-start gap-3 rounded-xl border bg-card p-4 text-start shadow-sm transition hover:border-primary hover:shadow-md"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <t.icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block font-semibold">{ar ? t.ar : t.en}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{ar ? t.arHint : t.enHint}</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            className="flex items-start gap-3 rounded-xl border border-dashed bg-card p-4 text-start shadow-sm transition hover:border-primary hover:shadow-md"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40">
              <Printer className="h-5 w-5" />
            </span>
            <span>
              <span className="block font-semibold">{ar ? "أكواد مطبوعة (كود مختلف لكل كارت)" : "Printed codes (one per card)"}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {ar ? "ولّد 100 أو 500 كود، كل واحد لمرة واحدة، واطبعهم أو نزّلهم Excel." : "Generate many single-use codes to print."}
              </span>
            </span>
          </button>
        </div>
        <BatchDialog open={batchOpen} onOpenChange={setBatchOpen} locale={locale} onCreated={() => {}} />
      </div>
    );
  }

  // Step 2: the few things that matter + optional extras.
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 md:p-6">
      <button type="button" onClick={() => restaurantId ? router.push(returnPath) : setTemplate(null)} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" /> {restaurantId && ar ? "رجوع للمطعم" : ar ? "رجوع لأنواع الكوبونات" : "Back"}
      </button>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary"><tpl.icon className="h-5 w-5" /></span>
        <div>
          <h1 className="text-xl font-bold">{restaurantId ? (ar ? "كوبون خصم المطعم" : "Restaurant discount coupon") : (ar ? tpl.ar : tpl.en)}</h1>
          <p className="text-xs text-muted-foreground">{restaurantId ? (ar ? "العميل بيستخدم الكود عند إتمام الطلب." : "Customers use the code at checkout.") : (ar ? tpl.arHint : tpl.enHint)}</p>
        </div>
      </div>

      <section className="space-y-4 rounded-xl border bg-card p-4 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label>{ar ? "اسم الكوبون" : "Coupon name"}</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={ar ? "مثال: خصم الافتتاح" : "e.g. Opening offer"} />
          </div>
          <div className="grid gap-1.5">
            <Label>{ar ? "الكود اللي العميل هيكتبه" : "Code the customer types"}</Label>
            <div className="flex gap-2">
              <Input dir="ltr" value={code} maxLength={20} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} className="font-mono font-bold tracking-wide" />
              <Button type="button" variant="outline" size="icon" onClick={() => setCode(randomCode("MK", 5))} title={ar ? "كود عشوائي" : "Random code"}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {tpl?.type === "STORE_WISE" && (
          <fieldset className="space-y-2 rounded-xl border p-4">
            <legend className="px-1 text-sm font-semibold">{ar ? "مين يتحمّل خصم الكوبون؟" : "Who funds the coupon?"}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["PLATFORM", "STORE"] as const).map((payer) => (
                <label key={payer} className={`cursor-pointer rounded-lg border p-3 text-sm ${discountBearer === payer ? "border-primary bg-primary/5" : ""}`}>
                  <span className="flex items-center gap-2 font-semibold">
                    <input type="radio" name="discountBearer" value={payer} checked={discountBearer === payer}
                      onChange={() => setDiscountBearer(payer)} />
                    {payer === "STORE" ? (ar ? "المطعم" : "Restaurant") : (ar ? "مكانك" : "Makanak")}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                    {payer === "STORE"
                      ? (ar ? "الخصم من مستحق المطعم، وعمولة مكانك كاملة." : "Deducted from restaurant earnings. Makanak keeps its commission.")
                      : (ar ? "مكانك تتحمّل الخصم بالكامل حتى لو زاد عن العمولة." : "Makanak covers the full discount even if it exceeds commission.")}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <DiscountFields ar={ar} discountType={discountType} setDiscountType={restaurantId ? undefined : setDiscountType} value={value} setValue={setValue} cap={cap} setCap={setCap} />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label>{ar ? "يتستخدم كام مرة إجمالي" : "Total uses"}</Label>
            <Input type="number" min={1} value={maxUsage} onChange={(e) => setMaxUsage(e.target.value)} />
            <p className="text-[11px] text-muted-foreground">{ar ? "كل عميل مرة واحدة. لما يوصل للعدد ده يخلص." : "Once per customer."}</p>
          </div>
          <div className="grid gap-1.5">
            <Label>{ar ? "يبدأ" : "From"}</Label>
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>{ar ? "ينتهي" : "Until"}</Label>
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>

        {tpl.id === "CUSTOMERS" && (
          <div className="grid gap-1.5">
            <Label className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {ar ? "العملاء" : "Customers"}</Label>
            <SelectPaginated apiUrl={["customers"]} name="userIds" isMulti searchTermKey="name" value={customers} onChange={(v: any) => setCustomers(v)} placeholder={ar ? "دوّر بالاسم أو الرقم" : "Search customers"} />
          </div>
        )}
        {tpl.id === "STORES" && !restaurantId && (
          <div className="grid gap-1.5">
            <Label className="flex items-center gap-1.5"><Store className="h-4 w-4" /> {ar ? "المطاعم" : "Stores"}</Label>
            <SelectPaginated apiUrl={["stores"]} name="storeIds" isMulti value={stores} onChange={(v: any) => setStores(v)} placeholder={ar ? "اختار المطاعم" : "Pick stores"} />
          </div>
        )}

        {needsZones && (
          <div className="grid gap-1.5">
            <Label>{ar ? "مناطق الكوبون (مطلوب)" : "Coupon zones (required)"}</Label>
            <SelectPaginated apiUrl={["zones"]} name="zoneIds" isMulti value={zones} onChange={(v: any) => setZones(v)} placeholder={ar ? "اختار من مناطق مدينتك" : "Choose zones in your city"} />
          </div>
        )}

        {!restaurantId && <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3">
          <span>
            <span className="flex items-center gap-1.5 text-sm font-semibold"><EyeOff className="h-4 w-4" /> {ar ? "كوبون مخفي" : "Hidden coupon"}</span>
            <span className="block text-xs text-muted-foreground">
              {ar ? "مش بيظهر في الأبلكيشن ومفيش إشعار. بيشتغل لما حد يكتب الكود." : "Not shown in the app, no notification. Works when typed."}
            </span>
          </span>
          <Switch checked={hidden} onCheckedChange={setHidden} />
        </label>}
      </section>

      {/* Advanced */}
      <section className="rounded-xl border bg-card shadow-sm">
        <button type="button" onClick={() => setAdvanced((v) => !v)} className="flex w-full items-center justify-between p-4 text-sm font-semibold">
          {ar ? "إعدادات إضافية (اختياري)" : "More settings (optional)"}
          <ChevronDown className={`h-4 w-4 transition ${advanced ? "rotate-180" : ""}`} />
        </button>
        {advanced && (
          <div className="space-y-4 border-t p-4">
            <div className="grid gap-1.5">
              <Label>{ar ? "أقل قيمة طلب" : "Minimum order"}</Label>
              <Input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="0" />
            </div>
            {!needsZones && (
              <div className="grid gap-1.5">
                <Label>{ar ? "مناطق معيّنة بس" : "Only these zones"}</Label>
                <SelectPaginated apiUrl={["zones"]} name="zoneIds" isMulti value={zones} onChange={(v: any) => setZones(v)} placeholder={ar ? "اختار المناطق (اختياري)" : "Choose zones (optional)"} />
              </div>
            )}
            {!hidden && (
              <div className="space-y-2 rounded-lg border p-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex items-center gap-1.5 text-sm font-semibold"><Bell className="h-4 w-4" /> {ar ? "ابعت إشعار للعملاء" : "Notify customers"}</span>
                  <Switch checked={notify} onCheckedChange={setNotify} />
                </label>
                {notify && (
                  <>
                    <Input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder={ar ? "عنوان الإشعار" : "Title"} />
                    <Textarea rows={2} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder={ar ? "نص الإشعار" : "Message"} />
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-relaxed">{summary}</div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => router.push(returnPath)}>{ar ? "إلغاء" : "Cancel"}</Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? "اعمل الكوبون" : "Create coupon"}
        </Button>
      </div>
    </div>
  );
}
