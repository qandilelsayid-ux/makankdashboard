import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchHelper } from "@/api/fetch";
import SelectPaginated from "@/components/common/Inputs/select/SelectPaginatedInput";
import CityHomeServices from "@/components/pages/CityHomeServices";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocale, useTranslations } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Check,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  AdminHomeSection,
  getLocalizedText,
  moveArrayItem,
  resolveDashboardImageUrl,
  SECTION_TYPE_META,
} from "./homeBuilderUtils";
import SectionEditorDialog from "./SectionEditorDialog";

const STORE_OPTIONS_ENDPOINT: ["stores"] = ["stores"];
type FloatingBadgeSettings = {
  enabled: boolean;
  storeId: number | null;
  storeName: string;
  storeLogo?: string;
  text: string;
  image: string;
  customText?: string;
  customImage?: string;
};

function floatingBadgeDraft(data: FloatingBadgeSettings) {
  return {
    enabled: data.enabled,
    storeId: data.storeId,
    storeName: data.storeName || "",
    storeLogo: data.storeLogo || "",
    text: data.customText ?? data.text ?? "",
    image: data.customImage ?? data.image ?? "",
  };
}

export default function HomeBuilderClient() {
  const t = useTranslations();
  const locale = useLocale();
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState<AdminHomeSection[]>([]);
  const [specialSections, setSpecialSections] = useState<AdminHomeSection[]>([]);
  const [homeSectionsError, setHomeSectionsError] = useState(false);
  const [specialSectionsError, setSpecialSectionsError] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("sections");
  const [editorPage, setEditorPage] = useState<"HOME" | "SPECIAL_SERVICES">("HOME");
  const [cities, setCities] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [mainBanners, setMainBanners] = useState<any[]>([]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<AdminHomeSection | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [badgeCity, setBadgeCity] = useState(0);

  const [quickServices, setQuickServices] = useState<{
    martImage: string;
    kioskImage: string;
    shippingImage: string;
    tableImage: string;
    specialImage: string;
  }>({
    martImage: "",
    kioskImage: "",
    shippingImage: "",
    tableImage: "",
    specialImage: "",
  });
  const [savedQuickServices, setSavedQuickServices] = useState<typeof quickServices | null>(null);
  const [savingQuickServices, setSavingQuickServices] = useState(false);
  const [uploadingQuickCard, setUploadingQuickCard] = useState<string | null>(null);
  const quickServiceChanges: Partial<typeof quickServices> = {};
  if (savedQuickServices) {
    for (const key of Object.keys(quickServices) as (keyof typeof quickServices)[]) {
      const value = quickServices[key].trim();
      if (value !== savedQuickServices[key].trim()) quickServiceChanges[key] = value;
    }
  }
  const hasQuickServiceChanges = Object.keys(quickServiceChanges).length > 0;

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [secRes, specialSecRes, cityRes, tplRes, bannerRes, qsRes] = await Promise.all([
      fetchHelper({
        endPoint: ["homeAdminSections"],
        method: "GET",
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: ["homeAdminSections"],
        params: { page: "SPECIAL_SERVICES" },
        method: "GET",
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: ["cities"],
        method: "GET",
        params: { limit: 100 },
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: ["storeTemplates"],
        method: "GET",
        params: { limit: 100 },
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: ["banners"],
        method: "GET",
        params: { limit: 100 },
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: ["settings", "quick-services"],
        method: "GET",
        redirectOnUnauthorized: false,
      }),
    ]);

    const homeLoaded = secRes.success && Array.isArray(secRes.data);
    const specialLoaded = specialSecRes.success && Array.isArray(specialSecRes.data);
    if (homeLoaded) setSections(secRes.data);
    if (specialLoaded) setSpecialSections(specialSecRes.data);
    setHomeSectionsError(!homeLoaded);
    setSpecialSectionsError(!specialLoaded);
    if (Array.isArray(cityRes?.data)) setCities(cityRes.data);

    if (Array.isArray(tplRes?.data)) {
      const sorted = [...tplRes.data].sort(
        (a, b) => Number(a.order ?? 0) - Number(b.order ?? 0) || Number(a.id) - Number(b.id),
      );
      setTemplates(sorted);
    }

    if (Array.isArray(bannerRes?.data)) {
      const sorted = [...bannerRes.data].sort(
        (a, b) => Number(a.order ?? 0) - Number(b.order ?? 0) || Number(a.id) - Number(b.id),
      );
      setMainBanners(sorted);
    }

    if (qsRes?.success && qsRes.data) {
      const images = {
        martImage: qsRes.data.martImage || "",
        kioskImage: qsRes.data.kioskImage || "",
        shippingImage: qsRes.data.shippingImage || "",
        tableImage: qsRes.data.tableImage || "",
        specialImage: qsRes.data.specialImage || "",
      };
      setQuickServices(images);
      setSavedQuickServices(images);
    } else {
      setSavedQuickServices(null);
    }
    setLoading(false);
  }, []);



  const handleQuickCardUpload = async (
    key: "martImage" | "kioskImage" | "shippingImage" | "tableImage" | "specialImage",
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingQuickCard(key);
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetchHelper({
        endPoint: ["homeAdminUpload"],
        method: "POST",
        body: formData,
        redirectOnUnauthorized: false,
      });
      if (res?.success && res?.data?.image) {
        setQuickServices((prev) => ({ ...prev, [key]: res.data.image }));
        toast.success(isAr ? "تم رفع الصورة. اضغط على حفظ التغييرات لتطبيقها." : "Image uploaded. Save changes to apply it.");
      } else {
        toast.error(res?.message || (isAr ? "فشل رفع الصورة" : "Upload failed"));
      }
    } catch {
      toast.error(isAr ? "حدث خطأ أثناء الرفع" : "Upload error");
    } finally {
      setUploadingQuickCard(null);
    }
  };

  const handleSaveQuickServices = async () => {
    if (!hasQuickServiceChanges || savingQuickServices || uploadingQuickCard !== null) return;

    try {
      setSavingQuickServices(true);
      const res = await fetchHelper<typeof quickServices>({
        endPoint: ["settings", "quick-services"],
        method: "PATCH",
        body: quickServiceChanges,
      });
      if (res?.success && res.data) {
        setQuickServices(res.data);
        setSavedQuickServices(res.data);
        toast.success(
          isAr
            ? "تم حفظ صور كروت الخدمات السريعة بنجاح!"
            : "Quick services cards saved successfully!",
        );
      } else {
        toast.error(res?.message || "Failed to save");
      }
    } catch {
      toast.error(isAr ? "حدث خطأ أثناء الحفظ" : "Error saving");
    } finally {
      setSavingQuickServices(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleReorderSection = async (index: number, delta: -1 | 1) => {
    const next = moveArrayItem(sections, index, delta);
    if (next === sections) return;
    setSections(next);

    const res = await fetchHelper({
      endPoint: ["homeAdminReorder"],
      method: "PATCH",
      body: { sectionIds: next.map((s) => s.id) },
      redirectOnUnauthorized: false,
    });
    if (res?.success && Array.isArray(res?.data)) {
      setSections(res.data);
      toast.success(isAr ? "تم تحديث ترتيب الأقسام" : "Section order saved");
    } else {
      toast.error(res?.message || "Reorder failed");
      loadAll();
    }
  };

  const handleToggleSection = async (section: AdminHomeSection) => {
    setBusyId(section.id);
    const res = await fetchHelper({
      endPoint: ["homeAdminSections", section.id, "toggle"],
      method: "PATCH",
      redirectOnUnauthorized: false,
    });
    setBusyId(null);
    if (res?.success && res?.data) {
      setSections((prev) =>
        prev.map((s) => (s.id === section.id ? res.data : s)),
      );
    } else {
      toast.error(res?.message || "Toggle failed");
    }
  };

  const handleDeleteSection = async (section: AdminHomeSection) => {
    if (section.isBuiltIn) return;
    const confirmed = window.confirm(
      isAr
        ? `هل تريد حذف قسم "${getLocalizedText(section.title, locale)}"؟`
        : `Delete section "${getLocalizedText(section.title, locale)}"?`,
    );
    if (!confirmed) return;

    setBusyId(section.id);
    const res = await fetchHelper({
      endPoint: ["homeAdminSections", section.id],
      method: "DELETE",
      redirectOnUnauthorized: false,
    });
    setBusyId(null);
    if (res?.success) {
      setSections((prev) => prev.filter((s) => s.id !== section.id));
      toast.success(isAr ? "تم حذف القسم" : "Section deleted");
    } else {
      toast.error(res?.message || "Delete failed");
    }
  };

  const handleReorderSpecialSection = async (index: number, delta: -1 | 1) => {
    const next = moveArrayItem(specialSections, index, delta);
    if (next === specialSections) return;
    setSpecialSections(next);

    const res = await fetchHelper({
      endPoint: ["homeAdminReorder"],
      method: "PATCH",
      body: { sectionIds: next.map((s) => s.id) },
      redirectOnUnauthorized: false,
    });
    if (res?.success && Array.isArray(res?.data)) {
      setSpecialSections(
        res.data.filter((s: AdminHomeSection) => s.key?.startsWith("special_")),
      );
      toast.success(
        isAr ? "تم حفظ ترتيب أقسام الخدمات الخاصة" : "Special services section order saved",
      );
    } else {
      toast.error(res?.message || "Reorder failed");
      loadAll();
    }
  };

  const handleToggleSpecialSection = async (section: AdminHomeSection) => {
    setBusyId(section.id);
    const res = await fetchHelper({
      endPoint: ["homeAdminSections", section.id, "toggle"],
      method: "PATCH",
      redirectOnUnauthorized: false,
    });
    setBusyId(null);
    if (res?.success && res?.data) {
      setSpecialSections((prev) =>
        prev.map((s) => (s.id === section.id ? res.data : s)),
      );
    } else {
      toast.error(res?.message || "Toggle failed");
    }
  };

  const handleDeleteSpecialSection = async (section: AdminHomeSection) => {
    if (section.isBuiltIn) return;
    const confirmed = window.confirm(
      isAr
        ? `هل تريد حذف قسم "${getLocalizedText(section.title, locale)}"؟`
        : `Delete section "${getLocalizedText(section.title, locale)}"?`,
    );
    if (!confirmed) return;

    setBusyId(section.id);
    const res = await fetchHelper({
      endPoint: ["homeAdminSections", section.id],
      method: "DELETE",
      redirectOnUnauthorized: false,
    });
    setBusyId(null);
    if (res?.success) {
      setSpecialSections((prev) => prev.filter((s) => s.id !== section.id));
      toast.success(isAr ? "تم حذف القسم" : "Section deleted");
    } else {
      toast.error(res?.message || "Delete failed");
    }
  };

  const handleQuickOrderSwap = async (
    endpointKey: "storeTemplates" | "banners",
    list: any[],
    setList: (next: any[]) => void,
    index: number,
    delta: -1 | 1,
  ) => {
    const moved = moveArrayItem(list, index, delta);
    if (moved === list) return;
    const next = moved.map((item, idx) => ({
      ...item,
      order: idx + 1,
    }));
    setList(next);

    const a = next[index];
    const b = next[index + delta];
    const results = await Promise.all([
      fetchHelper({
        endPoint: [endpointKey, a.id],
        method: "PATCH",
        body: { order: a.order },
        redirectOnUnauthorized: false,
      }),
      fetchHelper({
        endPoint: [endpointKey, b.id],
        method: "PATCH",
        body: { order: b.order },
        redirectOnUnauthorized: false,
      }),
    ]);
    if (results.some((res) => !res.success)) {
      await loadAll();
      toast.error(isAr ? "تعذّر حفظ الترتيب بالكامل." : "Could not save the complete order.");
      return;
    }
    toast.success(isAr ? "تم حفظ الترتيب" : "Order updated");
  };

  const handleQuickActiveToggle = async (
    endpointKey: "storeTemplates" | "banners",
    item: any,
    setList: React.Dispatch<React.SetStateAction<any[]>>,
  ) => {
    const nextActive = !Boolean(item.active);
    setList((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, active: nextActive } : row)),
    );
    const res = await fetchHelper({
      endPoint: [endpointKey, item.id],
      method: "PATCH",
      body: { active: nextActive },
      redirectOnUnauthorized: false,
    });
    if (!res?.success) {
      loadAll();
      toast.error(res?.message || "Failed to update status");
    }
  };

  const renderSectionSummary = (section: AdminHomeSection) => {
    if (section.type === "CATEGORIES" && !section.isBuiltIn) {
      return <span className="text-xs text-muted-foreground">
        {section.Templates?.map((item) => getLocalizedText(item.Template?.name, locale) || `#${item.templateId}`).join("، ") ||
          (isAr ? "القسم من غير فئات" : "No categories added")}
      </span>;
    }
    if (section.type === "STORES") {
      const count = section.Stores?.length ?? 0;
      if (count === 0) {
        return (
          <span className="text-xs text-amber-600 dark:text-amber-400">
            {isAr
              ? "مخفي حالياً: لم يتم اختيار مطاعم"
              : "Hidden until stores are added"}
          </span>
        );
      }
      const preview = section.Stores!
        .slice(0, 3)
        .map((s) => getLocalizedText(s.Store?.name, locale) || `#${s.storeId}`)
        .join("، ");
      return (
        <span className="text-xs text-muted-foreground">
          {count} {isAr ? "مطاعم:" : "stores:"} {preview}
          {count > 3 ? ` (+${count - 3})` : ""}
        </span>
      );
    }

    if (section.type === "PRODUCTS") {
      const count = section.Products?.length ?? 0;
      if (count === 0) {
        return (
          <span className="text-xs text-amber-600 dark:text-amber-400">
            {isAr
              ? "مخفي حالياً: لم يتم اختيار منتجات"
              : "Hidden until products are added"}
          </span>
        );
      }
      const preview = section.Products!
        .slice(0, 3)
        .map((p) => getLocalizedText(p.Service?.name, locale) || `#${p.serviceId}`)
        .join("، ");
      return (
        <span className="text-xs text-muted-foreground">
          {count} {isAr ? "منتجات:" : "products:"} {preview}
          {count > 3 ? ` (+${count - 3})` : ""}
        </span>
      );
    }

    if (section.type === "BANNER") {
      const count = section.Banners?.length ?? 0;
      return count === 0 ? (
        <span className="text-xs text-amber-600 dark:text-amber-400">
          {isAr ? "مخفي حالياً: أضف صورة واحدة على الأقل" : "Hidden until images are added"}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">
          {count} {isAr ? "صور بانر" : "banner image(s)"}
        </span>
      );
    }

    return (
      <span className="text-xs text-muted-foreground">
        {isAr ? "يُدار تلقائياً من تبويبه المخصص" : "Managed via its dedicated module"}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="sections">{t("homeTabSections")}</TabsTrigger>
            <TabsTrigger value="specialServices">{isAr ? "أقسام المندوب والخدمات الخاصة" : "Special Services"}</TabsTrigger>
            <TabsTrigger value="categories">{t("homeTabCategories")}</TabsTrigger>
            <TabsTrigger value="banners">{t("homeTabBanners")}</TabsTrigger>
            <TabsTrigger value="quickServices">{isAr ? "كروت الخدمات السريعة" : "Quick Services"}</TabsTrigger>
            <TabsTrigger value="availability">{isAr ? "تشغيل الخدمات حسب المدينة" : "Services by city"}</TabsTrigger>
            <TabsTrigger value="floatingBadge">{isAr ? "الودجت الدوار" : "Floating Badge"}</TabsTrigger>
          </TabsList>

          {activeTab !== "availability" && <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadAll} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
              {isAr ? "تحديث" : "Refresh"}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditingSection(null);
                setEditorPage(activeTab === "specialServices" ? "SPECIAL_SERVICES" : "HOME");
                setEditorOpen(true);
              }}
            >
              <Plus className="h-4 w-4 mr-1" />
              {activeTab === "specialServices"
                ? (isAr ? "إضافة قسم للخدمات الخاصة" : "Add Special Section")
                : t("addSection")}
            </Button>
          </div>}
        </div>

        {/* TAB 1: HOME SECTIONS */}
        <TabsContent value="sections" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <LayoutGrid className="h-5 w-5" />
                {t("homeTabSections")}
              </CardTitle>
              <CardDescription>
                {isAr
                  ? "رتّب الأقسام واختار المطاعم والمنتجات والفئات والبانرات اللي تظهر في الهوم."
                  : "Reorder sections and choose the stores, products, categories, and banners shown on Home."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {homeSectionsError && <p role="alert" className="text-sm text-destructive">
                {isAr ? "تعذّر تحميل سكاشن الرئيسية. جرّب تحديث الصفحة." : "Could not load the Home sections. Try refreshing."}
              </p>}
              {loading && sections.length === 0 ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                sections.map((section, idx) => {
                  const meta = SECTION_TYPE_META[section.type];
                  return (
                    <div
                      key={section.id}
                      className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border transition-colors ${
                        section.isActive
                          ? "bg-card"
                          : "bg-muted/40 opacity-75"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => handleReorderSection(idx, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            disabled={idx === sections.length - 1}
                            onClick={() => handleReorderSection(idx, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-base">
                              {getLocalizedText(section.title, locale)}
                            </span>
                            <Badge variant="secondary" className={meta?.colorClass}>
                              {meta?.[isAr ? "ar" : "en"] || section.type}
                            </Badge>
                            <Badge variant="outline">
                              {section.City
                                ? getLocalizedText(section.City.name, locale)
                                : t("allCitiesGlobal")}
                            </Badge>
                            <Badge variant="outline" className="text-[11px]">
                              {section.isBuiltIn ? t("builtInSection") : t("customSection")}
                            </Badge>
                          </div>
                          <div>{renderSectionSummary(section)}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Switch
                          checked={section.isActive}
                          disabled={busyId === section.id}
                          onCheckedChange={() => handleToggleSection(section)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingSection(section);
                            setEditorPage("HOME");
                            setEditorOpen(true);
                          }}
                        >
                          <Edit3 className="h-4 w-4 mr-1" />
                          {isAr ? "تعديل" : "Edit"}
                        </Button>
                        {!section.isBuiltIn && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            disabled={busyId === section.id}
                            onClick={() => handleDeleteSection(section)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB: SPECIAL SERVICES SECTIONS */}
        <TabsContent value="specialServices" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  {isAr ? "أقسام صفحة المندوب والخدمات الخاصة" : "Special Services Page Sections"}
                </CardTitle>
                <CardDescription>
                  {isAr
                    ? "أضف المحتوى ورتّب الأقسام أسفل كروت الخدمات. يظهر القسم عند تفعيله وإضافة محتوى متاح لمدينة العميل. قسم عروض المندوب يعرض البانرات من تبويبها المخصص."
                    : "Add content and arrange the sections below the service cards. Enabled sections appear when they have content for the customer’s city. Courier offers use the banners from their dedicated tab."}
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingSection(null);
                  setEditorPage("SPECIAL_SERVICES");
                  setEditorOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-1" />
                {isAr ? "إضافة قسم للخدمات الخاصة" : "Add Special Section"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {specialSectionsError && <p role="alert" className="text-sm text-destructive">
                {isAr ? "تعذّر تحميل سكاشن الخدمات الخاصة. جرّب تحديث الصفحة." : "Could not load the Special Services sections. Try refreshing."}
              </p>}
              {loading && specialSections.length === 0 ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : specialSections.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  {isAr ? "لا توجد أقسام حالياً. اضغط تحديث أو أضف قسماً جديداً." : "No sections found. Click refresh or add a new section."}
                </div>
              ) : (
                specialSections.map((section, idx) => {
                  const meta = SECTION_TYPE_META[section.type];
                  return (
                    <div
                      key={section.id}
                      className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border transition-colors ${
                        section.isActive
                          ? "bg-card"
                          : "bg-muted/40 opacity-75"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => handleReorderSpecialSection(idx, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            disabled={idx === specialSections.length - 1}
                            onClick={() => handleReorderSpecialSection(idx, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-base">
                              {getLocalizedText(section.title, locale)}
                            </span>
                            <Badge variant="secondary" className={meta?.colorClass}>
                              {meta?.[isAr ? "ar" : "en"] || section.type}
                            </Badge>
                            <Badge variant="outline">
                              {section.City
                                ? getLocalizedText(section.City.name, locale)
                                : t("allCitiesGlobal")}
                            </Badge>
                            <Badge variant="outline" className="text-[11px]">
                              {section.isBuiltIn ? t("builtInSection") : t("customSection")}
                            </Badge>
                          </div>
                          <div>{renderSectionSummary(section)}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Switch
                          checked={section.isActive}
                          disabled={busyId === section.id}
                          onCheckedChange={() => handleToggleSpecialSection(section)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingSection(section);
                            setEditorPage("SPECIAL_SERVICES");
                            setEditorOpen(true);
                          }}
                        >
                          <Edit3 className="h-4 w-4 mr-1" />
                          {isAr ? "تعديل" : "Edit"}
                        </Button>
                        {!section.isBuiltIn && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            disabled={busyId === section.id}
                            onClick={() => handleDeleteSpecialSection(section)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: CATEGORIES ORDER */}
        <TabsContent value="categories" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>{t("homeTabCategories")}</CardTitle>
                <CardDescription>
                  {isAr
                    ? "ترتيب وظهور الفئات في أول قسم بالرئيسية"
                    : "Reorder and toggle StoreTemplates shown in Categories"}
                </CardDescription>
              </div>
              <Link href="/store-templates">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4 mr-1" />
                  {t("openFullPage")}
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {templates.map((tpl, idx) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-card"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        disabled={idx === 0}
                        onClick={() =>
                          handleQuickOrderSwap("storeTemplates", templates, setTemplates, idx, -1)
                        }
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        disabled={idx === templates.length - 1}
                        onClick={() =>
                          handleQuickOrderSwap("storeTemplates", templates, setTemplates, idx, 1)
                        }
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {tpl.image && (
                      <img
                        src={resolveDashboardImageUrl(tpl.image)}
                        alt=""
                        className="h-10 w-10 rounded object-cover border"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {getLocalizedText(tpl.name, locale)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {isAr ? "الترتيب:" : "Order:"} #{idx + 1}
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(tpl.active)}
                    onCheckedChange={() =>
                      handleQuickActiveToggle("storeTemplates", tpl, setTemplates)
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: MAIN BANNERS */}
        <TabsContent value="banners" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  {t("homeTabBanners")}
                </CardTitle>
                <CardDescription>
                  {isAr
                    ? "ترتيب وإيقاف/تفعيل البانرات الرئيسية سريعاً"
                    : "Quickly reorder or toggle main Home carousel banners"}
                </CardDescription>
              </div>
              <Link href="/banners">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4 mr-1" />
                  {t("openFullPage")}
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {mainBanners.map((banner, idx) => (
                <div
                  key={banner.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-card"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        disabled={idx === 0}
                        onClick={() =>
                          handleQuickOrderSwap("banners", mainBanners, setMainBanners, idx, -1)
                        }
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7"
                        disabled={idx === mainBanners.length - 1}
                        onClick={() =>
                          handleQuickOrderSwap("banners", mainBanners, setMainBanners, idx, 1)
                        }
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {banner.image && (
                      <img
                        src={resolveDashboardImageUrl(banner.image)}
                        alt=""
                        className="h-12 w-20 rounded object-cover border"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {getLocalizedText(banner.name, locale)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {banner.targetType || "GENERAL"} • #{idx + 1}
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(banner.active)}
                    onCheckedChange={() =>
                      handleQuickActiveToggle("banners", banner, setMainBanners)
                    }
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="availability" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>{isAr ? "تشغيل الخدمات حسب المدينة" : "Services by city"}</CardTitle>
            </CardHeader>
            <CardContent>
              <CityHomeServices locale={locale} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: QUICK SERVICES CARDS */}
        <TabsContent value="quickServices" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  {isAr ? "كروت الخدمات السريعة (أعلى الرئيسية)" : "Quick Services Cards"}
                </CardTitle>
                <CardDescription>
                  {isAr
                    ? "ارفع صورة أو أدخل رابطها لكل كارت. الخانة الفاضية تعرض الصورة الأصلية في التطبيق."
                    : "Upload an image or enter its URL for each card. Leave a field empty to use the app’s original image."}
                </CardDescription>
              </div>
              <Button
                onClick={handleSaveQuickServices}
                disabled={!hasQuickServiceChanges || savingQuickServices || uploadingQuickCard !== null}
                className="shrink-0 bg-primary"
              >
                {savingQuickServices ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Check className="h-4 w-4 mr-1" />
                )}
                {isAr ? "حفظ التغييرات" : "Save Changes"}
              </Button>
            </CardHeader>
            <CardContent>
              {!savedQuickServices && (
                <p role="alert" className="mb-4 text-sm text-destructive">
                  {isAr ? "تعذّر تحميل الصور المحفوظة. حدّث الصفحة للمحاولة مرة تانية." : "Could not load the saved images. Refresh the page to try again."}
                </p>
              )}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[
                  {
                    key: "martImage" as const,
                    title: isAr ? "مكانك مارت" : "Makanak Mart",
                  },
                  {
                    key: "kioskImage" as const,
                    title: isAr ? "كشك مكانك" : "Makanak Kiosk",
                  },
                  {
                    key: "shippingImage" as const,
                    title: isAr ? "شحن مدن وقرى" : "Cities & Villages",
                  },
                  {
                    key: "tableImage" as const,
                    title: isAr ? "حجوزات" : "Bookings",
                  },
                  {
                    key: "specialImage" as const,
                    title: isAr ? "خدمات خاصة" : "Special Orders",
                  },
                ].map((card) => {
                  const currentVal = quickServices[card.key];
                  const previewUrl = resolveDashboardImageUrl(currentVal);
                  const isUploading = uploadingQuickCard === card.key;
                  const controlsDisabled = !savedQuickServices || savingQuickServices;

                  return (
                    <div
                      key={card.key}
                      className="p-5 rounded-xl border bg-card flex flex-col gap-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-base text-foreground">
                          {card.title}
                        </span>
                        {previewUrl ? (
                          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                            {isAr ? "صورة مخصصة" : "Custom image"}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-muted-foreground">
                            {isAr ? "الصورة الافتراضية" : "Default image"}
                          </Badge>
                        )}
                      </div>

                      {previewUrl && (
                        <div className="h-24 rounded-lg overflow-hidden border bg-muted">
                          <img
                            src={previewUrl}
                            alt={card.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}

                      {/* Controls: Upload & Direct URL */}
                      <div className="space-y-3 pt-1">
                        <div className="flex items-center gap-2">
                          <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-muted transition-colors">
                            {isUploading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            <span>{isAr ? "رفع صورة جديدة" : "Upload Image"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={controlsDisabled || uploadingQuickCard !== null}
                              onChange={(e) => handleQuickCardUpload(card.key, e)}
                            />
                          </label>

                          {previewUrl && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={controlsDisabled || isUploading}
                              className="h-8 text-xs text-destructive hover:bg-destructive/10"
                              onClick={() => {
                                setQuickServices((prev) => ({
                                  ...prev,
                                  [card.key]: "",
                                }));
                              }}
                            >
                              <RotateCcw className="h-3.5 w-3.5 mr-1" />
                              {isAr ? "استعادة الافتراضية" : "Reset default"}
                            </Button>
                          )}
                        </div>

                        <div>
                          <label className="text-xs text-muted-foreground block mb-1">
                            {isAr ? "أو أدخل مسار / رابط الصورة:" : "Or direct image URL / path:"}
                          </label>
                          <input
                            type="text"
                            value={currentVal}
                            placeholder="https://…"
                            disabled={controlsDisabled || isUploading}
                            className="w-full text-xs px-3 py-2 rounded-lg border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            onChange={(e) =>
                              setQuickServices((prev) => ({
                                ...prev,
                                [card.key]: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: FLOATING BADGE (الودجت الدوار) */}
        <TabsContent value="floatingBadge" className="mt-4">
          <label className="mb-4 flex items-center gap-3">
            {isAr ? "مدينة الدائرة الدوارة" : "Badge city"}
            <select className="rounded-md border bg-background p-2" value={badgeCity} disabled={loading}
              onChange={event => setBadgeCity(Number(event.target.value))}>
              <option value={0}>{isAr ? "اختر المدينة" : "Select city"}</option>
              {cities.map(city => <option key={city.id} value={city.id}>{getLocalizedText(city.name,locale)}</option>)}
            </select>
          </label>
          {badgeCity > 0 && !loading && <CityBadge key={badgeCity} cityId={badgeCity} />}
        </TabsContent>
      </Tabs>

      <SectionEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        editingSection={editingSection}
        cities={cities}
        defaultPage={editorPage}
        onSaved={loadAll}
      />
    </div>
  );
}

function CityBadge({ cityId }: { cityId: number }) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [loading, setLoading] = useState(true);
  const filters = useMemo(() => [{ key: "cityId", value: cityId }], [cityId]);
  const [floatingBadge, setFloatingBadge] = useState(() => floatingBadgeDraft({
    enabled: false,
    storeId: null,
    storeName: "",
    text: "",
    image: "",
  }));
  const [badgeLoaded, setBadgeLoaded] = useState(false);
  const [savingBadge, setSavingBadge] = useState(false);
  const badgePreviewImage = resolveDashboardImageUrl(floatingBadge.image || floatingBadge.storeLogo);

  useEffect(() => {
    let current = true;
    fetchHelper<FloatingBadgeSettings>({
      endPoint: ["settings", "floating-badge"],
      method: "GET", params: {cityId}, redirectOnUnauthorized: false,
    }).then(res => {
      if (current && res.success && res.data) {
        setFloatingBadge(floatingBadgeDraft(res.data));
        setBadgeLoaded(true);
      }
    }).catch(() => { if (current) setBadgeLoaded(false); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [cityId]);

  const selectBadgeStore = async (value: unknown) => {
    const storeId = Number(value) || null;
    setFloatingBadge((prev) => prev.storeId === storeId ? prev : {
      ...prev, storeId, storeName: "", storeLogo: "", text: "", image: "",
    });
    if (!storeId) return;
    const result = await fetchHelper({ endPoint: ["stores", storeId] });
    if (!result.success || !result.data) return;
    setFloatingBadge((prev) => prev.storeId === storeId ? {
      ...prev,
      storeName: getLocalizedText(result.data.name, locale),
      storeLogo: result.data.logo || "",
    } : prev);
  };

  const handleSaveFloatingBadge = async () => {
    if (!badgeLoaded || savingBadge) return;
    if (floatingBadge.enabled && floatingBadge.storeId == null) {
      toast.error(isAr ? "اختار مطعم عشان تفعّل الدايرة." : "Choose a restaurant to enable the badge.");
      return;
    }
    try {
      setSavingBadge(true);
      const res = await fetchHelper<FloatingBadgeSettings>({
        endPoint: ["settings", "floating-badge"],
        method: "PATCH",
        body: {
          cityId,
          enabled: floatingBadge.enabled,
          storeId: floatingBadge.storeId,
          text: floatingBadge.text,
          image: floatingBadge.image,
        },
      });
      if (res.success && res.data) {
        setFloatingBadge(floatingBadgeDraft(res.data));
        toast.success(isAr ? "تم حفظ إعدادات الودجت الدوار بنجاح!" : "Floating badge saved successfully!");
      } else {
        toast.error(res.message || (isAr ? "حدث خطأ أثناء الحفظ" : "Failed to save floating badge"));
      }
    } catch (e: any) {
      toast.error(e?.message || (isAr ? "حدث خطأ أثناء الحفظ" : "Failed to save"));
    } finally {
      setSavingBadge(false);
    }
  };
  return (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>
                    {isAr ? "الدائرة الدوارة في الرئيسية" : "Home Floating Partner Badge"}
                  </CardTitle>
                  <CardDescription>
                    {isAr
                      ? "الدائرة بتظهر لعملاء المدينة المختارة بس. اختار مطعم من نفس المدينة واحفظ التغييرات."
                      : "Spinning circular badge on the left screen edge to highlight a featured store"}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {floatingBadge.enabled ? (isAr ? "مفعل" : "Active") : (isAr ? "معطل" : "Disabled")}
                  </span>
                  <Switch
                    checked={floatingBadge.enabled}
                    disabled={!badgeLoaded || loading || savingBadge}
                    onCheckedChange={(val) => setFloatingBadge((prev) => ({ ...prev, enabled: val }))}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {!loading && !badgeLoaded && (
                <p role="alert" className="text-sm text-destructive">
                  {isAr ? "تعذّر تحميل إعدادات الدايرة. حدّث الصفحة وحاول تاني." : "Could not load the badge settings. Refresh and try again."}
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                {/* Form Controls */}
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">
                      {isAr ? "المطعم المرتبط بالودجت" : "Target Store"}
                    </label>
                    <SelectPaginated
                      name="floating-badge-store"
                      apiUrl={STORE_OPTIONS_ENDPOINT}
                      searchFilters={filters}
                      value={floatingBadge.storeId == null ? "" : String(floatingBadge.storeId)}
                      onChange={selectBadgeStore}
                      placeholder={isAr ? "ابحث عن المطعم" : "Find a restaurant"}
                      disabled={!badgeLoaded || loading || savingBadge}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {isAr
                        ? "عند الضغط على الودجت في الموبايل سيتم فتح صفحة هذا المطعم مباشرة"
                        : "When tapped in the mobile app, users will navigate to this store"}
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">
                      {isAr ? "النص المعروض داخل الودجت (اختياري)" : "Badge Text (Optional)"}
                    </label>
                    <input
                      type="text"
                      className="w-full h-10 px-3 py-2 rounded-md border bg-background text-sm"
                      placeholder={isAr ? "مثال: كونترا، السلطان..." : "e.g. Contra, Sultan..."}
                      value={floatingBadge.text}
                      disabled={!badgeLoaded || loading || savingBadge}
                      onChange={(e) => setFloatingBadge((prev) => ({ ...prev, text: e.target.value }))}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {isAr
                        ? "إذا تُرك فارغاً فسيتم عرض اسم المطعم المختار تلقائياً"
                        : "If left empty, the chosen store name will be displayed"}
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-1 block">
                      {isAr ? "رابط لوجو / صورة الودجت (اختياري)" : "Badge Image / Logo URL (Optional)"}
                    </label>
                    <input
                      type="text"
                      className="w-full h-10 px-3 py-2 rounded-md border bg-background text-sm"
                      placeholder="https://..."
                      value={floatingBadge.image}
                      disabled={!badgeLoaded || loading || savingBadge}
                      onChange={(e) => setFloatingBadge((prev) => ({ ...prev, image: e.target.value }))}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {isAr
                        ? "إذا أضفت رابط صورة سيتم عرض اللوجو داخل الدائرة الدوارة"
                        : "If provided, image will be displayed inside the spinning badge"}
                    </p>
                  </div>

                  <Button
                    onClick={handleSaveFloatingBadge}
                    disabled={!badgeLoaded || loading || savingBadge}
                    className="w-full sm:w-auto"
                  >
                    {savingBadge && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {isAr ? "حفظ إعدادات الودجت الدوار" : "Save Floating Badge"}
                  </Button>
                </div>

                {/* Live Preview */}
                <div className="flex flex-col items-center justify-center p-8 rounded-xl border bg-slate-950 text-white min-h-[260px] text-center relative overflow-hidden">
                  <div className="absolute top-3 right-3 text-xs text-slate-400 bg-slate-800/80 px-2 py-1 rounded">
                    {isAr ? "معاينة حية للموبايل" : "Mobile Live Preview"}
                  </div>

                  {floatingBadge.enabled ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="relative flex items-center justify-center w-24 h-24 rounded-full bg-slate-900 border-2 border-slate-700 shadow-2xl animate-[spin_10s_linear_infinite]">
                        {badgePreviewImage ? (
                          <img
                            src={badgePreviewImage}
                            alt="preview"
                            className="w-16 h-16 rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-white px-2 text-center tracking-wider">
                            {floatingBadge.text || floatingBadge.storeName || (isAr ? "مكانك" : "Makanak")}
                          </span>
                        )}
                        <div className="absolute inset-1 rounded-full border border-dashed border-slate-600 pointer-events-none" />
                      </div>
                      <div className="text-sm font-semibold text-slate-200">
                        {floatingBadge.text || floatingBadge.storeName || (isAr ? "لم يتم تحديد مطعم" : "No store selected")}
                      </div>
                      <div className="text-xs text-emerald-400">
                        {isAr ? "الودجت يظهر ويدور على يسار الشاشة" : "Badge spins on left edge of home"}
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 text-sm">
                      {isAr ? "الودجت الدوار معطل حالياً في الصفحة الرئيسية" : "Floating badge is currently disabled on home"}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
  );
}
