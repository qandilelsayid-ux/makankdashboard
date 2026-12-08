import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient } from "@/lib/axios";
import { useIsCityAdmin } from "@/hooks/useIsMainAdmin";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { toast } from "sonner";
import {
  Copy,
  Download,
  EyeOff,
  Info,
  Loader2,
  Plus,
  Printer,
  Search,
  Ticket,
  Trash2,
} from "lucide-react";
import { BatchDialog } from "./BatchDialog";
import {
  type CouponRow,
  type CouponState,
  STATE_LABEL,
  TYPE_LABEL,
  couponState,
  discountText,
  downloadCodesCsv,
  fmtDate,
  printCodes,
  textOf,
} from "./coupon-utils";

const PAGE = 24;
type Filter = "ALL" | "ACTIVE" | "USED_UP" | "EXPIRED" | "INACTIVE";

/**
 * Coupons page: simple cards with a clear state, usage bar and quick on/off,
 * plus the printed-code batches. Creating goes through the template wizard.
 */
export default function CouponsHub({
  canCreate,
  canEdit,
  canDelete,
}: {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const locale = useLocale();
  const ar = locale === "ar";
  const [tab, setTab] = useState<"coupons" | "batches">("coupons");
  // Printed-code batches are the main admin's; a city admin sees his city's coupons.
  const isCityAdmin = useIsCityAdmin();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [batchOpen, setBatchOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | string | null>(null);

  const coupons = useQuery({
    queryKey: ["couponsHub", filter, hiddenOnly, search, limit],
    queryFn: async () => {
      const res = await apiClient.get("/api/coupons", {
        params: {
          page: 1,
          limit,
          ...(filter !== "ALL" ? { state: filter } : {}),
          ...(hiddenOnly ? { isHidden: true } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
          "orderBy[0][id]": "desc",
        },
      });
      const body = res?.data ?? {};
      return { rows: (body.data ?? []) as CouponRow[], total: Number(body.total ?? 0) };
    },
  });

  const batches = useQuery({
    queryKey: ["couponBatches"],
    enabled: !isCityAdmin,
    queryFn: async () => {
      const res = await apiClient.get("/api/coupons/batches");
      return (res?.data?.data ?? []) as any[];
    },
  });

  const toggleActive = async (c: CouponRow, active: boolean) => {
    setBusyId(c.id);
    try {
      await apiClient.patch(`/api/coupons/${c.id}`, { active });
      toast.success(active ? (ar ? "الكوبون اشتغل" : "Coupon on") : ar ? "الكوبون اتوقف" : "Coupon off");
      coupons.refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل التحديث" : "Update failed"));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (c: CouponRow) => {
    if (!window.confirm(ar ? `تمسح الكوبون ${c.code}؟` : `Delete coupon ${c.code}?`)) return;
    setBusyId(c.id);
    try {
      await apiClient.delete(`/api/coupons/${c.id}`);
      toast.success(ar ? "اتمسح" : "Deleted");
      coupons.refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل المسح" : "Delete failed"));
    } finally {
      setBusyId(null);
    }
  };

  const batchCodes = async (b: any) => {
    const res = await apiClient.get(`/api/coupons/batches/${encodeURIComponent(b.batchCode)}`);
    return (res?.data?.data ?? []) as { code: string; used: boolean; active: boolean }[];
  };

  const toggleBatch = async (b: any, active: boolean) => {
    setBusyId(b.batchCode);
    try {
      await apiClient.patch(`/api/coupons/batches/${encodeURIComponent(b.batchCode)}`, { active });
      toast.success(active ? (ar ? "الدفعة اشتغلت" : "Batch on") : ar ? "الدفعة اتوقفت" : "Batch off");
      batches.refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل التحديث" : "Update failed"));
    } finally {
      setBusyId(null);
    }
  };

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code);
    toast.success(ar ? `اتنسخ ${code}` : `Copied ${code}`);
  };

  const FILTERS: { id: Filter; ar: string; en: string }[] = [
    { id: "ALL", ar: "الكل", en: "All" },
    { id: "ACTIVE", ar: "شغّال", en: "Active" },
    { id: "USED_UP", ar: "خلص", en: "Used up" },
    { id: "EXPIRED", ar: "انتهى", en: "Ended" },
    { id: "INACTIVE", ar: "موقوف", en: "Off" },
  ];

  return (
    <div className="space-y-5 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Ticket className="h-5 w-5 text-primary" /> {ar ? "الكوبونات" : "Coupons"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {ar
              ? "كل عميل يستخدم الكوبون مرة واحدة. الكوبون المخفي مش بيظهر في الأبلكيشن وبيشتغل لما حد يكتب الكود."
              : "Each customer can use a coupon once. Hidden coupons are not shown in the app; they work when typed."}
          </p>
        </div>
        {canCreate && (
          <div className="flex flex-wrap gap-2">
            {!isCityAdmin && (
              <Button variant="outline" onClick={() => setBatchOpen(true)}>
                <Printer className="me-2 h-4 w-4" /> {ar ? "أكواد مطبوعة" : "Printed codes"}
              </Button>
            )}
            <Button asChild>
              <Link href="/coupons/create">
                <Plus className="me-2 h-4 w-4" /> {ar ? "كوبون جديد" : "New coupon"}
              </Link>
            </Button>
          </div>
        )}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="coupons">{ar ? "الكوبونات" : "Coupons"}</TabsTrigger>
          {!isCityAdmin && (
            <TabsTrigger value="batches">
              {ar ? "الأكواد المطبوعة" : "Printed codes"}
              {batches.data?.length ? <span className="ms-1.5 rounded-full bg-muted px-1.5 text-[10px]">{batches.data.length}</span> : null}
            </TabsTrigger>
          )}
        </TabsList>

        {/* Coupons */}
        <TabsContent value="coupons" className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { setFilter(f.id); setLimit(PAGE); }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    filter === f.id ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60"
                  }`}
                >
                  {ar ? f.ar : f.en}
                </button>
              ))}
            </div>
            <label className="ms-1 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={hiddenOnly} onCheckedChange={(v) => { setHiddenOnly(v); setLimit(PAGE); }} />
              {ar ? "المخفية بس" : "Hidden only"}
            </label>
            <div className="relative ms-auto w-full sm:w-64">
              <Search className="absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                dir="ltr"
                value={search}
                onChange={(e) => { setSearch(e.target.value.toUpperCase()); setLimit(PAGE); }}
                placeholder={ar ? "دوّر بالكود" : "Search by code"}
                className="ps-8"
              />
            </div>
          </div>

          {coupons.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : !coupons.data?.rows.length ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              {ar ? "مفيش كوبونات هنا" : "No coupons here"}
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {coupons.data.rows.map((c) => {
                  const state: CouponState = couponState(c);
                  const pct = Math.min(100, Math.round((c.usageCount / Math.max(1, c.maxUsage)) * 100));
                  const canToggle = canEdit && state !== "EXPIRED";
                  return (
                    <div key={c.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{textOf(c.title, locale) || c.code}</p>
                          <button
                            type="button"
                            onClick={() => copy(c.code)}
                            className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 font-mono text-sm font-bold tracking-wide hover:bg-muted/70"
                            dir="ltr"
                            title={ar ? "انسخ الكود" : "Copy code"}
                          >
                            {c.code} <Copy className="h-3 w-3 opacity-60" />
                          </button>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATE_LABEL[state].cls}`}>
                          {ar ? STATE_LABEL[state].ar : STATE_LABEL[state].en}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-md bg-primary/10 px-2 py-0.5 font-bold text-primary">{discountText(c, ar)}</span>
                        <span className="rounded-md bg-muted px-2 py-0.5">{ar ? TYPE_LABEL[c.type]?.ar : TYPE_LABEL[c.type]?.en}</span>
                        {c.isHidden && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 px-2 py-0.5 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <EyeOff className="h-3 w-3" /> {ar ? "مخفي" : "Hidden"}
                          </span>
                        )}
                        {c.minOrderAmount > 0 && (
                          <span className="rounded-md bg-muted px-2 py-0.5">{ar ? `من ${c.minOrderAmount} ج` : `min ${c.minOrderAmount}`}</span>
                        )}
                        {c.CouponZones?.length ? (
                          <span className="rounded-md bg-muted px-2 py-0.5">{ar ? `${c.CouponZones.length} منطقة` : `${c.CouponZones.length} zones`}</span>
                        ) : null}
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                          <span>{ar ? "اتستخدم" : "Used"}</span>
                          <span dir="ltr">{c.usageCount} / {c.maxUsage}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div className={`h-full ${pct >= 100 ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      <p className="text-[11px] text-muted-foreground">
                        {fmtDate(c.startDate, locale)} ← {fmtDate(c.endDate, locale)}
                      </p>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
                        <label className={`flex items-center gap-2 text-xs ${canToggle ? "cursor-pointer" : "opacity-50"}`}>
                          {busyId === c.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Switch checked={c.active && state !== "EXPIRED"} disabled={!canToggle} onCheckedChange={(v) => toggleActive(c, v)} />
                          )}
                          {ar ? "شغّال" : "On"}
                        </label>
                        <div className="flex gap-1">
                          <Button asChild size="sm" variant="ghost" className="h-8 px-2">
                            <Link href={`/coupons/${c.id}`}><Info className="h-4 w-4" /></Link>
                          </Button>
                          {canDelete && (
                            <Button size="sm" variant="ghost" className="h-8 px-2 text-rose-600" disabled={busyId === c.id} onClick={() => remove(c)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {coupons.data.total > coupons.data.rows.length && (
                <div className="flex justify-center">
                  <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)} disabled={coupons.isFetching}>
                    {coupons.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? `عرض المزيد (${coupons.data.total - coupons.data.rows.length})` : "Show more"}
                  </Button>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Printed-code batches */}
        <TabsContent value="batches" className="space-y-3 pt-2">
          {batches.isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : !batches.data?.length ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              {ar ? "مفيش أكواد مطبوعة لسه. اضغط \"أكواد مطبوعة\" فوق عشان تولّد كروت." : "No printed codes yet."}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {batches.data.map((b) => {
                const pct = Math.min(100, Math.round((b.used / Math.max(1, b.count)) * 100));
                const status = b.expired ? "EXPIRED" : b.active ? (b.used >= b.count ? "USED_UP" : "ACTIVE") : "INACTIVE";
                const d = { discountType: b.discountType, discountValue: b.discountValue, maxDiscountValue: b.maxDiscountValue };
                return (
                  <div key={b.batchCode} className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{textOf(b.title, locale)}</p>
                        <p className="font-mono text-xs text-muted-foreground" dir="ltr">{b.batchCode}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATE_LABEL[status as CouponState].cls}`}>
                        {ar ? STATE_LABEL[status as CouponState].ar : STATE_LABEL[status as CouponState].en}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 font-bold text-primary">{discountText(d, ar)}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5">{ar ? `${b.count} كارت` : `${b.count} cards`}</span>
                      <span className="rounded-md bg-muted px-2 py-0.5">{ar ? "كل كود مرة واحدة" : "single use"}</span>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                        <span>{ar ? "اتستخدم" : "Used"}</span>
                        <span dir="ltr">{b.used} / {b.count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">{fmtDate(b.startDate, locale)} ← {fmtDate(b.endDate, locale)}</p>
                    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const rows = await batchCodes(b);
                          printCodes({
                            title: textOf(b.title, locale),
                            discount: discountText(d, true),
                            until: fmtDate(b.endDate, "ar"),
                            minOrder: b.minOrderAmount,
                            codes: rows.filter((r) => !r.used).map((r) => r.code),
                          });
                        }}
                      >
                        <Printer className="me-1.5 h-4 w-4" /> {ar ? "طباعة" : "Print"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => downloadCodesCsv(b.batchCode, await batchCodes(b), textOf(b.title, locale))}
                      >
                        <Download className="me-1.5 h-4 w-4" /> Excel
                      </Button>
                      {canEdit && !b.expired && (
                        <label className="ms-auto flex cursor-pointer items-center gap-2 text-xs">
                          {busyId === b.batchCode ? <Loader2 className="h-4 w-4 animate-spin" /> : (
                            <Switch checked={b.active} onCheckedChange={(v) => toggleBatch(b, v)} />
                          )}
                          {ar ? "شغّالة" : "On"}
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <BatchDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        locale={locale}
        onCreated={() => { batches.refetch(); setTab("batches"); }}
      />
    </div>
  );
}
