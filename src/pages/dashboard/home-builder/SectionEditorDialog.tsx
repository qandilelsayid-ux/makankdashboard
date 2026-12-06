import { useEffect, useMemo, useState } from "react";
import { fetchHelper } from "@/api/fetch";
import SelectPaginated from "@/components/common/Inputs/select/SelectPaginatedInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useLocale, useTranslations } from "@/lib/i18n";
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AdminHomeSection,
  getLocalizedText,
  HomeBannerActionType,
  HomeSectionBannerItem,
  HomeSectionType,
  moveArrayItem,
  resolveDashboardImageUrl,
  SECTION_TYPE_META,
} from "./homeBuilderUtils";

const STORE_PICKER: ["stores"] = ["stores"];
const CATEGORY_PICKER: ["categories"] = ["categories"];
const PRODUCT_PICKER: ["services"] = ["services"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingSection: AdminHomeSection | null;
  cities: any[];
  defaultPage?: string;
  onSaved: () => void;
}

export default function SectionEditorDialog({
  open,
  onOpenChange,
  editingSection,
  cities,
  defaultPage,
  onSaved,
}: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const isAr = locale === "ar";

  const [saving, setSaving] = useState(false);
  const [uploadingHeader, setUploadingHeader] = useState(false);
  const [uploadingBannerIdx, setUploadingBannerIdx] = useState<number | null>(null);

  const [type, setType] = useState<HomeSectionType>("STORES");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [subtitleAr, setSubtitleAr] = useState("");
  const [subtitleEn, setSubtitleEn] = useState("");
  const [cityId, setCityId] = useState<string>("ALL");
  const [isActive, setIsActive] = useState(true);
  const [headerBannerImage, setHeaderBannerImage] = useState<string>("");

  // Curated stores & products
  const [allStores, setAllStores] = useState<any[]>([]);
  const [allServices, setAllServices] = useState<any[]>([]);
  const [allTemplates, setAllTemplates] = useState<any[]>([]);
  const [storeFilterId, setStoreFilterId] = useState<string>("ALL");
  const [itemSearch, setItemSearch] = useState("");
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [saveError, setSaveError] = useState("");

  const [selectedStores, setSelectedStores] = useState<any[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [selectedTemplates, setSelectedTemplates] = useState<any[]>([]);
  const [banners, setBanners] = useState<HomeSectionBannerItem[]>([]);
  const pickerScope = useMemo(
    () => cityId === "ALL" ? undefined : [{ key: "cityId", value: Number(cityId) }],
    [cityId],
  );

  useEffect(() => {
    if (!open) return;

    if (editingSection) {
      setType(editingSection.type);
      setTitleAr(editingSection.title?.ar || "");
      setTitleEn(editingSection.title?.en || "");
      setSubtitleAr(editingSection.subtitle?.ar || "");
      setSubtitleEn(editingSection.subtitle?.en || "");
      setCityId(editingSection.cityId ? String(editingSection.cityId) : "ALL");
      setIsActive(editingSection.isActive);
      setHeaderBannerImage(editingSection.headerBannerImage || "");
      setSelectedStores(
        (editingSection.Stores || [])
          .map((item) => item.Store || { id: item.storeId, name: { ar: `#${item.storeId}` } })
          .filter(Boolean),
      );
      setSelectedProducts(
        (editingSection.Products || [])
          .map(
            (item) =>
              item.Service || { id: item.serviceId, name: { ar: `#${item.serviceId}` } },
          )
          .filter(Boolean),
      );
      setSelectedTemplates((editingSection.Templates || []).map(
        (item) => item.Template || { id: item.templateId, name: { ar: `#${item.templateId}` } },
      ));
      setBanners(
        (editingSection.Banners || []).map((b) => ({
          id: b.id,
          image: b.image,
          actionType: b.actionType || "NONE",
          targetStoreId: b.targetStoreId ?? null,
          targetCategoryId: b.targetCategoryId ?? null,
          targetServiceId: b.targetServiceId ?? null,
          externalUrl: b.externalUrl ?? "",
          sortOrder: b.sortOrder,
        })),
      );
    } else {
      setType("STORES");
      setTitleAr("");
      setTitleEn("");
      setSubtitleAr("");
      setSubtitleEn("");
      setCityId("ALL");
      setIsActive(true);
      setHeaderBannerImage("");
      setSelectedStores([]);
      setSelectedProducts([]);
      setSelectedTemplates([]);
      setBanners([]);
    }
    setItemSearch("");
    setStoreFilterId("ALL");
    setOptionsError("");
    setSaveError("");
  }, [open, editingSection]);

  useEffect(() => {
    if (!open || (type !== "STORES" && type !== "PRODUCTS" && type !== "CATEGORIES")) return;
    if (type === "CATEGORIES" && editingSection?.isBuiltIn) return;
    let active = true;
    const endPoint = type === "STORES" ? STORE_PICKER : type === "PRODUCTS" ? PRODUCT_PICKER : ["storeTemplates"] as const;
    const updateOptions = type === "STORES" ? setAllStores : type === "PRODUCTS" ? setAllServices : setAllTemplates;
    updateOptions([]);
    setOptionsError("");
    setLoadingOptions(true);
    const search = itemSearch.trim();
    const timer = setTimeout(async () => {
      const res = await fetchHelper({
        endPoint: [...endPoint],
        params: {
          limit: 50,
          ...(cityId === "ALL" ? {} : { cityId: Number(cityId) }),
          ...(search ? (type === "CATEGORIES" ? { name: search } : { search }) : {}),
          ...(type === "CATEGORIES" ? { active: true } : {}),
          ...(type === "PRODUCTS" ? {
            available: true,
            status: "ACTIVE",
            ...(storeFilterId === "ALL" ? {} : { storeId: Number(storeFilterId) }),
          } : {}),
        },
        redirectOnUnauthorized: false,
      });
      if (!active) return;
      if (res.success && Array.isArray(res.data)) {
        updateOptions(res.data);
      } else {
        setOptionsError(res.message || (isAr ? "تعذّر تحميل الاختيارات" : "Could not load section items"));
      }
      setLoadingOptions(false);
    }, search ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, type, editingSection?.isBuiltIn, itemSearch, cityId, storeFilterId, isAr]);

  const uploadImageFile = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append("image", file);
    const res = await fetchHelper({
      endPoint: ["homeAdminUpload"],
      method: "POST",
      body: formData,
      redirectOnUnauthorized: false,
    });
    if (res?.success && res?.data?.image) {
      return res.data.image;
    }
    toast.error(res?.message || (isAr ? "فشل رفع الصورة" : "Image upload failed"));
    return null;
  };

  const handleHeaderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHeader(true);
    const path = await uploadImageFile(file);
    setUploadingHeader(false);
    if (path) setHeaderBannerImage(path);
    e.target.value = "";
  };

  const handleBannerUpload = async (
    idx: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBannerIdx(idx);
    const path = await uploadImageFile(file);
    setUploadingBannerIdx(null);
    if (path) {
      setBanners((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, image: path } : item)),
      );
    }
    e.target.value = "";
  };

  const filteredAvailableStores = useMemo(() => {
    const selectedIds = new Set(selectedStores.map((s) => Number(s.id)));
    return allStores.filter((s) => {
      if (selectedIds.has(Number(s.id))) return false;
      return !s.isBlocked && s.isStoreAccepted !== false &&
        (cityId === "ALL" || Number(s.cityId) === Number(cityId));
    });
  }, [allStores, selectedStores, cityId]);

  const filteredAvailableProducts = useMemo(() => {
    const selectedIds = new Set(selectedProducts.map((p) => Number(p.id)));
    return allServices.filter((svc) => {
      if (selectedIds.has(Number(svc.id))) return false;
      const svcStoreId = svc.storeId ?? svc.Store?.id;
      if (storeFilterId !== "ALL" && Number(svcStoreId) !== Number(storeFilterId)) {
        return false;
      }
      if (
        cityId !== "ALL" &&
        svc.Store?.cityId != null &&
        Number(svc.Store.cityId) !== Number(cityId)
      ) {
        return false;
      }
      return true;
    });
  }, [allServices, selectedProducts, storeFilterId, cityId]);

  const handleSave = async () => {
    if (saving || uploadingHeader || uploadingBannerIdx !== null) return;
    setSaveError("");
    if (!titleAr.trim() && !titleEn.trim()) {
      toast.error(isAr ? "اكتب عنوان القسم" : "Section title is required");
      return;
    }

    if (isActive && !editingSection?.isBuiltIn &&
      ((type === "STORES" && !selectedStores.length) ||
        (type === "PRODUCTS" && !selectedProducts.length) ||
        (type === "CATEGORIES" && !selectedTemplates.length) ||
        (type === "BANNER" && !banners.length))) {
      setSaveError(isAr ? "أضف محتوى للقسم قبل ما تفعّله." : "Add content before enabling this section.");
      return;
    }
    if (type === "BANNER" && banners.some((b) => !b.image.trim() ||
      (b.actionType === "STORE" && !b.targetStoreId) ||
      (b.actionType === "CATEGORY" && !b.targetCategoryId) ||
      (b.actionType === "PRODUCT" && !b.targetServiceId) ||
      (b.actionType === "URL" && !b.externalUrl?.trim()))) {
      setSaveError(isAr ? "كمّل الصورة والوجهة المختارة لكل بانر." : "Complete the image and selected destination for each banner.");
      return;
    }

    setSaving(true);
    const payload: Record<string, any> = {
      title: {
        ar: titleAr.trim() || titleEn.trim(),
        en: titleEn.trim() || titleAr.trim(),
      },
      subtitle:
        subtitleAr.trim() || subtitleEn.trim()
          ? { ar: subtitleAr.trim(), en: subtitleEn.trim() }
          : null,
      cityId: cityId === "ALL" ? null : Number(cityId),
      isActive,
      page:
        editingSection?.key?.startsWith("special_") ||
        defaultPage === "SPECIAL_SERVICES"
          ? "SPECIAL_SERVICES"
          : "HOME",
      headerBannerImage: headerBannerImage || null,
    };

    if (!editingSection) {
      payload.type = type;
    }
    if (type === "STORES") {
      payload.storeIds = selectedStores.map((s) => Number(s.id));
    } else if (type === "PRODUCTS") {
      payload.productIds = selectedProducts.map((p) => Number(p.id));
    } else if (type === "CATEGORIES" && !editingSection?.isBuiltIn) {
      payload.templateIds = selectedTemplates.map((item) => Number(item.id));
    } else if (type === "BANNER") {
      payload.banners = banners.map((b, idx) => ({
        image: b.image,
        actionType: b.actionType,
        targetStoreId: b.actionType === "STORE" ? Number(b.targetStoreId || 0) || null : null,
        targetCategoryId:
          b.actionType === "CATEGORY" ? Number(b.targetCategoryId || 0) || null : null,
        targetServiceId:
          b.actionType === "PRODUCT" ? Number(b.targetServiceId || 0) || null : null,
        externalUrl: b.actionType === "URL" ? b.externalUrl || null : null,
        sortOrder: idx + 1,
      }));
    }

    const res = editingSection
      ? await fetchHelper({
          endPoint: ["homeAdminSections", editingSection.id],
          method: "PATCH",
          body: payload,
          redirectOnUnauthorized: false,
        })
      : await fetchHelper({
          endPoint: ["homeAdminSections"],
          method: "POST",
          body: payload,
          redirectOnUnauthorized: false,
        });

    setSaving(false);
    if (res.success && res.data?.id) {
      toast.success(isAr ? "تم حفظ القسم بنجاح" : "Section saved");
      onOpenChange(false);
      onSaved();
    } else {
      const message = String(res.message || "");
      if (res.code === 403 || /forbidden/i.test(message)) {
        setSaveError(isAr ? "حسابك محتاج صلاحية إضافة أو تعديل السكاشن." : "Your account needs permission to save sections.");
      } else if (message.includes("must belong to the section city")) {
        setSaveError(isAr ? "اختار مطاعم ومنتجات من نفس مدينة القسم." : "Choose stores and products in the section city.");
      } else {
        setSaveError(message || (isAr ? "حدث خطأ أثناء الحفظ" : "Save failed"));
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (!saving) onOpenChange(value);
    }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingSection ? t("editSection") : t("addSection")}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* Section Type + City + Active */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <Label>{t("sectionType")}</Label>
              <Select
                value={type}
                onValueChange={(v) => {
                  setType(v as HomeSectionType);
                  setItemSearch("");
                }}
                disabled={Boolean(editingSection)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STORES">{SECTION_TYPE_META.STORES[isAr ? "ar" : "en"]}</SelectItem>
                  <SelectItem value="PRODUCTS">{SECTION_TYPE_META.PRODUCTS[isAr ? "ar" : "en"]}</SelectItem>
                  <SelectItem value="BANNER">{SECTION_TYPE_META.BANNER[isAr ? "ar" : "en"]}</SelectItem>
                  <SelectItem value="CATEGORIES">{SECTION_TYPE_META.CATEGORIES[isAr ? "ar" : "en"]}</SelectItem>
                  {editingSection &&
                    !["STORES", "PRODUCTS", "BANNER", "CATEGORIES"].includes(editingSection.type) && (
                      <SelectItem value={editingSection.type}>
                        {SECTION_TYPE_META[editingSection.type][isAr ? "ar" : "en"]}
                      </SelectItem>
                    )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t("selectCityScope")}</Label>
              <Select value={cityId} onValueChange={(value) => {
                setCityId(value);
                setStoreFilterId("ALL");
              }}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("allCitiesGlobal")}</SelectItem>
                  {cities.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {getLocalizedText(c.name, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between border rounded-md px-3 py-2">
              <Label className="cursor-pointer">{isAr ? "مفعل في الرئيسية" : "Visible"}</Label>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </div>

          {/* Titles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("sectionTitleAr")}</Label>
              <Input
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="مثال: المطاعم الأكثر شهرة"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("sectionTitleEn")}</Label>
              <Input
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Popular Restaurants"
              />
            </div>
          </div>

          {/* Subtitles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("sectionSubtitleAr")}</Label>
              <Input
                value={subtitleAr}
                onChange={(e) => setSubtitleAr(e.target.value)}
                placeholder="وصف قصير تحت العنوان"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("sectionSubtitleEn")}</Label>
              <Input
                value={subtitleEn}
                onChange={(e) => setSubtitleEn(e.target.value)}
                placeholder="Short subtitle"
              />
            </div>
          </div>

          {/* Optional Header Banner Image */}
          {type !== "BANNER" && <div className="space-y-1.5 border rounded-lg p-3 bg-muted/20">
            <Label>{t("headerBannerOptional")}</Label>
            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border rounded-md cursor-pointer hover:bg-accent">
                {uploadingHeader ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                <span>{isAr ? "رفع صورة" : "Upload Image"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleHeaderUpload}
                />
              </label>
              {headerBannerImage && (
                <div className="flex items-center gap-2">
                  <img
                    src={resolveDashboardImageUrl(headerBannerImage)}
                    alt="header"
                    className="h-12 w-24 object-cover rounded border"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => setHeaderBannerImage("")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>}

          {(type === "STORES" || type === "PRODUCTS" ||
            (type === "CATEGORIES" && !editingSection?.isBuiltIn)) && loadingOptions && (
            <p role="status" className="text-sm text-muted-foreground">
              {isAr ? "جاري تحميل الاختيارات…" : "Loading options…"}
            </p>
          )}
          {optionsError && type !== "BANNER" && (
            <p role="alert" className="text-sm text-destructive">{optionsError}</p>
          )}

          {type === "CATEGORIES" && !editingSection?.isBuiltIn && (
            <div className="space-y-3 rounded-lg border p-3">
              <Label>{isAr ? "الفئات في القسم" : "Categories in this section"}</Label>
              {selectedTemplates.map((item, index) => (
                <div key={item.id} className="flex items-center justify-between gap-2 rounded-md border p-2">
                  <span className="truncate">{getLocalizedText(item.name, locale)}</span>
                  <div className="flex shrink-0 gap-1">
                    <Button type="button" size="icon" variant="ghost" disabled={index === 0}
                      aria-label={isAr ? "حرّك لأعلى" : "Move up"}
                      onClick={() => setSelectedTemplates((selected) => moveArrayItem(selected, index, -1))}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" disabled={index === selectedTemplates.length - 1}
                      aria-label={isAr ? "حرّك لأسفل" : "Move down"}
                      onClick={() => setSelectedTemplates((selected) => moveArrayItem(selected, index, 1))}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="text-destructive"
                      aria-label={isAr ? "احذف الفئة من القسم" : "Remove category"}
                      onClick={() => setSelectedTemplates((selected) => selected.filter((row) => row.id !== item.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              <Input value={itemSearch} onChange={(e) => setItemSearch(e.target.value)}
                placeholder={isAr ? "ابحث عن فئة لإضافتها" : "Find a category to add"} />
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {allTemplates.filter((item) => !selectedTemplates.some((row) => row.id === item.id)).map((item) => (
                  <button type="button" key={item.id} className="flex w-full items-center justify-between rounded border p-2 text-sm hover:bg-accent"
                    onClick={() => setSelectedTemplates((selected) => [...selected, item])}>
                    {getLocalizedText(item.name, locale)}
                    <Plus className="h-4 w-4 text-primary" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STORES CURATION */}
          {type === "STORES" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border rounded-lg p-3">
              <div className="space-y-2">
                <Label className="font-semibold">
                  {t("pickStores")} ({selectedStores.length})
                </Label>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedStores.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center border border-dashed rounded">
                      {isAr
                        ? "لم يتم اختيار مطاعم بعد — سيظل القسم مخفياً حتى تضيف مطاعم"
                        : "No stores selected — section stays hidden until you add stores"}
                    </p>
                  ) : (
                    selectedStores.map((store, idx) => (
                      <div
                        key={store.id}
                        className="flex items-center justify-between gap-2 p-2 border rounded-md bg-background"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-muted-foreground w-5">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-medium truncate">
                            {getLocalizedText(store.name, locale)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() =>
                              setSelectedStores((prev) => moveArrayItem(prev, idx, -1))
                            }
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === selectedStores.length - 1}
                            onClick={() =>
                              setSelectedStores((prev) => moveArrayItem(prev, idx, 1))
                            }
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() =>
                              setSelectedStores((prev) =>
                                prev.filter((s) => Number(s.id) !== Number(store.id)),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder={isAr ? "ابحث عن مطعم..." : "Search stores..."}
                    className="pl-8"
                  />
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {filteredAvailableStores.slice(0, 60).map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => setSelectedStores((prev) => [...prev, store])}
                      className="w-full flex items-center justify-between p-2 text-sm border rounded hover:bg-accent text-left"
                    >
                      <span className="truncate">
                        {getLocalizedText(store.name, locale)}
                      </span>
                      <Plus className="h-4 w-4 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS CURATION */}
          {type === "PRODUCTS" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border rounded-lg p-3">
              <div className="space-y-2">
                <Label className="font-semibold">
                  {t("pickProducts")} ({selectedProducts.length})
                </Label>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {selectedProducts.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center border border-dashed rounded">
                      {isAr
                        ? "لم يتم اختيار منتجات بعد — سيظل القسم مخفياً حتى تضيف منتجات"
                        : "No products selected — section stays hidden until you add products"}
                    </p>
                  ) : (
                    selectedProducts.map((prod, idx) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-2 p-2 border rounded-md bg-background"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            #{idx + 1} {getLocalizedText(prod.name, locale)}
                          </div>
                          {prod.Store && (
                            <div className="text-xs text-muted-foreground truncate">
                              {getLocalizedText(prod.Store.name, locale)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() =>
                              setSelectedProducts((prev) => moveArrayItem(prev, idx, -1))
                            }
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            disabled={idx === selectedProducts.length - 1}
                            onClick={() =>
                              setSelectedProducts((prev) => moveArrayItem(prev, idx, 1))
                            }
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() =>
                              setSelectedProducts((prev) =>
                                prev.filter((p) => Number(p.id) !== Number(prod.id)),
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <SelectPaginated
                  name="section-product-store"
                  apiUrl={STORE_PICKER}
                  searchFilters={pickerScope}
                  value={storeFilterId === "ALL" ? "" : storeFilterId}
                  onChange={(value) => setStoreFilterId(String(value || "ALL"))}
                  placeholder={isAr ? "فلتر بالمطعم" : "Filter by store"}
                />
                <div className="relative">
                  <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder={isAr ? "ابحث عن منتج أو وجبة..." : "Search products..."}
                    className="pl-8"
                  />
                </div>
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {filteredAvailableProducts.slice(0, 60).map((svc) => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSelectedProducts((prev) => [...prev, svc])}
                      className="w-full flex items-center justify-between p-2 text-sm border rounded hover:bg-accent text-left"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {getLocalizedText(svc.name, locale)}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {getLocalizedText(svc.Store?.name, locale)} • {svc.price} EGP
                        </div>
                      </div>
                      <Plus className="h-4 w-4 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* BANNER / SHOWCASE SECTION */}
          {type === "BANNER" && (
            <div className="space-y-3 border rounded-lg p-3">
              <div className="flex items-center justify-between">
                <Label className="font-semibold">
                  {t("sectionBanners")} ({banners.length})
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setBanners((prev) => [
                      ...prev,
                      {
                        image: "",
                        actionType: "NONE",
                        targetStoreId: null,
                        targetCategoryId: null,
                        targetServiceId: null,
                        externalUrl: "",
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4 mr-1" />
                  {t("addBannerImage")}
                </Button>
              </div>

              {banners.length === 0 && (
                <p className="text-xs text-muted-foreground py-4 text-center border border-dashed rounded">
                  {isAr
                    ? "أضف صورة واحدة لتظهر كصورة مميزة، أو أكثر من صورة لتظهر كسلايدر"
                    : "Add 1 image for a showcase card or 2+ for an auto-carousel"}
                </p>
              )}

              <div className="space-y-3">
                {banners.map((banner, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 border rounded-md bg-muted/20 items-center"
                  >
                    <div className="md:col-span-4 space-y-2">
                      {banner.image ? (
                        <img
                          src={resolveDashboardImageUrl(banner.image)}
                          alt={`banner-${idx}`}
                          className="h-24 w-full object-cover rounded border"
                        />
                      ) : (
                        <div className="h-24 w-full flex items-center justify-center rounded border border-dashed text-xs text-muted-foreground">
                          {isAr ? "لا توجد صورة" : "No image"}
                        </div>
                      )}
                      <label className="inline-flex items-center justify-center w-full gap-1.5 px-2.5 py-1.5 text-xs border rounded cursor-pointer hover:bg-accent bg-background">
                        {uploadingBannerIdx === idx ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        <span>{isAr ? "اختيار صورة" : "Upload Image"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleBannerUpload(idx, e)}
                        />
                      </label>
                    </div>

                    <div className="md:col-span-6 space-y-2">
                      <div className="space-y-1">
                        <Label className="text-xs">{t("actionType")}</Label>
                        <Select
                          value={banner.actionType}
                          onValueChange={(v) =>
                            setBanners((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, actionType: v as HomeBannerActionType }
                                  : item,
                              ),
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE">
                              {isAr ? "بدون توجيه (صورة فقط)" : "None (Image only)"}
                            </SelectItem>
                            <SelectItem value="STORE">
                              {isAr ? "فتح مطعم محدد" : "Open Store"}
                            </SelectItem>
                            <SelectItem value="CATEGORY">
                              {isAr ? "فتح فئة / قسم" : "Open Category"}
                            </SelectItem>
                            <SelectItem value="PRODUCT">
                              {isAr ? "فتح منتج محدد" : "Open Product"}
                            </SelectItem>
                            <SelectItem value="URL">
                              {isAr ? "رابط خارجي" : "External URL"}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {banner.actionType === "STORE" && (
                        <SelectPaginated
                          name={`banner-store-${idx}`}
                          apiUrl={STORE_PICKER}
                          searchFilters={pickerScope}
                          value={banner.targetStoreId ? String(banner.targetStoreId) : ""}
                          onChange={(v) =>
                            setBanners((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, targetStoreId: Number(v) || null } : item,
                              ),
                            )
                          }
                          placeholder={isAr ? "اختر المطعم" : "Select store"}
                        />
                      )}

                      {banner.actionType === "CATEGORY" && (
                        <SelectPaginated
                          name={`banner-category-${idx}`}
                          apiUrl={CATEGORY_PICKER}
                          searchTermKey="name"
                          value={
                            banner.targetCategoryId ? String(banner.targetCategoryId) : ""
                          }
                          onChange={(v) =>
                            setBanners((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, targetCategoryId: Number(v) || null } : item,
                              ),
                            )
                          }
                          placeholder={isAr ? "اختر الفئة" : "Select category"}
                        />
                      )}

                      {banner.actionType === "PRODUCT" && (
                        <SelectPaginated
                          name={`banner-product-${idx}`}
                          apiUrl={PRODUCT_PICKER}
                          searchFilters={pickerScope}
                          value={
                            banner.targetServiceId ? String(banner.targetServiceId) : ""
                          }
                          onChange={(v) =>
                            setBanners((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, targetServiceId: Number(v) || null } : item,
                              ),
                            )
                          }
                          placeholder={isAr ? "اختر المنتج" : "Select product"}
                        />
                      )}

                      {banner.actionType === "URL" && (
                        <Input
                          value={banner.externalUrl || ""}
                          onChange={(e) =>
                            setBanners((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, externalUrl: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="https://..."
                        />
                      )}
                    </div>

                    <div className="md:col-span-2 flex md:flex-col items-center justify-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => setBanners((prev) => moveArrayItem(prev, idx, -1))}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === banners.length - 1}
                        onClick={() => setBanners((prev) => moveArrayItem(prev, idx, 1))}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() =>
                          setBanners((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {isAr ? "إلغاء" : "Cancel"}
          </Button>
          <Button onClick={handleSave} disabled={saving || uploadingHeader || uploadingBannerIdx !== null}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {isAr ? "حفظ التعديلات" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
