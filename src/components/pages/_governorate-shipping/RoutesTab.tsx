import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Calendar, Pencil, Plus, RefreshCw, Save, Trash2, Truck, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  formatCityLabel,
  ShippingGovernorate,
  ShippingRoute,
  ShippingScheduleConfig,
  ShippingType,
  shippingTypeLabel,
  ShippingVillage,
  WEEKDAY_OPTIONS,
  WeekdayKey,
} from "./types";

interface RoutesTabProps {
  effectiveCityId: number | null;
  isCityAdmin: boolean;
  govsList: ShippingGovernorate[];
  villagesList: ShippingVillage[];
  citiesList: Array<{ id: number; name: any }>;
}

export function RoutesTab({
  effectiveCityId,
  isCityAdmin,
  govsList,
  villagesList,
  citiesList,
}: RoutesTabProps) {
  const [typeFilter, setTypeFilter] = useState<"ALL" | ShippingType>("ALL");

  // Weekly Scheduled Dispatch Config state (per city + shippingType)
  const [scheduleType, setScheduleType] = useState<ShippingType>("GOVERNORATE");
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedDays, setSchedDays] = useState<WeekdayKey[]>([]);
  const [scheduleDraftScope, setScheduleDraftScope] = useState("");
  const scheduleScope = `${effectiveCityId}:${scheduleType}`;
  const [schedCutoffHour, setSchedCutoffHour] = useState<string>("14");
  const [schedNotesAr, setSchedNotesAr] = useState<string>("");

  const {
    data: scheduleRes,
    isLoading: isScheduleLoading,
    refetch: refetchSchedule,
  } = useQuery({
    enabled: effectiveCityId != null,
    queryKey: ["governorateShippingSchedule", effectiveCityId, scheduleType],
    queryFn: async () => {
      const params: Record<string, string> = { shippingType: scheduleType };
      if (effectiveCityId) params.cityId = String(effectiveCityId);
      return fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingSchedule"],
        method: "GET",
        params,
      });
    },
  });

  const scheduleData: ShippingScheduleConfig | null = useMemo(
    () => {
      const data = scheduleRes?.data as ShippingScheduleConfig | undefined;
      return data?.cityId === effectiveCityId && data?.shippingType === scheduleType ? data : null;
    },
    [scheduleRes, effectiveCityId, scheduleType],
  );

  useEffect(() => {
    if (!scheduleData) return;
    setScheduleDraftScope(scheduleScope);
    setSchedEnabled(Boolean(scheduleData.isScheduledEnabled));
    setSchedDays(
      Array.isArray(scheduleData.dispatchDays) && scheduleData.dispatchDays.length > 0
        ? scheduleData.dispatchDays
        : [],
    );
    setSchedCutoffHour(String(scheduleData.cutoffHour ?? 14));
    setSchedNotesAr(scheduleData.notesAr || "");
  }, [scheduleData, scheduleScope]);

  const canEditSchedule = scheduleData != null && scheduleDraftScope === scheduleScope;

  const toggleDay = (day: WeekdayKey) => {
    setSchedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const saveScheduleMutation = useMutation({
    mutationFn: async () => {
      if (!effectiveCityId || !canEditSchedule) throw new Error("اختار مدينة لتحميل جدول الشحن");
      const body: Record<string, any> = {
        shippingType: scheduleType,
        isScheduledEnabled: schedEnabled,
        dispatchDays: schedDays,
        cutoffHour: Number(schedCutoffHour || 14),
        notesAr: schedNotesAr.trim(),
        cityId: effectiveCityId,
      };
      return fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingSchedule"],
        // PATCH uses the governorate-shipping "edit" permission every shipping
        // role already has (there is no PUT permission), so city admins can save.
        method: "PATCH",
        body,
      });
    },
    onSuccess: (res: any) => {
      if (res?.success === false) {
        toast.error(res?.message || "فشل حفظ جدول أيام الشحن بالحجز");
        return;
      }
      toast.success("تم حفظ أيام ومواعيد الشحن بالحجز بنجاح");
      refetchSchedule();
    },
    onError: (err: any) =>
      toast.error(err?.message || "فشل حفظ جدول أيام الشحن بالحجز"),
  });

  // Modal state (shared Add & Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<ShippingRoute | null>(null);
  const [formType, setFormType] = useState<ShippingType>("GOVERNORATE");
  const [formCityId, setFormCityId] = useState<string>(
    effectiveCityId ? String(effectiveCityId) : "",
  );
  const [fromLoc, setFromLoc] = useState("");
  const [toLoc, setToLoc] = useState("");
  const [fromCenter, setFromCenter] = useState("");
  const [toCenter, setToCenter] = useState("");
  const [instantEnabled, setInstantEnabled] = useState<boolean>(true);
  const [price, setPrice] = useState<string>("80");
  // 16 Dec: before / after the discount, the offer switch, the route's service fee.
  const [originalPrice, setOriginalPrice] = useState("");
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [routeServiceFee, setRouteServiceFee] = useState("");
  const [addGlobalFee, setAddGlobalFee] = useState(false);
  const [estimatedDelivery, setEstimatedDelivery] = useState("خلال 24 ساعة");
  const [scheduledEnabled, setScheduledEnabled] = useState<boolean>(false);
  const [scheduledPrice, setScheduledPrice] = useState<string>("");
  const [scheduledEstimatedDelivery, setScheduledEstimatedDelivery] = useState("");
  const [customDays, setCustomDays] = useState(false);
  const [routeDays, setRouteDays] = useState<WeekdayKey[]>([]);
  const missingDays = scheduledEnabled && customDays && !routeDays.length;
  const [cargoDescription, setCargoDescription] = useState("");
  const [maxWeightKg, setMaxWeightKg] = useState("");
  const [extraPricePerKg, setExtraPricePerKg] = useState("0");

  const {
    data: routesResponse,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["governorateShippingRoutes", effectiveCityId, typeFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (effectiveCityId) params.cityId = String(effectiveCityId);
      if (typeFilter !== "ALL") params.shippingType = typeFilter;
      return fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingRoutes"],
        method: "GET",
        params,
      });
    },
  });

  const [routeSearch, setRouteSearch] = useState("");
  const routesList = useMemo(() => {
    const rows: ShippingRoute[] = Array.isArray(routesResponse?.data) ? routesResponse.data : [];
    const query = routeSearch.trim().toLowerCase();
    return rows.filter(route => (!effectiveCityId || route.cityId === effectiveCityId) &&
      (!query || [route.fromGovernorate, route.fromCenter, route.toGovernorate, route.toCenter,
        route.City && formatCityLabel(route.City)].some(part => part?.toLowerCase().includes(query))));
  }, [routesResponse, effectiveCityId, routeSearch]);

  const sameGovernorate = formType === "GOVERNORATE" && !!fromLoc && fromLoc === toLoc;
  const invalidPair = fromLoc === toLoc &&
    (!sameGovernorate || !fromCenter || !toCenter || fromCenter === toCenter);

  // Selected Governorate objects for center dropdowns
  const fromGovObj = useMemo(
    () => govsList.find((g) => g.nameAr === fromLoc),
    [govsList, fromLoc],
  );
  const toGovObj = useMemo(
    () => govsList.find((g) => g.nameAr === toLoc),
    [govsList, toLoc],
  );
  const fromCenters = useMemo(
    () => (fromGovObj?.Centers || fromGovObj?.centers || []).filter((c) => c.isActive),
    [fromGovObj],
  );
  const toCenters = useMemo(
    () => (toGovObj?.Centers || toGovObj?.centers || []).filter((c) => c.isActive),
    [toGovObj],
  );

  // Filtered villages for selected city in modal (Super Admin may pick a city in modal)
  const modalVillages = useMemo(() => {
    const cid = isCityAdmin
      ? effectiveCityId
      : formCityId
        ? Number(formCityId)
        : effectiveCityId;
    if (!cid) return [];
    return villagesList.filter((v) => v.cityId === cid && v.isActive);
  }, [villagesList, formCityId, effectiveCityId, isCityAdmin]);

  const openCreateModal = (defaultType?: ShippingType) => {
    const chosenType = defaultType || (typeFilter === "VILLAGE" ? "VILLAGE" : "GOVERNORATE");
    setEditingRoute(null);
    setFormType(chosenType);
    setFormCityId(effectiveCityId ? String(effectiveCityId) : "");
    setFromLoc("");
    setToLoc("");
    setFromCenter("");
    setToCenter("");
    setInstantEnabled(true);
    setPrice("");
    setOriginalPrice("");
    setDiscountEnabled(false);
    setRouteServiceFee("");
    setAddGlobalFee(false);
    setEstimatedDelivery("");
    setScheduledEnabled(false);
    setScheduledPrice("");
    setScheduledEstimatedDelivery("");
    setCustomDays(false);
    setRouteDays([]);
    setCargoDescription("");
    setMaxWeightKg("");
    setExtraPricePerKg("0");
    setIsModalOpen(true);
  };

  const openEditModal = (route: ShippingRoute) => {
    setEditingRoute(route);
    setFormType(route.shippingType || "GOVERNORATE");
    setFormCityId(String(route.cityId ?? effectiveCityId ?? ""));
    setFromLoc(route.fromGovernorate);
    setToLoc(route.toGovernorate);
    setFromCenter(route.fromCenter || "");
    setToCenter(route.toCenter || "");
    setInstantEnabled(route.instantEnabled !== false);
    setPrice(String(route.price));
    setOriginalPrice(route.originalPrice != null ? String(route.originalPrice) : "");
    setDiscountEnabled(Boolean(route.discountEnabled));
    setRouteServiceFee(route.serviceFee != null ? String(route.serviceFee) : "");
    setAddGlobalFee(Boolean(route.addGlobalFee));
    setEstimatedDelivery(route.estimatedDelivery || "");
    setScheduledEnabled(Boolean(route.scheduledEnabled));
    setScheduledPrice(
      route.scheduledPrice != null ? String(route.scheduledPrice) : "",
    );
    setScheduledEstimatedDelivery(route.scheduledEstimatedDelivery || "");
    setCustomDays(Boolean(route.scheduledDispatchDays?.length));
    setRouteDays(route.scheduledDispatchDays ?? []);
    setCargoDescription(route.cargoDescription || "");
    setMaxWeightKg(route.maxWeightKg != null ? String(route.maxWeightKg) : "");
    setExtraPricePerKg(
      route.extraPricePerKg != null ? String(route.extraPricePerKg) : "0",
    );
    setIsModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!formCityId || (effectiveCityId && Number(formCityId) !== effectiveCityId))
        throw new Error("اختار مدينة المسار");
      if (!fromLoc || !toLoc || invalidPair) throw new Error("اختار نقطتين مختلفتين للاستلام والتسليم");
      if (instantEnabled && (!price.trim() || !Number.isFinite(Number(price)) || Number(price) < 0)) {
        throw new Error("يرجى إدخال سعر الشحن الفوري");
      }
      if (!instantEnabled && !scheduledEnabled) {
        throw new Error("يجب تفعيل الشحن الفوري أو الشحن بالحجز على الأقل");
      }
      if (originalPrice.trim() && (Number(originalPrice) < 0 || Number(price) > Number(originalPrice))) {
        throw new Error("السعر بعد الخصم مينفعش يكون أكبر من السعر الأساسي");
      }
      if (scheduledEnabled && (!scheduledPrice.trim() || Number(scheduledPrice) < 0)) {
        throw new Error("يرجى إدخال سعر الشحن بالحجز");
      }
      if (missingDays) throw new Error("اختار يوم إرسال واحد على الأقل");

      const rows: ShippingRoute[] = Array.isArray(routesResponse?.data) ? routesResponse.data : [];
      if (rows.some(r => r.id !== editingRoute?.id && r.cityId === Number(formCityId) &&
          r.shippingType === formType && r.fromGovernorate === fromLoc && r.toGovernorate === toLoc &&
          (r.fromCenter || "") === fromCenter && (r.toCenter || "") === toCenter)) {
        throw new Error("المسار موجود بالفعل في هذه المدينة. عدّل السعر من صف المسار.");
      }
      const payload: Record<string, any> = {
        shippingType: formType,
        fromGovernorate: fromLoc,
        toGovernorate: toLoc,
        fromCenter: formType === "GOVERNORATE" && fromCenter ? fromCenter : undefined,
        toCenter: formType === "GOVERNORATE" && toCenter ? toCenter : undefined,
        instantEnabled,
        price: Number(price || 0),
        originalPrice: originalPrice.trim() ? Number(originalPrice) : null,
        discountEnabled: discountEnabled && !!originalPrice.trim(),
        serviceFee: routeServiceFee.trim() ? Number(routeServiceFee) : null,
        addGlobalFee: routeServiceFee.trim() ? addGlobalFee : false,
        estimatedDelivery: estimatedDelivery.trim() || undefined,
        scheduledEnabled,
        scheduledDispatchDays: customDays ? routeDays : [],
        scheduledPrice:
          scheduledEnabled && scheduledPrice.trim()
            ? Number(scheduledPrice)
            : undefined,
        scheduledEstimatedDelivery:
          scheduledEnabled && scheduledEstimatedDelivery.trim()
            ? scheduledEstimatedDelivery.trim()
            : undefined,
        cargoDescription: cargoDescription.trim() || undefined,
        maxWeightKg: maxWeightKg.trim() ? Number(maxWeightKg) : (editingRoute ? null : undefined),
        extraPricePerKg: extraPricePerKg.trim() ? Number(extraPricePerKg) : 0,
      };
      if (!isCityAdmin) {
        payload.cityId = Number(formCityId);
      }

      if (editingRoute) {
        return fetchHelper({
          endPoint: [
            "governorateShipping",
            "govShippingAdmin",
            "govShippingRoutes",
            editingRoute.id,
          ],
          method: "PATCH",
          body: {
            ...payload,
            fromCenter: formType === "GOVERNORATE" ? fromCenter : "",
            toCenter: formType === "GOVERNORATE" ? toCenter : "",
            cargoDescription: cargoDescription.trim(),
            estimatedDelivery: estimatedDelivery.trim(),
            scheduledEstimatedDelivery: scheduledEstimatedDelivery.trim(),
          },
        });
      }

      return fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingRoutes"],
        method: "POST",
        body: payload,
      });
    },
    onSuccess: (res: any) => {
      if (res?.success === false) {
        toast.error(res?.message || "فشل حفظ المسار");
        return;
      }
      toast.success(editingRoute ? "تم تعديل مسار الشحن بنجاح" : "تم حفظ مسار الشحن بنجاح");
      setIsModalOpen(false);
      refetch();
    },
    onError: (err: any) => toast.error(err?.message || "فشل حفظ المسار"),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) =>
      fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingRoutes", id],
        method: "PATCH",
        body: { isActive },
      }),
    onSuccess: (res: any) => {
      if (res?.success === false) {
        toast.error(res?.message || "فشل تعديل الحالة");
        return;
      }
      refetch();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) =>
      fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingRoutes", id],
        method: "DELETE",
      }),
    onSuccess: (res: any) => {
      if (res?.success === false) {
        toast.error(res?.message || "فشل الحذف");
        return;
      }
      toast.success("تم حذف المسار بنجاح");
      refetch();
    },
  });

  return (
    <div className="space-y-6">
      {/* Weekly Dispatch Schedule Card (for Scheduled / Batch Shipping) */}
      <Card className="border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/30 dark:bg-emerald-950/10">
        <CardHeader className="pb-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
              <Calendar className="w-5 h-5 text-emerald-600" />
              <span>الجدول الأسبوعي الافتراضي للمدينة</span>
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              تقدر تحدد أيام مختلفة لكل مسار من زر «تعديل». تشغيل الحجز ووقت إغلاقه هنا بيسري على كل مسارات النوع المختار في المدينة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={scheduleType}
              disabled={effectiveCityId == null || saveScheduleMutation.isPending}
              onValueChange={(v) => {
                setScheduleDraftScope("");
                setScheduleType(v as ShippingType);
              }}
            >
              <SelectTrigger className="w-[155px] h-9 text-xs bg-white dark:bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="GOVERNORATE">شحن مدن</SelectItem>
                <SelectItem value="VILLAGE">شحن قرى</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2 rounded-lg border bg-white dark:bg-background px-3 py-1.5">
              <span className="text-xs font-bold">تفعيل الحجز</span>
              <Switch
                checked={schedEnabled}
                onCheckedChange={setSchedEnabled}
                disabled={!canEditSchedule || saveScheduleMutation.isPending}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {!effectiveCityId ? (
            <div className="text-sm text-muted-foreground">اختار مدينة علشان تضبط مواعيد الشحن بالحجز.</div>
          ) : isScheduleLoading ? (
            <div className="text-xs text-muted-foreground py-2">جاري تحميل جدول المواعيد...</div>
          ) : !canEditSchedule ? (
            <div className="text-sm text-muted-foreground">
              {scheduleRes?.message || "تعذّر تحميل جدول المدينة"}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold">أيام خروج الأوردرات في الأسبوع:</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSchedDays(["SATURDAY", "TUESDAY"])}
                      className="text-[11px] px-2 py-0.5 rounded border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 font-semibold"
                    >
                      افتراضي: سبت وتلات
                    </button>
                    <button
                      type="button"
                      onClick={() => setSchedDays(["SATURDAY"])}
                      className="text-[11px] px-2 py-0.5 rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-semibold"
                    >
                      يوم واحد (السبت)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {WEEKDAY_OPTIONS.map((day) => {
                    const active = schedDays.includes(day.key);
                    return (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => toggleDay(day.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                            : "bg-white dark:bg-background text-gray-600 border-gray-200 hover:border-emerald-300"
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold">آخر موعد لاستلام طلبات نفس اليوم (الساعة بتوقيت مصر):</label>
                  <Input
                    type="number"
                    min="0"
                    max="24"
                    value={schedCutoffHour}
                    onChange={(e) => setSchedCutoffHour(e.target.value)}
                    className="bg-white dark:bg-background"
                  />
                </div>

                <div className="space-y-1 md:col-span-2 flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="flex-1 space-y-1">
                    <label className="text-xs font-bold">ملاحظة تظهر للعملاء (اختياري):</label>
                    <Input
                      value={schedNotesAr}
                      onChange={(e) => setSchedNotesAr(e.target.value)}
                      placeholder="مثال: الشحن الاقتصادي يخرج أيام السبت والثلاثاء الساعة 2 ظهراً"
                      className="bg-white dark:bg-background"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={saveScheduleMutation.isPending || (schedEnabled && schedDays.length === 0)}
                    onClick={() => saveScheduleMutation.mutate()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 h-9 shrink-0"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saveScheduleMutation.isPending ? "جاري الحفظ..." : "حفظ المواعيد"}</span>
                  </Button>
                </div>
              </div>

              {scheduleData?.upcomingDates && scheduleData.upcomingDates.length > 0 && schedEnabled && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                  <span className="font-bold">أقرب رحلات متاحة:</span>
                  {scheduleData.upcomingDates.slice(0, 3).map((d) => (
                    <Badge
                      key={d.date}
                      variant="outline"
                      className="bg-white/80 dark:bg-background border-emerald-200 text-emerald-800 text-[10px]"
                    >
                      {d.labelAr}
                    </Badge>
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">مصفوفة الأسعار والمسارات (مدن وقرى)</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              حدّد أسعار المسارات لكل من الشحن الفوري والشحن بالحجز، مع أقصى وزن ونوع الحمولة لكل مسار
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input className="w-60 h-9 text-xs" value={routeSearch}
              placeholder="بحث بالمدينة أو نقطة الاستلام أو التسليم" aria-label="بحث عن مسار"
              onChange={e => setRouteSearch(e.target.value)} />
            <Select
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as "ALL" | ShippingType)}
            >
              <SelectTrigger className="w-[165px] h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">جميع المسارات</SelectItem>
                <SelectItem value="GOVERNORATE">مسارات المدن</SelectItem>
                <SelectItem value="VILLAGE">مسارات القرى</SelectItem>
              </SelectContent>
            </Select>

            <Button onClick={() => openCreateModal("GOVERNORATE")} size="sm" className="gap-1.5 text-xs">
              <Plus className="w-4 h-4" />
              <span>مسار مدن</span>
            </Button>

            <Button
              onClick={() => openCreateModal("VILLAGE")}
              size="sm"
              variant="secondary"
              className="gap-1.5 text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>مسار قرى</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-gray-500">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-primary" />
              جاري تحميل المسارات...
            </div>
          ) : routesList.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Truck className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-700" />
              <p className="font-semibold">{routeSearch.trim() ? "لا توجد مسارات مطابقة للبحث" : "لا توجد مسارات أسعار مضافة بعد"}</p>
            </div>
          ) : (
            <div className="overflow-x-auto" dir="rtl">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>النوع والمدينة</TableHead>
                    <TableHead>من</TableHead>
                    <TableHead>إلى</TableHead>
                    <TableHead>الأسعار (فوري / بالحجز)</TableHead>
                    <TableHead>الحمولة والوزن</TableHead>
                    <TableHead>المدة</TableHead>
                    <TableHead>تفعيل</TableHead>
                    <TableHead className="text-left">حذف</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {routesList.map((route) => {
                    const isVillage = route.shippingType === "VILLAGE";
                    const hasInstant = route.instantEnabled !== false;
                    const hasScheduled =
                      Boolean(route.scheduledEnabled) && route.scheduledPrice != null;
                    return (
                      <TableRow key={route.id}>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <Badge
                              variant="outline"
                              className={
                                isVillage
                                  ? "w-fit text-[10px] bg-orange-50 text-orange-700 border-orange-200"
                                  : "w-fit text-[10px] bg-sky-50 text-sky-700 border-sky-200"
                              }
                            >
                              {shippingTypeLabel(route.shippingType)}
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              {formatCityLabel(route.City)}
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-fit gap-1 px-2 text-xs text-primary"
                              aria-label={`تعديل مسار ${route.fromCenter || route.fromGovernorate} إلى ${route.toCenter || route.toGovernorate}`}
                              onClick={() => openEditModal(route)}
                            >
                              <Pencil className="size-3.5" /> تعديل
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-sm">{route.fromGovernorate}</div>
                          {route.fromCenter && (
                            <div className="text-xs text-primary">{route.fromCenter}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-bold text-sm">{route.toGovernorate}</div>
                          {route.toCenter && (
                            <div className="text-xs text-emerald-600 font-medium">
                              مركز: {route.toCenter}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-1 text-xs">
                              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              {hasInstant ? (
                                <span className="font-bold text-primary">
                                  فوري:{" "}
                                  {route.discountEnabled && Number(route.originalPrice) > Number(route.price) ? (
                                    <>
                                      <s className="text-muted-foreground font-normal">{route.originalPrice}</s> {route.price} ج.م
                                      <Badge variant="secondary" className="ms-1 text-[10px]">
                                        خصم {Math.round(((Number(route.originalPrice) - Number(route.price)) / Number(route.originalPrice)) * 1000) / 10}%
                                      </Badge>
                                    </>
                                  ) : (
                                    <>{Number(route.originalPrice) > 0 ? route.originalPrice : route.price} ج.م</>
                                  )}
                                </span>
                              ) : (
                                <span className="text-muted-foreground line-through">فوري معطل</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 text-xs">
                              <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              {hasScheduled ? (
                                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                  بالحجز: {route.scheduledPrice} ج.م
                                  <span className="block text-xs font-normal">
                                    {route.scheduledDispatchDays?.length
                                      ? WEEKDAY_OPTIONS.filter(d => route.scheduledDispatchDays?.includes(d.key))
                                          .map(d => d.label).join("، ")
                                      : "حسب جدول المدينة"}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">حجز غير مفعل</span>
                              )}
                            </div>
                            {Number(route.extraPricePerKg) > 0 && (
                              <div className="text-[10px] text-muted-foreground">
                                +{route.extraPricePerKg} ج.م/كجم
                              </div>
                            )}
                            {route.serviceFee != null && (
                              <div className="text-[10px] text-muted-foreground">
                                رسوم خدمة المسار: {route.serviceFee} ج.م{route.addGlobalFee ? " + الرسوم العامة" : ""}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[190px]">
                          {route.cargoDescription && (
                            <div className="text-xs truncate font-medium">
                              {route.cargoDescription}
                            </div>
                          )}
                          <div className="text-[11px] text-muted-foreground">
                            {route.maxWeightKg ? `حد أقصى: ${route.maxWeightKg} كجم` : "وزن مفتوح"}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {route.estimatedDelivery || "—"}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={route.isActive}
                            onCheckedChange={(checked) =>
                              toggleMutation.mutate({ id: route.id, isActive: checked })
                            }
                          />
                        </TableCell>
                        <TableCell className="text-left">
                          <div className="flex items-center gap-1 justify-end">
                            <Button
                              aria-label="حذف المسار"
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-rose-500 hover:bg-rose-50"
                              onClick={() => {
                                if (confirm("هل أنت متأكد من حذف هذا المسار؟")) {
                                  deleteMutation.mutate(route.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ADD / EDIT ROUTE MODAL */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent dir="rtl" className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-primary" />
              <span>{editingRoute ? "تعديل مسار الشحن" : "إضافة مسار شحن جديد"}</span>
            </DialogTitle>
            <DialogDescription>
              تحكم كامل في نوع الشحن (مدن بمراكزها أو قرى المدينة) والأسعار والحمولة والوزن
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Shipping Type Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormType("GOVERNORATE");
                  setFromLoc("");
                  setToLoc("");
                  setFromCenter("");
                  setToCenter("");
                }}
                className={`p-2.5 rounded-lg border text-xs font-bold transition ${
                  formType === "GOVERNORATE"
                    ? "bg-sky-50 border-sky-500 text-sky-800"
                    : "border-gray-200 text-gray-600"
                }`}
              >
                شحن مدن (مدن ومراكز)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormType("VILLAGE");
                  setFromLoc("");
                  setToLoc("");
                  setFromCenter("");
                  setToCenter("");
                }}
                className={`p-2.5 rounded-lg border text-xs font-bold transition ${
                  formType === "VILLAGE"
                    ? "bg-orange-50 border-orange-500 text-orange-800"
                    : "border-gray-200 text-gray-600"
                }`}
              >
                شحن قرى (مناطق المدينة)
              </button>
            </div>

            {!isCityAdmin && !editingRoute?.cityId && (
              <div className="space-y-1">
                <label className="text-xs font-bold">المدينة المقدمة للخدمة:</label>
                <Select
                  value={formCityId}
                  disabled={editingRoute?.cityId != null || effectiveCityId != null}
                  onValueChange={(v) => {
                    setFormCityId(v);
                    if (formType === "VILLAGE") {
                      setFromLoc("");
                      setToLoc("");
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="اختر المدينة" />
                  </SelectTrigger>
                  <SelectContent>
                    {citiesList.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {formatCityLabel(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <p className="text-xs text-muted-foreground">كل اتجاه له سعر مستقل. للعودة أضف مسارًا آخر بنقطتي استلام وتسليم معكوستين.</p>
            {sameGovernorate && invalidPair && (
              <p role="alert" className="text-sm text-amber-600">للشحن داخل نفس المدينة اختر مركزين أو منطقتين مختلفتين.</p>
            )}
            {formType === "GOVERNORATE" ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold">من مدينة (الانطلاق):</label>
                    <Select
                      value={fromLoc}
                      onValueChange={(val) => {
                        setFromLoc(val);
                        setFromCenter("");
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر مدينة الانطلاق" />
                      </SelectTrigger>
                      <SelectContent>
                        {govsList.filter(g => g.isActive).map((g) => (
                          <SelectItem key={g.id} value={g.nameAr}>
                            {g.nameAr}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold">مركز الانطلاق</label>
                    <Select
                      value={fromCenter || "__all__"}
                      onValueChange={(v) => setFromCenter(v === "__all__" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="المدينة كلها" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">كل المدينة</SelectItem>
                        {fromCenters.map((c) => (
                          <SelectItem key={c.id} value={c.nameAr}>
                            {c.nameAr}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold">إلى مدينة (الوجهة):</label>
                    <Select
                      value={toLoc}
                      onValueChange={(val) => {
                        setToLoc(val);
                        setToCenter("");
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="اختر مدينة الوجهة" />
                      </SelectTrigger>
                      <SelectContent>
                        {govsList.filter(g => g.isActive).map((g) => (
                          <SelectItem key={g.id} value={g.nameAr}>
                            {g.nameAr}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold">مركز/حي الوجهة</label>
                    <Select
                      value={toCenter || "__all__"}
                      onValueChange={(v) => setToCenter(v === "__all__" ? "" : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="كل المدينة (أو مركز محدد)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">كل المدينة (عام)</SelectItem>
                        {toCenters.map((c) => (
                          <SelectItem key={c.id} value={c.nameAr}>
                            {c.nameAr}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold">من قرية / منطقة:</label>
                  <Select value={fromLoc} onValueChange={v => { setFromLoc(v); if (toLoc === v) setToLoc(""); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر قرية الانطلاق" />
                    </SelectTrigger>
                    <SelectContent>
                      {modalVillages.filter(v => v.isPickupOrigin).map((v) => (
                        <SelectItem key={v.id} value={v.nameAr}>
                          {v.nameAr}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold">إلى قرية / منطقة:</label>
                  <Select value={toLoc} onValueChange={setToLoc}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر قرية الوجهة" />
                    </SelectTrigger>
                    <SelectContent>
                      {modalVillages.filter(v => v.nameAr !== fromLoc).map((v) => (
                        <SelectItem key={v.id} value={v.nameAr}>
                          {v.nameAr}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {!modalVillages.some(v => v.isPickupOrigin) && (
                  <p className="col-span-2 text-xs text-amber-600">
                    اختار المدينة وفعّل نقطة استلام واحدة على الأقل من «القرى والمناطق».
                  </p>
                )}
              </div>
            )}

            {/* Dual Mode Pricing: Instant vs Scheduled */}
            <div className="p-3 rounded-lg border bg-amber-50/40 dark:bg-amber-950/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span>الشحن الفوري</span>
                </div>
                <Switch
                  checked={instantEnabled}
                  onCheckedChange={setInstantEnabled}
                />
              </div>

              {instantEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold">السعر الأساسي قبل الخصم (ج.م):</label>
                    <Input
                      type="number"
                      min="0"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      placeholder="اختياري، مثال: 150"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold">
                      {originalPrice.trim() ? "السعر بعد الخصم (ج.م):" : "سعر الشحن الفوري (ج.م):"}
                    </label>
                    <Input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </div>
                  {originalPrice.trim() && (
                    <div className="col-span-2 flex items-center justify-between rounded-md border bg-background p-2 text-xs">
                      <span>
                        {Number(originalPrice) > Number(price || 0)
                          ? `الخصم ${Math.round((Number(originalPrice) - Number(price || 0)) * 100) / 100} ج.م (${Math.round(((Number(originalPrice) - Number(price || 0)) / Number(originalPrice)) * 1000) / 10}%)`
                          : "مفيش خصم (السعرين زي بعض)"}
                        {" · "}
                        {discountEnabled ? "العميل هيدفع السعر بعد الخصم" : "الخصم متوقف: العميل هيدفع السعر الأساسي"}
                      </span>
                      <span className="flex items-center gap-1">
                        تفعيل الخصم
                        <Switch checked={discountEnabled} onCheckedChange={setDiscountEnabled} />
                      </span>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-xs font-bold">رسوم خدمة الشحن للمسار (ج.م):</label>
                    <Input
                      type="number"
                      min="0"
                      value={routeServiceFee}
                      onChange={(e) => setRouteServiceFee(e.target.value)}
                      placeholder="فاضي = الرسوم العامة"
                    />
                  </div>
                  <div className="flex items-end pb-2 text-xs">
                    {routeServiceFee.trim() && (
                      <label className="flex items-center gap-2">
                        <Switch checked={addGlobalFee} onCheckedChange={setAddGlobalFee} />
                        ضيف الرسوم العامة كمان
                      </label>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold">المدة المتوقعة للفوري:</label>
                    <Input
                      value={estimatedDelivery}
                      onChange={(e) => setEstimatedDelivery(e.target.value)}
                      placeholder="مثال: خلال 24 ساعة"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg border bg-emerald-50/40 dark:bg-emerald-950/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>الشحن بالحجز (أيام الخروج المحددة أسبوعياً)</span>
                </div>
                <Switch
                  checked={scheduledEnabled}
                  onCheckedChange={setScheduledEnabled}
                />
              </div>

              {scheduledEnabled && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold">سعر الشحن بالحجز (ج.م):</label>
                    <Input
                      type="number"
                      min="0"
                      value={scheduledPrice}
                      onChange={(e) => setScheduledPrice(e.target.value)}
                      placeholder="مثال: 50"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold">مدة التوصيل بعد الإرسال (اختياري)</label>
                    <Input
                      value={scheduledEstimatedDelivery}
                      onChange={(e) => setScheduledEstimatedDelivery(e.target.value)}
                      placeholder="مثال خلال ٢٤ ساعة"
                    />
                  </div>
                  <fieldset className="col-span-2 min-w-0 space-y-2">
                    <legend className="text-sm font-bold">أيام إرسال الشحنات على المسار ده</legend>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                      {["حسب جدول المدينة", "أيام خاصة بالمسار"].map((label, index) => (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={customDays === Boolean(index)}
                          className="rounded-md px-1 py-2 text-xs aria-pressed:bg-background aria-pressed:font-bold aria-pressed:text-emerald-700 aria-pressed:shadow-sm dark:aria-pressed:text-emerald-400"
                          onClick={() => setCustomDays(Boolean(index))}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {customDays && (
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAY_OPTIONS.map(({ key, label }) => (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={routeDays.includes(key)}
                            className="rounded-full border bg-background px-3 py-2 text-xs aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white"
                            onClick={() => setRouteDays(days => days.includes(key)
                              ? days.filter(day => day !== key) : [...days, key])}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    {missingDays && <p className="text-xs text-amber-700">اختار يوم إرسال واحد على الأقل.</p>}
                    {scheduleData && scheduleType === formType && effectiveCityId === Number(formCityId) && (
                      !scheduleData.isScheduledEnabled
                        ? <p className="text-xs text-amber-700">الحجز متوقف للمدينة. فعّله من جدول المدينة عشان المواعيد تظهر للعميل.</p>
                        : !customDays && <p className="text-xs text-muted-foreground">
                            أيام المدينة الحالية {WEEKDAY_OPTIONS.filter(d => scheduleData.dispatchDays.includes(d.key))
                              .map(d => d.label).join("، ")}
                          </p>
                    )}
                  </fieldset>
                </div>
              )}
            </div>

            <div className="p-3 rounded-lg border bg-muted/30 space-y-3">
              <div className="text-xs font-bold text-primary">
                ضبط الحمولة والوزن على المسار (اختياري)
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">وصف الحمولة المسموحة:</label>
                <Input
                  value={cargoDescription}
                  onChange={(e) => setCargoDescription(e.target.value)}
                  placeholder="مثال: كراتين وأوراق وأجهزة منزلية خفيفة"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">أقصى وزن مسموح (كجم):</label>
                  <Input
                    type="number"
                    min="0"
                    value={maxWeightKg}
                    onChange={(e) => setMaxWeightKg(e.target.value)}
                    placeholder="اتركه فارغ لوزن مفتوح"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">سعر لكل كيلو إضافي (ج.م):</label>
                  <Input
                    type="number"
                    min="0"
                    value={extraPricePerKg}
                    onChange={(e) => setExtraPricePerKg(e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 bg-background py-2">
            <Button
              className="w-full"
              disabled={
                !fromLoc ||
                !toLoc ||
                invalidPair ||
                missingDays ||
                (!instantEnabled && !scheduledEnabled) ||
                (scheduledEnabled && (!scheduledPrice.trim() || Number(scheduledPrice) < 0)) ||
                saveMutation.isPending
              }
              onClick={() => saveMutation.mutate()}
            >
              {editingRoute ? "حفظ التعديلات" : "حفظ المسار"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
