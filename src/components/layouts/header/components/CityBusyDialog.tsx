import { useCallback, useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/axios";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

type City = { id: number; name: any };
type BusySettings = {
  busyMode: boolean;
  busyCityIds: number[];
  busyCityMessages: Record<string, string>;
};

/**
 * Order pause ("busy") per city. Each city has its own switch and optional
 * message, saved on its own (PATCH /api/settings/busy-city) so pausing Mahalla
 * never touches Samannoud. The super admin also gets "pause every city".
 * A city admin (onlyCityId) sees only their own city.
 */
export function CityBusyDialog({
  open,
  onOpenChange,
  locale,
  onlyCityId,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  locale: string;
  onlyCityId?: number | null;
  onChanged?: () => void;
}) {
  const ar = locale === "ar";
  const [cities, setCities] = useState<City[]>([]);
  const [settings, setSettings] = useState<BusySettings>({ busyMode: false, busyCityIds: [], busyCityMessages: {} });
  const [cityBusy, setCityBusy] = useState(false); // city admin: their city's state
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<number | "all" | null>(null);

  const name = (n: any) => (typeof n === "string" ? n : n?.[locale] ?? n?.ar ?? n?.en ?? "");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, citiesRes] = await Promise.all([
        apiClient.get("/api/settings/app-status", { params: onlyCityId ? { cityId: onlyCityId } : {} }),
        onlyCityId
          ? apiClient.get(`/api/cities/${onlyCityId}`)
          : apiClient.get("/api/cities", { params: { limit: 1000 } }),
      ]);
      const data = statusRes?.data?.data ?? statusRes?.data ?? {};
      const cfg = data.settings ?? {};
      const next: BusySettings = {
        busyMode: Boolean(cfg.busyMode),
        busyCityIds: Array.isArray(cfg.busyCityIds) ? cfg.busyCityIds.map(Number) : [],
        busyCityMessages: cfg.busyCityMessages && typeof cfg.busyCityMessages === "object" ? cfg.busyCityMessages : {},
      };
      setSettings(next);
      setMessages(next.busyCityMessages);
      setCityBusy(Boolean(data?.busy?.active));
      const raw = citiesRes?.data?.data;
      const list: City[] = onlyCityId ? (raw ? [raw] : []) : Array.isArray(raw) ? raw : raw?.data ?? [];
      setCities(list);
    } catch {
      toast.error(ar ? "تعذّر تحميل حالة المدن" : "Could not load cities status");
    } finally {
      setLoading(false);
    }
  }, [onlyCityId, ar]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const allPaused = !onlyCityId && settings.busyMode && settings.busyCityIds.length === 0;
  const isCityPaused = (id: number) =>
    onlyCityId ? cityBusy : settings.busyMode && (settings.busyCityIds.length === 0 || settings.busyCityIds.includes(id));

  const saveCity = async (id: number, busy: boolean) => {
    setSavingId(id);
    try {
      await apiClient.patch("/api/settings/busy-city", {
        cityId: id,
        busy,
        messageAr: (messages[String(id)] ?? "").trim(),
      });
      toast.success(
        busy
          ? ar ? "🟠 الطلبات اتوقفت في المدينة دي بس" : "🟠 Orders paused in this city only"
          : ar ? "🟢 الطلبات رجعت في المدينة دي" : "🟢 Orders resumed in this city"
      );
      await load();
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل التحديث" : "Update failed"));
    } finally {
      setSavingId(null);
    }
  };

  const setAll = async (busy: boolean) => {
    setSavingId("all");
    try {
      await apiClient.patch("/api/settings/app-status", { busyMode: busy, busyCityIds: [] });
      toast.success(
        busy
          ? ar ? "🟠 الطلبات اتوقفت في كل المدن" : "🟠 Orders paused in every city"
          : ar ? "🟢 الطلبات رجعت في كل المدن" : "🟢 Orders resumed in every city"
      );
      await load();
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل التحديث" : "Update failed"));
    } finally {
      setSavingId(null);
    }
  };

  const pausedCount = onlyCityId
    ? Number(cityBusy)
    : allPaused
    ? cities.length
    : cities.filter((c) => settings.busyCityIds.includes(Number(c.id))).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{ar ? "إيقاف الطلبات (ضغط طلبات)" : "Pause orders (high demand)"}</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed pt-1">
            {ar
              ? "وقّف أو شغّل كل مدينة لوحدها. المدينة الموقوفة: المطاعم والمارت والكشك والمندوب الخاص يظهروا مشغولين ومفيش طلبات جديدة، والعميل يقدر يتفرج ويتابع طلبه ويكلم الدعم. باقي المدن تفضل شغّالة عادي."
              : "Pause or resume each city on its own. In a paused city every store, Mart, Kiosk and courier shows busy and no new orders are taken; other cities keep working."}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-3">
            {!onlyCityId && (
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  allPaused ? "border-amber-400 bg-amber-50 dark:bg-amber-950/30" : ""
                }`}
              >
                <div className="text-sm">
                  <p className="font-semibold">{ar ? "كل المدن" : "Every city"}</p>
                  <p className="text-xs text-muted-foreground">
                    {allPaused
                      ? ar ? "كل المدن موقوفة دلوقتي" : "Every city is paused now"
                      : ar ? `${pausedCount} مدينة موقوفة من ${cities.length}` : `${pausedCount} of ${cities.length} cities paused`}
                  </p>
                </div>
                {savingId === "all" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <div className="flex gap-2">
                    {!allPaused && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={savingId !== null}
                        onClick={() => setAll(true)}
                        className="border-amber-500 text-amber-700"
                      >
                        {ar ? "وقّف كل المدن" : "Pause every city"}
                      </Button>
                    )}
                    {settings.busyMode && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={savingId !== null}
                        onClick={() => setAll(false)}
                        className="border-emerald-500 text-emerald-700"
                      >
                        {ar ? "شغّل كل المدن" : "Resume every city"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="max-h-[50vh] space-y-2 overflow-y-auto pe-1">
              {cities.map((c) => {
                const id = Number(c.id);
                const paused = isCityPaused(id);
                return (
                  <div
                    key={id}
                    className={`rounded-xl border p-3 ${paused ? "border-amber-300 bg-amber-50/60 dark:bg-amber-950/20" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{name(c.name) || `#${id}`}</p>
                        <p className={`text-xs ${paused ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400"}`}>
                          {paused ? (ar ? "موقوفة — مفيش طلبات جديدة" : "Paused — no new orders") : ar ? "شغّالة" : "Open"}
                        </p>
                      </div>
                      {savingId === id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      ) : (
                        <Switch
                          checked={paused}
                          disabled={savingId !== null}
                          onCheckedChange={(v) => saveCity(id, v)}
                          aria-label={ar ? `إيقاف الطلبات في ${name(c.name)}` : `Pause orders in ${name(c.name)}`}
                        />
                      )}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={messages[String(id)] ?? ""}
                        onChange={(e) => setMessages((m) => ({ ...m, [String(id)]: e.target.value }))}
                        placeholder={ar ? "رسالة للعميل (اختياري): ضغط طلبات، جرّب كمان نص ساعة" : "Message to customers (optional)"}
                        className="h-8 text-xs"
                      />
                      {paused && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          disabled={savingId !== null}
                          onClick={() => saveCity(id, true)}
                        >
                          {ar ? "حفظ الرسالة" : "Save"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
              {cities.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">{ar ? "مفيش مدن" : "No cities"}</p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
