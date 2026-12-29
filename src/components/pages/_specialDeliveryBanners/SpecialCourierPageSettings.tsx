"use client";

import { fetchHelper } from "@/api/fetch";
import CitySelector from "@/components/shared/CitySelector";
import MapPointerInput from "@/components/common/Inputs/map/MapPointerInput";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/i18n";
import { apiClient } from "@/lib/axios";
import { useCityStore } from "@/store/cityStore";
import { getLocalizedText } from "@/pages/dashboard/home-builder/homeBuilderUtils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CourierCircleImageField } from "./CourierCircleImageField";
import { circleImageForm } from "./courierCircleImage";
import { courierEstimate, type DeliveryEstimate } from "./courierEstimate";
import { ArrowDown, ArrowUp, Clock3, Loader2 } from "lucide-react";
import { useDeferredValue, useEffect, useId, useState } from "react";
import { toast } from "sonner";

type PageBlock = { key: string; enabled: boolean };
type ManualPickup = { name: string; address: string; lat: number | null; lng: number | null };
type BranchOption = { id: number; name: unknown; address: string; Store: { name: unknown } };
type PageCircle = {
  enabled: boolean;
  branchId: number | null;
  manualPickup: ManualPickup | null;
  text: string;
  image: string;
  expiresAt: string;
  expired?: boolean;
  effectiveEnabled?: boolean;
  pickup?: { branchId: number | null; name: unknown; branchName: unknown; address: string } | null;
};
type PageConfig = {
  cityId: number;
  deliveryEstimate: DeliveryEstimate | null;
  blocks: PageBlock[];
  cards: Record<string, boolean>;
  circle: PageCircle;
};

type PageChanges = Partial<Omit<PageConfig, "cityId" | "circle">> & {
  circle?: Partial<PageCircle>;
  imageFile?: File;
};

const ENDPOINT = ["settings", "special-courier-page"] as any;

const BLOCK_LABELS: Record<string, { ar: string; en: string }> = {
  intro: { ar: "مقدمة الصفحة", en: "Intro header" },
  service_cards: { ar: "كروت خدمات المندوب", en: "Courier service cards" },
  circle: { ar: "الدايرة الدوارة", en: "Rotating circle" },
  sections: {
    ar: "أقسام الصفحة (بانرات ومطاعم)",
    en: "Page sections (banners & stores)",
  },
};

const CARD_LABELS: Record<string, { ar: string; en: string }> = {
  purchasing: { ar: "مندوب المشتريات", en: "Purchasing courier" },
  online: { ar: "مندوب الأونلاين", en: "Online courier" },
  pharmacy: { ar: "مندوب الصيدلية", en: "Pharmacy courier" },
};

export default function SpecialCourierPageSettings() {
  const isAr = useLocale() === "ar";
  const selectedCityId = useCityStore((state) => state.selectedCityId);
  const { data } = useQuery({
    queryKey: ["usersMe"],
    queryFn: () => apiClient.get("/api/users/me").then((r) => r.data).catch(() => null),
    staleTime: 60_000,
    retry: false,
  });
  const managedCityId = Number(data?.data?.user?.managedCityId ?? data?.data?.managedCityId) || null;
  const cityId = managedCityId ?? selectedCityId;
  return <>
    {!managedCityId && <div className="mb-3 flex items-center gap-2">
      <span>{isAr ? "مدينة المندوب الخاص" : "Courier city"}</span>
      <CitySelector className="w-56" />
    </div>}
    {cityId ? <CitySpecialCourierPageSettings key={cityId} cityId={cityId} /> :
      <p className="mb-4">{isAr ? "اختار مدينة لضبط صفحة المندوب الخاص." : "Select a city to configure the courier page."}</p>}
  </>;
}

function CitySpecialCourierPageSettings({ cityId }: { cityId: number }) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const fieldId = useId();
  const queryClient = useQueryClient();
  const queryKey = ["special-courier-page", cityId];
  const [circleDraft, setCircleDraft] = useState<PageCircle | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [branchSearch, setBranchSearch] = useState("");
  const search = useDeferredValue(branchSearch.trim());
  const branches = useQuery({
    queryKey: ["special-courier-branches", cityId, search],
    enabled: !!circleDraft && circleDraft.manualPickup == null,
    queryFn: async () => {
      const response = await fetchHelper<BranchOption[]>({
        endPoint: ["settings", "special-courier-page", "branches"] as any,
        params: { cityId, search },
      });
      if (!response.success) throw new Error(response.message);
      return response.data ?? [];
    },
  });

  const load = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetchHelper<PageConfig>({ endPoint: ENDPOINT, params: { cityId } });
      if (!response.success || !response.data) throw new Error(response.message);
      return response.data;
    },
  });

  const save = useMutation({
    mutationFn: async ({ imageFile, ...changes }: PageChanges) => {
      const response = await fetchHelper<PageConfig>({
        endPoint: ENDPOINT,
        method: "PATCH",
        body: imageFile && changes.circle
          ? circleImageForm(cityId, changes.circle, imageFile)
          : { cityId, ...changes },
      });
      if (!response.success || !response.data) throw new Error(response.message);
      if (imageFile && (!response.data.circle?.image?.startsWith(`uploads/special-courier/${cityId}/`) ||
          response.data.circle.image === load.data?.circle.image)) {
        throw new Error(isAr ? "تعذّر حفظ صورة الدايرة" : "Could not save the circle image");
      }
      return response.data;
    },
    onSuccess: (config, changes) => {
      queryClient.setQueryData(queryKey, config);
      if (changes.circle) {
        if (changes.circle.image === undefined) {
          // Disabling the offer leaves any unsaved edits and local preview in place.
          setCircleDraft((prev) => prev && { ...prev, enabled: config.circle.enabled });
        } else {
          setCircleDraft(config.circle);
          setImageFile(null);
        }
      }
      toast.success(
        isAr ? "تم حفظ صفحة المندوب الخاص" : "Private courier page saved",
      );
    },
    onError: (error: any) =>
      toast.error(
        error?.message || (isAr ? "تعذّر الحفظ" : "Could not save"),
      ),
  });

  const config = load.data;
  const cairoDay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Africa/Cairo" });
  const [today, setToday] = useState(cairoDay);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(cairoDay()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const savedExpired = config?.circle.expired || (!!config?.circle.expiresAt && config.circle.expiresAt < today);
  const draftExpired = !!circleDraft?.expiresAt && circleDraft.expiresAt < today;
  const hiddenBlock = config?.blocks.some((block) => block.key === "circle" && !block.enabled);
  const expiredMessage = isAr
    ? "اختار تاريخ انتهاء جديد أو امسح التاريخ واحفظ بيانات الدايرة."
    : "Choose a new last day or clear the date, then save the circle details.";

  useEffect(() => {
    if (config && !circleDraft) setCircleDraft(config.circle);
  }, [config, circleDraft]);

  // Every switch saves on its own, so flipping one on or off takes effect in the
  // app without a second "save" step.
  const commitCircle = ({ enabled, branchId, manualPickup, text, image, expiresAt }: PageCircle) =>
    save.mutate({
      circle: { enabled, branchId, manualPickup, text, image, expiresAt },
      imageFile: imageFile ?? undefined,
    });

  const toggleBlock = (index: number) => {
    if (!config) return;
    const blocks = config.blocks.map((block, i) =>
      i === index ? { ...block, enabled: !block.enabled } : block,
    );
    save.mutate({ blocks });
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    if (!config) return;
    const target = index + direction;
    if (target < 0 || target >= config.blocks.length) return;
    const blocks = [...config.blocks];
    const [moved] = blocks.splice(index, 1);
    blocks.splice(target, 0, moved);
    save.mutate({ blocks });
  };

  const toggleCard = (key: string) => {
    if (!config) return;
    save.mutate({ cards: { ...config.cards, [key]: !config.cards[key] } });
  };

  const checkPickup = (draft: PageCircle) => {
    if (draft.branchId) return true;
    const location = draft.manualPickup;
    if (location?.name.trim() && location.address.trim() && location.lat != null && location.lng != null) return true;
    toast.error(isAr ? "اختار فرع مطعم أو حدّد موقع الاستلام على الخريطة" : "Choose a branch or pin the pickup location on the map");
    return false;
  };

  const toggleCircle = (enabled: boolean) => {
    if (!config || !circleDraft) return;
    if (!enabled) return save.mutate({ circle: { enabled: false } });
    if (draftExpired) return toast.error(expiredMessage);
    if (checkPickup(circleDraft)) commitCircle({ ...circleDraft, enabled });
  };

  const saveCircleDetails = () => {
    if (!config || !circleDraft) return;
    if (circleDraft.enabled && draftExpired) return toast.error(expiredMessage);
    if ((circleDraft.enabled || circleDraft.manualPickup != null) && !checkPickup(circleDraft)) return;
    commitCircle(circleDraft);
  };

  const saving = save.isPending;
  const manualPickup = circleDraft?.manualPickup;
  const savedPickup = circleDraft?.pickup;
  const selectedBranchInResults = branches.data?.some((branch) => branch.id === circleDraft?.branchId);
  const updateManualPickup = (changes: Partial<ManualPickup>) => {
    setCircleDraft((prev) => prev?.manualPickup
      ? { ...prev, manualPickup: { ...prev.manualPickup, ...changes } }
      : prev);
  };
  const blockLabel = (key: string) =>
    BLOCK_LABELS[key]?.[isAr ? "ar" : "en"] ?? key;

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>
          {isAr ? "صفحة المندوب الخاص" : "Private courier page"}
        </CardTitle>
        <CardDescription>
          {isAr
            ? "ترتيب أقسام صفحة المندوب الخاص، إظهار أو إخفاء كل قسم، والدايرة الدوارة اللي بتفتح مندوب المشتريات بمطعم محدد وتوصيل مجاني."
            : "Order the private courier page blocks, show or hide each one, and set the rotating circle that opens the purchasing courier for one restaurant with free delivery."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {load.isPending ? (
          <p role="status">{isAr ? "جاري تحميل الإعدادات…" : "Loading settings…"}</p>
        ) : !config ? (
          <Button variant="outline" onClick={() => load.refetch()}>
            {isAr
              ? "تعذّر تحميل الإعدادات. حاول تاني"
              : "Could not load settings. Try again"}
          </Button>
        ) : (
          <>
            {config.cityId === cityId && config.deliveryEstimate !== undefined && (
              <CourierEstimateEditor
                key={JSON.stringify(config.deliveryEstimate)}
                value={config.deliveryEstimate}
                saving={saving}
                onSave={(deliveryEstimate) => save.mutate({ deliveryEstimate })}
              />
            )}
            <div className="space-y-3">
              <h3 className="text-sm font-bold">
                {isAr ? "ترتيب الأقسام" : "Block order"}
              </h3>
              <ul className="space-y-2">
                {config.blocks.map((block, index) => (
                  <li
                    key={block.key}
                    className="flex items-center gap-3 rounded-md border bg-background px-3 py-2"
                  >
                    <span className="w-6 text-xs text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="flex-1 text-sm">{blockLabel(block.key)}</span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={isAr ? "لأعلى" : "Move up"}
                      disabled={saving || index === 0}
                      onClick={() => moveBlock(index, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={isAr ? "لأسفل" : "Move down"}
                      disabled={saving || index === config.blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Switch
                      checked={block.enabled}
                      disabled={saving}
                      aria-label={blockLabel(block.key)}
                      onCheckedChange={() => toggleBlock(index)}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold">
                {isAr ? "كروت الخدمات" : "Service cards"}
              </h3>
              <div className="grid gap-2 md:grid-cols-3">
                {Object.keys(CARD_LABELS).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <Label htmlFor={`${fieldId}-card-${key}`}>
                      {CARD_LABELS[key][isAr ? "ar" : "en"]}
                    </Label>
                    <Switch
                      id={`${fieldId}-card-${key}`}
                      checked={config.cards[key] !== false}
                      disabled={saving}
                      onCheckedChange={() => toggleCard(key)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch
                  id={`${fieldId}-circle`}
                  checked={Boolean(circleDraft?.enabled)}
                  disabled={saving || !circleDraft}
                  onCheckedChange={toggleCircle}
                />
                <Label htmlFor={`${fieldId}-circle`}>
                  {isAr
                    ? "تفعيل عرض التوصيل المجاني في الدايرة"
                    : "Show the rotating circle in the app"}
                </Label>
              </div>
              <div role="status" className="rounded-lg border bg-muted/40 p-3 text-sm">
                {config?.circle.enabled && savedExpired ? (
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    {isAr ? `العرض انتهى يوم ${config.circle.expiresAt} ومش ظاهر للعميل. ` : `Offer expired on ${config.circle.expiresAt}. `}
                    {expiredMessage}
                  </p>
                ) : !config?.circle.enabled ? (
                  <p>{isAr ? "العرض متوقف" : "Offer disabled"}</p>
                ) : !hiddenBlock && config.circle.effectiveEnabled !== false ? (
                  <p className="font-semibold text-emerald-600">{isAr ? "العرض متاح لعملاء المدينة" : "Available in this city"}</p>
                ) : null}
                {hiddenBlock && <p>{isAr ? "قسم الدايرة مخفي. فعّله من ترتيب الأقسام أعلى الصفحة." : "Enable the circle in the page sections above."}</p>}
              </div>
              <p className="text-xs text-muted-foreground">
                {isAr
                  ? "العميل يطلب من مكان الاستلام اللي تحدده هنا والتوصيل المجاني متاح داخل نفس المدينة."
                  : "Customers order from the pickup point selected here, with free delivery within the same city."}
              </p>
              <div className="space-y-2">
                <Label htmlFor={`${fieldId}-pickup-type`}>{isAr ? "طريقة تحديد الاستلام" : "Pickup source"}</Label>
                <select
                  id={`${fieldId}-pickup-type`}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={manualPickup ? "manual" : "branch"}
                  disabled={saving || !circleDraft}
                  onChange={(event) => {
                    const manual = event.target.value === "manual";
                    setCircleDraft((prev) => prev ? {
                      ...prev, branchId: null, pickup: null,
                      manualPickup: manual ? { name: "", address: "", lat: null, lng: null } : null,
                    } : prev);
                  }}
                >
                  <option value="branch">{isAr ? "فرع من مطاعم مكانك" : "Makanak restaurant branch"}</option>
                  <option value="manual">{isAr ? "مطعم خارج التطبيق بموقع ثابت" : "External restaurant with a fixed pickup point"}</option>
                </select>
              </div>
              {manualPickup ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`${fieldId}-restaurant`}>{isAr ? "اسم المطعم" : "Restaurant name"}</Label>
                    <Input id={`${fieldId}-restaurant`} maxLength={80} value={manualPickup.name} disabled={saving}
                      onChange={(event) => updateManualPickup({ name: event.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${fieldId}-pickup-address`}>{isAr ? "عنوان الاستلام" : "Pickup address"}</Label>
                    <Input id={`${fieldId}-pickup-address`} maxLength={200} value={manualPickup.address} disabled={saving}
                      onChange={(event) => updateManualPickup({ address: event.target.value })} />
                  </div>
                  <p className="md:col-span-2 text-sm" aria-live="polite">
                    {manualPickup.lat != null && manualPickup.lng != null
                      ? <>{isAr ? "نقطة الاستلام المختارة" : "Selected pickup"} <bdi dir="ltr">{manualPickup.lat}, {manualPickup.lng}</bdi></>
                      : (isAr ? "البحث بيقرّب الخريطة بس. اضغط على مكان المطعم نفسه داخل منطقة استلام شغالة في المدينة." : "Search to move the map, then tap the restaurant inside an active pickup zone.")}
                  </p>
                  <MapPointerInput
                    clickToPin
                    className="md:col-span-2"
                    value={manualPickup.lat != null && manualPickup.lng != null ? { lat: manualPickup.lat, lng: manualPickup.lng } : null}
                    onChange={(point) => { if (!saving) updateManualPickup({ lat: point?.lat ?? null, lng: point?.lng ?? null }); }}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor={`${fieldId}-branch-search`}>{isAr ? "ابحث عن مطعم أو فرع" : "Search restaurants and branches"}</Label>
                  <Input id={`${fieldId}-branch-search`} value={branchSearch} disabled={saving} onChange={(event) => setBranchSearch(event.target.value)} />
                  <Label htmlFor={`${fieldId}-branch`}>{isAr ? "فرع الاستلام" : "Pickup branch"}</Label>
                  <select
                    id={`${fieldId}-branch`}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={circleDraft?.branchId ?? ""}
                    disabled={saving || !circleDraft}
                    onChange={(event) => setCircleDraft((prev) => prev ? { ...prev, branchId: Number(event.target.value) || null, pickup: null } : prev)}
                  >
                    <option value="">{branches.isFetching ? (isAr ? "جاري تحميل الفروع…" : "Loading branches…") : (isAr ? "اختار فرع" : "Choose a branch")}</option>
                    {circleDraft?.branchId && !selectedBranchInResults && (
                      <option value={circleDraft.branchId}>
                        {savedPickup ? `${getLocalizedText(savedPickup.name, locale)} · ${savedPickup.address}` : `#${circleDraft.branchId}`}
                      </option>
                    )}
                    {branches.data?.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {getLocalizedText(branch.Store.name, locale)} · {getLocalizedText(branch.name, locale)} · {branch.address}
                      </option>
                    ))}
                  </select>
                  {branches.isError && <p className="text-xs text-destructive">{isAr ? "تعذّر تحميل فروع المدينة" : "Could not load the city's branches"}</p>}
                </div>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-expires`}>{isAr ? "آخر يوم للعرض بتوقيت القاهرة (اختياري)" : "Last offer day in Cairo time (optional)"}</Label>
                  <Input id={`${fieldId}-expires`} type="date" min={today} value={circleDraft?.expiresAt ?? ""} disabled={saving || !circleDraft}
                    onChange={(event) => setCircleDraft((prev) => prev ? { ...prev, expiresAt: event.target.value } : prev)} />
                  {draftExpired && <p className="text-xs text-destructive">{expiredMessage}</p>}
                  {circleDraft?.expiresAt && <Button type="button" variant="outline" size="sm" disabled={saving}
                    onClick={() => setCircleDraft((prev) => prev && { ...prev, expiresAt: "" })}>
                    {isAr ? "مسح التاريخ · بدون انتهاء" : "Clear expiry date"}
                  </Button>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-text`}>
                    {isAr ? "نص الدايرة (اختياري)" : "Circle text (optional)"}
                  </Label>
                  <Input
                    id={`${fieldId}-text`}
                    value={circleDraft?.text ?? ""}
                    maxLength={40}
                    disabled={saving || !circleDraft}
                    onChange={(event) =>
                      setCircleDraft((prev) =>
                        prev ? { ...prev, text: event.target.value } : prev,
                      )
                    }
                  />
                </div>
                <CourierCircleImageField
                  isAr={isAr}
                  image={circleDraft?.image ?? ""}
                  file={imageFile}
                  disabled={saving || !circleDraft}
                  onChange={(file) => {
                    setImageFile(file);
                    if (!file) setCircleDraft((prev) => prev && { ...prev, image: "" });
                  }}
                />
              </div>
              <Button onClick={saveCircleDetails} disabled={saving || !circleDraft}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isAr ? "حفظ بيانات الدايرة" : "Save circle details"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function CourierEstimateEditor({ value, saving, onSave }: {
  value: DeliveryEstimate | null;
  saving: boolean;
  onSave: (next: DeliveryEstimate | null) => void;
}) {
  const isAr = useLocale() === "ar";
  const id = useId();
  const [from, setFrom] = useState(value ? String(value.minMinutes) : "");
  const [to, setTo] = useState(value && value.maxMinutes !== value.minMinutes ? String(value.maxMinutes) : "");
  const estimate = courierEstimate(from, to);
  const invalid = !estimate && !!(from.trim() || to.trim());
  const unchanged = estimate?.minMinutes === value?.minMinutes && estimate?.maxMinutes === value?.maxMinutes;
  const single = estimate?.minMinutes === estimate?.maxMinutes;

  return (
    <section aria-labelledby={id} className="space-y-3 rounded-xl border p-4">
      <h3 id={id} className="flex items-center gap-2 text-sm font-bold">
        <Clock3 className="size-4 text-orange-500" aria-hidden />
        {isAr ? "وقت التوصيل المتوقع" : "Estimated delivery time"}
      </h3>
      <p className="text-sm text-muted-foreground">
        {isAr
          ? "يظهر لعملاء المدينة في خدمات المندوب الخاص. لعرض مدة واحدة، اكتب عدد الدقائق في الخانة الأولى فقط."
          : "Shown for private courier services in this city. For a single estimate, fill in only the first field."}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor={id + "-from"}>{isAr ? "من (دقيقة)" : "From (minutes)"}</Label>
          <Input id={id + "-from"} className="w-36" inputMode="numeric" placeholder="30"
            value={from} disabled={saving} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id + "-to"}>{isAr ? "إلى (اختياري)" : "To (optional)"}</Label>
          <Input id={id + "-to"} className="w-36" inputMode="numeric" placeholder="45"
            value={to} disabled={saving} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button type="button" disabled={saving || !estimate || unchanged} onClick={() => estimate && onSave(estimate)}>
          {isAr ? "حفظ الوقت" : "Save time"}
        </Button>
        {value && (
          <Button type="button" variant="outline" disabled={saving} onClick={() => onSave(null)}>
            {isAr ? "إخفاء الوقت" : "Hide time"}
          </Button>
        )}
      </div>
      <p aria-live="polite" className={invalid ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {invalid ? (isAr ? "أدخل دقائق صحيحة من 1 إلى 1440، والنهاية لا تقل عن البداية." : "Use whole minutes from 1 to 1440, in ascending order.")
          : estimate ? (isAr
            ? (single ? `حوالي ${estimate.minMinutes} دقيقة` : `من ${estimate.minMinutes} إلى ${estimate.maxMinutes} دقيقة`)
            : (single ? `About ${estimate.minMinutes} min` : `${estimate.minMinutes}–${estimate.maxMinutes} min`))
          : value ? (isAr ? "اضغط إخفاء الوقت لإزالته." : "Choose Hide time to remove the estimate.")
          : (isAr ? "الوقت غير ظاهر للعملاء حالياً." : "No estimate is shown.")}
      </p>
    </section>
  );
}
