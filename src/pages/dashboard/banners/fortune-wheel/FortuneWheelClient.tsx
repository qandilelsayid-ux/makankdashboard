import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Check, ChevronsUpDown, Gift, Loader2, Pencil, Plus, Power, RotateCcw, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import { useApiQuery } from "@/hooks/useApiQuery";
import { matchesSearch } from "@/utils/arabicSearch";

type RewardType = "DISCOUNT" | "FREE_DELIVERY" | "FIXED_AMOUNT" | "NONE" | "CUSTOM";

type LocalizedText = string | { ar?: string; en?: string } | null | undefined;

type FortuneWheelSettings = {
  displayIntervalHours?: number | null;
  isEnabled?: boolean;
};

type FortuneWheelItem = {
  id: number;
  displayName?: LocalizedText;
  name?: LocalizedText;
  rewardType?: RewardType;
  rewardValue?: number | string | null;
  weight?: number | string | null;
  maxDiscount?: number | string | null;
  minOrderAmount?: number | string | null;
  maxOrderAmount?: number | string | null;
  rewardExpiryHours?: number | string | null;
  storeId?: number | null;
  cityId?: number | null;
  discountBearer?: "STORE" | "PLATFORM" | null;
  City?: {
    id: number;
    name: LocalizedText;
  } | null;
  Store?: {
    id: number;
    name: LocalizedText;
    logo?: string;
    cityId?: number | null;
  } | null;
  active?: boolean;
  isActive?: boolean;
};

type FortuneWheelForm = {
  displayNameAr: string;
  displayNameEn: string;
  rewardType: RewardType;
  rewardValue: string;
  weight: string;
  maxDiscount: string;
  minOrderAmount: string;
  maxOrderAmount: string;
  rewardExpiryHours: string;
  cityId: string;
  storeId: string;
  // Who pays a discount won with this prize: Makanak (from its commission) or the store.
  discountBearer: "STORE" | "PLATFORM";
};

const rewardTypes: RewardType[] = ["DISCOUNT", "FREE_DELIVERY", "FIXED_AMOUNT", "NONE", "CUSTOM"];
const intervalOptions = [1, 6, 12, 24, 48, 72];

const emptyForm: FortuneWheelForm = {
  displayNameAr: "",
  displayNameEn: "",
  rewardType: "DISCOUNT",
  rewardValue: "",
  weight: "1",
  maxDiscount: "",
  minOrderAmount: "",
  maxOrderAmount: "",
  rewardExpiryHours: "24",
  cityId: "all",
  storeId: "all",
  discountBearer: "PLATFORM"
};

const fixedRewardValues: Partial<Record<RewardType, string>> = {
  FREE_DELIVERY: "Free",
  NONE: "Try again"
};

function getLocalizedText(value: LocalizedText, locale: string) {
  if (!value) return "—";
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") {
        return parsed[locale as "ar" | "en"] || parsed.ar || parsed.en || value;
      }
    } catch {
      // ignore
    }
    return value;
  }
  return value[locale as "ar" | "en"] || value.ar || value.en || "—";
}

function getNumberOrNull(value: string) {
  if (value === "") return null;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

export default function FortuneWheelClient() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();

  const { data: settingsRes, refetch: refetchSettings } = useApiQuery({
    queryKey: ["fortuneWheelSettings"],
    endPoint: ["fortuneWheel", "fortuneWheelSettings"]
  });
  const { data: itemsRes, refetch: refetchItems } = useApiQuery({
    queryKey: ["fortuneWheelItems"],
    endPoint: ["fortuneWheel"],
    params: { limit: -1 }
  });
  const { data: storesRes } = useApiQuery({
    queryKey: ["fortuneWheelStores"],
    endPoint: ["storesPicker"],
    params: { limit: -1 }
  });
  const { data: citiesRes } = useApiQuery({
    queryKey: ["cities", "selector"],
    endPoint: ["cities"],
    params: { limit: 1000 }
  });

  const settings: FortuneWheelSettings | null = settingsRes?.data ?? null;
  const items: FortuneWheelItem[] = Array.isArray(itemsRes?.data)
    ? itemsRes.data
    : Array.isArray(itemsRes?.data?.data)
    ? itemsRes.data.data
    : [];
  const stores: Array<{ id: number; name: any; logo?: string; cityId?: number | null }> = Array.isArray(storesRes?.data)
    ? storesRes.data
    : Array.isArray(storesRes?.data?.data)
    ? storesRes.data.data
    : [];
  const cities: Array<{ id: number; name: any }> = Array.isArray(citiesRes?.data)
    ? citiesRes.data
    : Array.isArray(citiesRes?.data?.data)
    ? citiesRes.data.data
    : [];

  const refetchAll = () => { refetchSettings(); refetchItems(); };

  const [form, setForm] = useState<FortuneWheelForm>(emptyForm);
  const [storeSearch, setStoreSearch] = useState("");
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>("all");
  const [displayIntervalHours, setDisplayIntervalHours] = useState("24");
  const [isEnabled, setIsEnabled] = useState(true);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);

  // The picker endpoint returns every store; typing also asks the server,
  // which matches any part of the name in any Arabic spelling.
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [debouncedStoreSearch, setDebouncedStoreSearch] = useState("");
  const [pickedStores, setPickedStores] = useState<Record<string, { id: number; name: any; logo?: string; cityId?: number | null }>>({});
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedStoreSearch(storeSearch.trim()), 300);
    return () => clearTimeout(handle);
  }, [storeSearch]);
  const { data: storeSearchRes, isFetching: isSearchingStores } = useApiQuery({
    queryKey: ["fortuneWheelStoreSearch", debouncedStoreSearch],
    endPoint: ["storesPicker"],
    params: { search: debouncedStoreSearch, limit: 200 },
    enabled: debouncedStoreSearch.length > 0
  });
  const searchedStores: Array<{ id: number; name: any; logo?: string; cityId?: number | null }> =
    debouncedStoreSearch && Array.isArray(storeSearchRes?.data)
      ? storeSearchRes.data
      : debouncedStoreSearch && Array.isArray(storeSearchRes?.data?.data)
      ? storeSearchRes.data.data
      : [];

  const filteredStores = useMemo(() => {
    let list = [...new Map([...stores, ...searchedStores].map(s => [s.id, s])).values()];
    if (form.cityId !== "all") {
      const selectedCityNum = Number(form.cityId);
      list = list.filter(store => !store.cityId || store.cityId === selectedCityNum);
    }
    if (!storeSearch.trim()) return list;
    const term = storeSearch.trim();
    const serverMatches = new Set(searchedStores.map(s => s.id));
    return list.filter(store => {
      if (form.storeId && String(store.id) === String(form.storeId)) return true;
      if (serverMatches.has(store.id)) return true;
      return matchesSearch(term, store.name, String(store.id));
    });
  }, [stores, searchedStores, storeSearch, form.storeId, form.cityId]);

  const handleCityChange = (value: string) => {
    setForm(prev => {
      let nextStoreId = prev.storeId;
      if (value !== "all" && prev.storeId !== "all") {
        const currentStore = [...stores, ...Object.values(pickedStores)].find(s => String(s.id) === prev.storeId);
        if (currentStore?.cityId && String(currentStore.cityId) !== value) {
          nextStoreId = "all";
        }
      }
      return { ...prev, cityId: value, storeId: nextStoreId };
    });
  };

  const selectedStore =
    form.storeId && form.storeId !== "all"
      ? stores.find(s => String(s.id) === form.storeId) ??
        searchedStores.find(s => String(s.id) === form.storeId) ??
        pickedStores[form.storeId] ??
        null
      : null;

  const pickStore = (value: string) => {
    const store = filteredStores.find(s => String(s.id) === value);
    if (store) setPickedStores(prev => ({ ...prev, [value]: store }));
    handleStoreChange(value);
    setStorePickerOpen(false);
    setStoreSearch("");
  };

  const handleStoreChange = (value: string) => {
    setForm(prev => {
      let nextCityId = prev.cityId;
      if (value !== "all") {
        const selectedStore = [...stores, ...searchedStores, ...Object.values(pickedStores)].find(s => String(s.id) === value);
        if (selectedStore?.cityId) {
          nextCityId = String(selectedStore.cityId);
        }
      }
      return { ...prev, storeId: value, cityId: nextCityId };
    });
  };

  useEffect(() => {
    if (settings) {
      if (settings.displayIntervalHours !== undefined && settings.displayIntervalHours !== null) {
        setDisplayIntervalHours(String(settings.displayIntervalHours));
      }
      if (settings.isEnabled !== undefined && settings.isEnabled !== null) {
        setIsEnabled(settings.isEnabled);
      }
    }
  }, [settings]);

  const isFixedRewardValue = form.rewardType in fixedRewardValues;
  const currentRewardValue = isFixedRewardValue ? fixedRewardValues[form.rewardType] || "" : form.rewardValue;

  const sortedItems = useMemo(() => [...items].sort((a, b) => Number(a.id) - Number(b.id)), [items]);

  const filteredItems = useMemo(() => {
    if (selectedCityFilter === "all") return sortedItems;
    if (selectedCityFilter === "general") {
      return sortedItems.filter(item => !item.cityId && !item.Store?.cityId);
    }
    return sortedItems.filter(item => {
      const itemCity = item.cityId ?? item.Store?.cityId;
      return String(itemCity) === selectedCityFilter;
    });
  }, [sortedItems, selectedCityFilter]);

  const updateForm = <K extends keyof FortuneWheelForm>(field: K, value: FortuneWheelForm[K]) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingItemId(null);
  };

  const saveSettings = async (nextSettings: FortuneWheelSettings) => {
    setIsSavingSettings(true);
    const response = await fetchHelper({
      endPoint: ["fortuneWheel", "fortuneWheelSettings"],
      method: "PATCH",
      body: nextSettings,
      redirectOnUnauthorized: false
    });
    setIsSavingSettings(false);

    if (response?.success) {
      toast.success(t("Success"));
      refetchAll();
    } else {
      toast.error(response?.message || t("Something went wrong"));
    }
  };

  const handleIntervalChange = (value: string) => {
    setDisplayIntervalHours(value);
    saveSettings({ displayIntervalHours: Number(value), isEnabled });
  };

  const handleEnabledChange = (value: boolean) => {
    setIsEnabled(value);
    saveSettings({ displayIntervalHours: Number(displayIntervalHours), isEnabled: value });
  };

  const validate = () => {
    if (!form.displayNameAr.trim() || !form.displayNameEn.trim()) return t("fortuneNameRequired");
    if (form.rewardType === "DISCOUNT") {
      const value = Number(form.rewardValue);
      if (!value || value < 1 || value > 100) return t("fortuneDiscountRequired");
    }
    if (form.rewardType === "FIXED_AMOUNT" && (!Number(form.rewardValue) || Number(form.rewardValue) <= 0)) {
      return t("fortuneFixedAmountRequired");
    }


    const min = getNumberOrNull(form.minOrderAmount);
    const max = getNumberOrNull(form.maxOrderAmount);
    if (min !== null && max !== null && min > max) return t("fortuneMinMaxInvalid");
    return "";
  };

  const buildPayload = () => ({
    displayName: JSON.stringify({ ar: form.displayNameAr, en: form.displayNameEn }),
    rewardType: form.rewardType,
    rewardValue: ["FREE_DELIVERY", "NONE"].includes(form.rewardType) ? null : getNumberOrNull(form.rewardValue),
    weight: getNumberOrNull(form.weight) ?? 1,
    maxDiscount: getNumberOrNull(form.maxDiscount),
    minOrderAmount: getNumberOrNull(form.minOrderAmount),
    maxOrderAmount: getNumberOrNull(form.maxOrderAmount),
    rewardExpiryHours: getNumberOrNull(form.rewardExpiryHours) ?? 24,
    cityId: form.cityId === "all" ? null : Number(form.cityId) || null,
    storeId: form.storeId === "all" ? null : Number(form.storeId) || null,
    discountBearer: form.discountBearer,
    isActive: true,
    sortOrder: 0
  });

  const handleAddItem = async () => {
    const validationMessage = validate();
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }

    if (!form.displayNameAr.trim() || !form.displayNameEn.trim()) {
      toast.error(t("fortuneNameRequired"));
      return;
    }

    setIsSubmitting(true);
    const response = await fetchHelper({
      endPoint: editingItemId ? ["fortuneWheel", editingItemId] : ["fortuneWheel"],
      method: editingItemId ? "PATCH" : "POST",
      body: buildPayload(),
      redirectOnUnauthorized: false
    });
    setIsSubmitting(false);

    if (response?.success) {
      toast.success(t("Success"));
      resetForm();
      refetchAll();
    } else {
      toast.error(response?.message || t("Something went wrong"));
    }
  };

  const handleEditItem = (item: FortuneWheelItem) => {
    const displayName = item.displayName || item.name;
    // Ensure displayName is present and not empty in both locales
    const isEmpty =
      typeof displayName === "string"
        ? !displayName.trim()
        : !(displayName?.ar?.trim() || displayName?.en?.trim());
    if (isEmpty) {
      toast.error(t("displayNameMissing"));
      return;
    }
    const localizedName =
      typeof displayName === "string"
        ? { ar: displayName, en: displayName }
        : {
          ar: displayName?.ar || "",
          en: displayName?.en || "",
        };
    setEditingItemId(item.id);
    if (item.Store?.id) {
      const editedStore = item.Store;
      setPickedStores(prev => ({ ...prev, [String(editedStore.id)]: editedStore }));
    }
    setForm({
      displayNameAr: localizedName.ar,
      displayNameEn: localizedName.en,
      rewardType: item.rewardType ?? "DISCOUNT",
      rewardValue:
        item.rewardValue === null || item.rewardValue === undefined ? "" : String(item.rewardValue),
      weight: item.weight === null || item.weight === undefined ? "1" : String(item.weight),
      maxDiscount:
        item.maxDiscount === null || item.maxDiscount === undefined
          ? ""
          : String(item.maxDiscount),
      minOrderAmount:
        item.minOrderAmount === null || item.minOrderAmount === undefined
          ? ""
          : String(item.minOrderAmount),
      maxOrderAmount:
        item.maxOrderAmount === null || item.maxOrderAmount === undefined
          ? ""
          : String(item.maxOrderAmount),
      rewardExpiryHours:
        item.rewardExpiryHours === null || item.rewardExpiryHours === undefined
          ? "24"
          : String(item.rewardExpiryHours),
      cityId: item.cityId
        ? String(item.cityId)
        : item.Store?.cityId
        ? String(item.Store.cityId)
        : "all",
      storeId: item.storeId ? String(item.storeId) : "all",
      discountBearer: item.discountBearer === "STORE" ? "STORE" : "PLATFORM",
    });
  };
  // const handleDeleteItem = async (id: number) => {
  //   const response = await fetchHelper({
  //     endPoint: ["fortuneWheel", id],
  //     method: "DELETE"
  //   });

  //   if (response?.success) {
  //     toast.success(t("Deleted"));
  //     router.refresh();
  //   } else {
  //     toast.error(response?.message || t("Something went wrong"));
  //   }
  // };
  const handleDeleteItem = async (id: number) => {
    const response = await fetchHelper({
      endPoint: ["fortuneWheel", id],
      method: "DELETE",
      redirectOnUnauthorized: false
    });

    if (response?.success) {
      toast.success(t("Deleted"));
      refetchAll();
    } else {
      toast.error(response?.message || t("Something went wrong"));
    }
  };

  const handleToggleStatus = async (id: number) => {
    const response = await fetchHelper({
      endPoint: ["fortuneWheel", id, "toggleStatus"],
      method: "PATCH",
      redirectOnUnauthorized: false
    });

    if (response?.success) {
      toast.success(t("Success"));
      refetchAll();
    } else {
      toast.error(response?.message || t("Failed to change status"));
    }
  };

  return (
    <div className="grid gap-6">
      <Card className="overflow-hidden border-gray-200/80 bg-white dark:border-gray-800 dark:bg-slate-950">
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <RotateCcw className="h-5 w-5" />
                </span>
                {t("fortuneWheel")}
              </CardTitle>
              <CardDescription className="mt-2">{t("fortuneWheelDescription")}</CardDescription>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px]">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("appearanceInterval")}</label>
                <Select value={displayIntervalHours} onValueChange={handleIntervalChange} disabled={isSavingSettings}>
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder={t("appearanceInterval")} /></SelectTrigger>
                  <SelectContent>
                    {intervalOptions.map(interval => (
                      <SelectItem key={interval} value={String(interval)}>{interval} {t("hours")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex h-10 items-center gap-3 rounded-xl border px-4">
                <span className="text-sm font-medium">{t("enabled")}</span>
                <Switch checked={isEnabled} onCheckedChange={handleEnabledChange} disabled={isSavingSettings} />
              </div>
              <Badge variant="info" className="rounded-full">{t("connectedToApi")}</Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="grid gap-5">
          <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-slate-900/40">
            <div className="mb-4 flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" />
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">{t("addFortuneWheelRow")}</h2>
            </div>

            <div className="grid gap-3 lg:grid-cols-12">
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("titleAr")}</label>
                <Input value={form.displayNameAr} onChange={event => updateForm("displayNameAr", event.target.value)} placeholder={t("fortuneWheelItemNamePlaceholder")} />
              </div>
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("titleEn")}</label>
                <Input value={form.displayNameEn} onChange={event => updateForm("displayNameEn", event.target.value)} placeholder="10% discount" />
              </div>
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">
                  {locale === "ar" ? "المدينة المستهدفة" : "Target City"}
                </label>
                <Select value={form.cityId} onValueChange={handleCityChange}>
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue placeholder={locale === "ar" ? "🌐 عام لجميع المدن" : "🌐 All Cities"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {locale === "ar" ? "🌐 عام لجميع المدن" : "🌐 All Cities"}
                    </SelectItem>
                    {cities.map(city => (
                      <SelectItem key={city.id} value={String(city.id)}>
                        {getLocalizedText(city.name, locale)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">
                  {locale === "ar" ? "المتجر المخصص (اختياري)" : "Target Store (Optional)"}
                  {filteredStores.length > 0 ? ` (${filteredStores.length})` : ""}
                </label>
                <Popover open={storePickerOpen} onOpenChange={setStorePickerOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-input bg-background px-3 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        {selectedStore ? (
                          <>
                            {selectedStore.logo ? (
                              <img
                                src={selectedStore.logo.startsWith("http") ? selectedStore.logo : `/${selectedStore.logo}`}
                                alt=""
                                className="h-4 w-4 rounded-full object-cover shrink-0"
                              />
                            ) : null}
                            <span className="truncate">{getLocalizedText(selectedStore.name, locale)}</span>
                          </>
                        ) : form.storeId && form.storeId !== "all" ? (
                          <span className="truncate">#{form.storeId}</span>
                        ) : (
                          <span>{locale === "ar" ? "🌐 عام لجميع المتاجر" : "🌐 All Stores"}</span>
                        )}
                      </span>
                      <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[260px] p-0" align="start">
                    <div className="flex items-center gap-2 border-b p-2">
                      <Input
                        autoFocus
                        placeholder={locale === "ar" ? "بحث باسم المتجر أو الكود..." : "Search by name or ID..."}
                        value={storeSearch}
                        onChange={e => setStoreSearch(e.target.value)}
                        className="h-8 text-xs"
                      />
                      {isSearchingStores && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
                    </div>
                    <div className="max-h-72 overflow-y-auto p-1">
                      <button
                        type="button"
                        onClick={() => pickStore("all")}
                        className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-start text-sm hover:bg-muted"
                      >
                        <span>{locale === "ar" ? "🌐 عام لجميع المتاجر" : "🌐 All Stores"}</span>
                        {form.storeId === "all" && <Check className="h-4 w-4" />}
                      </button>
                      {filteredStores.map(store => (
                        <button
                          type="button"
                          key={store.id}
                          onClick={() => pickStore(String(store.id))}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-muted"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {store.logo ? (
                              <img
                                src={store.logo.startsWith("http") ? store.logo : `/${store.logo}`}
                                alt=""
                                className="h-4 w-4 rounded-full object-cover shrink-0"
                              />
                            ) : null}
                            <span className="truncate">{getLocalizedText(store.name, locale)}</span>
                          </span>
                          {String(store.id) === form.storeId && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      ))}
                      {filteredStores.length === 0 && !isSearchingStores && (
                        <div className="py-2 text-center text-xs text-muted-foreground">
                          {locale === "ar" ? "لا توجد نتائج مطابقة" : "No matching stores"}
                        </div>
                      )}
                      {!storeSearch.trim() && (
                        <p className="px-2 py-1.5 text-[11px] text-muted-foreground">
                          {locale === "ar" ? "مش لاقي المطعم؟ اكتب اسمه فوق." : "Can't find it? Type its name above."}
                        </p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Row 2 */}
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("rewardType")}</label>
                <Select
                  value={form.rewardType}
                  onValueChange={value => {
                    const rewardType = value as RewardType;
                    setForm(prev => ({
                      ...prev,
                      rewardType,
                      rewardValue: fixedRewardValues[rewardType] ? "" : prev.rewardValue
                    }));
                  }}
                >
                  <SelectTrigger className="h-10 rounded-xl"><SelectValue placeholder={t("rewardType")} /></SelectTrigger>
                  <SelectContent>
                    {rewardTypes.map(type => <SelectItem key={type} value={type}>{t(`fortuneRewardApi.${type}`)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="lg:col-span-3">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("rewardValue")}</label>
                <Input value={currentRewardValue} onChange={event => updateForm("rewardValue", event.target.value)} placeholder={t("rewardValuePlaceholder")} disabled={isFixedRewardValue} />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("weight")}</label>
                <Input type="number" min="1" value={form.weight} onChange={event => updateForm("weight", event.target.value)} placeholder="1" />
              </div>
              <div className="lg:col-span-2">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("rewardExpiryHours")}</label>
                <Input type="number" min="1" value={form.rewardExpiryHours} onChange={event => updateForm("rewardExpiryHours", event.target.value)} />
              </div>
              <div className="flex items-end lg:col-span-2">
                <Button type="button" className="h-10 w-full rounded-xl gap-2" onClick={handleAddItem} disabled={isSubmitting || !form.displayNameAr.trim() || !form.displayNameEn.trim()}>
                  {editingItemId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  <span>{editingItemId ? (locale === "ar" ? "تعديل" : "Update") : (locale === "ar" ? "إضافة" : "Add")}</span>
                </Button>
              </div>

              {/* Who pays the discount (DISCOUNT / FIXED_AMOUNT prizes) */}
              {(form.rewardType === "DISCOUNT" || form.rewardType === "FIXED_AMOUNT") && (
                <div className="lg:col-span-12 rounded-xl border p-3">
                  <label className="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-200">
                    {locale === "ar" ? "مين يشيل الخصم؟" : "Who pays the discount?"}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ["PLATFORM", locale === "ar" ? "مكانك تشيله" : "Makanak pays"],
                      ["STORE", locale === "ar" ? "المطعم يشيله" : "The store pays"],
                    ] as const).map(([value, label]) => (
                      <Button
                        key={value}
                        type="button"
                        size="sm"
                        variant={form.discountBearer === value ? "default" : "outline"}
                        onClick={() => setForm(prev => ({ ...prev, discountBearer: value }))}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {form.discountBearer === "STORE"
                      ? locale === "ar"
                        ? "الخصم كله بيتخصم من فلوس المطعم، وعمولة مكانك ماتتلمسش."
                        : "The whole discount comes out of the store's money; Makanak's commission is untouched."
                      : locale === "ar"
                        ? "الخصم كله بيتخصم من عمولة مكانك، والمطعم بياخد فلوسه كاملة."
                        : "The whole discount comes out of Makanak's commission; the store is paid in full."}
                  </p>
                </div>
              )}

              {/* Row 3 */}
              <div className="lg:col-span-4">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("maxDiscount")} ({t("optional")})</label>
                <Input type="number" value={form.maxDiscount} onChange={event => updateForm("maxDiscount", event.target.value)} />
              </div>
              <div className="lg:col-span-4">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("minOrderAmount")} ({t("optional")})</label>
                <Input type="number" value={form.minOrderAmount} onChange={event => updateForm("minOrderAmount", event.target.value)} />
              </div>
              <div className="lg:col-span-4">
                <label className="mb-2 block text-sm text-gray-600 dark:text-gray-300">{t("maxOrderAmount")} ({t("optional")})</label>
                <Input type="number" value={form.maxOrderAmount} onChange={event => updateForm("maxOrderAmount", event.target.value)} />
              </div>
            </div>
            {editingItemId ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Badge variant="warning">{t("Edit")} #{editingItemId}</Badge>
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  <X className="h-4 w-4" />
                  {t("Cancel")}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                {locale === "ar" ? "تصفية حسب المدينة:" : "Filter by City:"}
              </span>
              <Select value={selectedCityFilter} onValueChange={setSelectedCityFilter}>
                <SelectTrigger className="h-9 w-52 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {locale === "ar" ? "🌐 جميع المدن" : "🌐 All Cities"}
                  </SelectItem>
                  <SelectItem value="general">
                    {locale === "ar" ? "🌐 عام (بدون تحديد مدينة)" : "🌐 General (No city)"}
                  </SelectItem>
                  {cities.map(city => (
                    <SelectItem key={city.id} value={String(city.id)}>
                      📍 {getLocalizedText(city.name, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm font-medium text-muted-foreground">
              {locale === "ar"
                ? `المعروض: ${filteredItems.length} من أصل ${items.length}`
                : `Showing: ${filteredItems.length} of ${items.length}`}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800">
            <Table>
              <TableHeader className="bg-gray-50 dark:bg-slate-900">
                <TableRow>
                  <TableHead className="text-center">{t("fortuneWheelItemName")}</TableHead>
                  <TableHead className="text-center">{locale === "ar" ? "المدينة" : "City"}</TableHead>
                  <TableHead className="text-center">{locale === "ar" ? "المتجر" : "Store"}</TableHead>
                  <TableHead className="text-center">{t("rewardType")}</TableHead>
                  <TableHead className="text-center">{t("rewardValue")}</TableHead>
                  <TableHead className="text-center">{t("weight")}</TableHead>
                  <TableHead className="text-center">{t("rewardExpiryHours")}</TableHead>
                  <TableHead className="text-center">{t("status")}</TableHead>
                  <TableHead className="text-center">{t("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">{t("No Data")}</TableCell>
                  </TableRow>
                ) : filteredItems.map(item => {
                  const active = item.active ?? item.isActive ?? true;
                  return (
                    <TableRow key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-900/50">
                      <TableCell className="text-center font-medium">{getLocalizedText(item.displayName || item.name, locale)}</TableCell>
                      <TableCell className="text-center">
                        {item.City ? (
                          <Badge variant="outline" className="font-semibold text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950 dark:text-sky-300">
                            📍 {getLocalizedText(item.City.name, locale)}
                          </Badge>
                        ) : item.cityId ? (
                          <Badge variant="outline" className="font-semibold text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950 dark:text-sky-300">
                            📍 {getLocalizedText(cities.find(c => c.id === item.cityId)?.name, locale)}
                          </Badge>
                        ) : item.Store?.cityId ? (
                          <Badge variant="outline" className="font-semibold text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950 dark:text-sky-300">
                            📍 {getLocalizedText(cities.find(c => c.id === item.Store?.cityId)?.name, locale)}
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            {locale === "ar" ? "🌐 عام لجميع المدن" : "🌐 All Cities"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.Store ? (
                          <div className="flex items-center justify-center gap-2">
                            {item.Store.logo ? (
                              <img
                                src={item.Store.logo.startsWith("http") ? item.Store.logo : `/${item.Store.logo}`}
                                alt=""
                                className="h-6 w-6 rounded-full object-cover border"
                              />
                            ) : null}
                            <span className="font-semibold text-primary">
                              {getLocalizedText(item.Store.name, locale)}
                            </span>
                          </div>
                        ) : (
                          <Badge variant="secondary">
                            {locale === "ar" ? "🌐 عام لكل المتاجر" : "🌐 All Stores"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline">{t(`fortuneRewardApi.${item.rewardType || "NONE"}`)}</Badge>
                        {(item.rewardType === "DISCOUNT" || item.rewardType === "FIXED_AMOUNT") && (
                          <div className="mt-1 text-[11px] text-muted-foreground">
                            {item.discountBearer === "STORE"
                              ? (locale === "ar" ? "على المطعم" : "Store pays")
                              : (locale === "ar" ? "على مكانك" : "Makanak pays")}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">{item.rewardValue ?? "—"}</TableCell>
                      <TableCell className="text-center">{item.weight ?? 1}</TableCell>
                      <TableCell className="text-center">{item.rewardExpiryHours ?? 24} {t("hours")}</TableCell>
                      <TableCell className="text-center"><Badge variant={active ? "success" : "muted"}>{active ? t("Active") : t("inactive")}</Badge></TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-2">
                          <Button type="button" variant="outline" size="icon" className="rounded-full" onClick={() => handleEditItem(item)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="outline" size="icon" className="rounded-full" onClick={() => handleToggleStatus(item.id)}>
                            <Power className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="outline" size="icon" className="rounded-full border-red-500 text-red-500 hover:bg-red-500 hover:text-white" onClick={() => handleDeleteItem(item.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
