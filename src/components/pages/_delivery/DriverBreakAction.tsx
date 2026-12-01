import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/axios";
import { queryClient } from "@/lib/queryClient";
import { useLocale } from "@/lib/i18n";
import { toast } from "sonner";
import { Coffee, Loader2 } from "lucide-react";

const PRESETS = [15, 30, 60, 120];

type BreakStatus = { onBreak: boolean; untilLabel: string | null; minutesLeft: number };

/**
 * Admin control over one driver's break: start a break for N minutes (no
 * orders reach them until it ends) or end the current break early.
 */
export default function DriverBreakAction({ deliveryId }: { deliveryId: number }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState("30");
  const [saving, setSaving] = useState(false);

  const status = useQuery({
    queryKey: ["driverBreak", deliveryId],
    queryFn: async () => {
      const res = await apiClient.get(`/api/delivery/${deliveryId}/break`);
      return (res?.data?.data ?? { onBreak: false, untilLabel: null, minutesLeft: 0 }) as BreakStatus;
    },
    refetchInterval: 60_000,
  });
  const b = status.data;

  const refresh = () => {
    status.refetch();
    queryClient.invalidateQueries({ queryKey: ["delivery"] });
  };

  const start = async () => {
    const m = Number(minutes);
    if (!(m >= 1 && m <= 720)) return toast.error(ar ? "المدة من 1 لـ 720 دقيقة" : "1–720 minutes");
    setSaving(true);
    try {
      await apiClient.post(`/api/delivery/${deliveryId}/break`, { minutes: m });
      toast.success(ar ? `المندوب في استراحة ${m} دقيقة` : `Driver on a ${m}-minute break`);
      refresh();
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل بدء الاستراحة" : "Failed"));
    } finally {
      setSaving(false);
    }
  };

  const end = async () => {
    setSaving(true);
    try {
      await apiClient.delete(`/api/delivery/${deliveryId}/break`);
      toast.success(ar ? "الاستراحة خلصت والمندوب رجع" : "Break ended");
      refresh();
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (ar ? "فشل إنهاء الاستراحة" : "Failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className={`gap-2 rounded-xl text-xs font-semibold ${
          b?.onBreak ? "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200" : ""
        }`}
      >
        <Coffee className="h-4 w-4" />
        {b?.onBreak
          ? ar ? `في استراحة لحد ${b.untilLabel ?? ""}` : `On break until ${b.untilLabel ?? ""}`
          : ar ? "استراحة" : "Break"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{ar ? "استراحة المندوب" : "Driver break"}</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed pt-1">
              {ar
                ? "وقت الاستراحة المندوب بيبقى أوفلاين: مش بيوصله طلبات ومش هتقدر تسند له طلب، وبيرجع لوحده لما المدة تخلص."
                : "During a break the driver is offline: no orders reach them, and they come back automatically when it ends."}
            </DialogDescription>
          </DialogHeader>

          {b?.onBreak ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center dark:bg-amber-950/30">
                <p className="text-sm">{ar ? "في استراحة لحد" : "On break until"}</p>
                <p className="text-2xl font-extrabold">{b.untilLabel}</p>
                <p className="text-xs text-muted-foreground">{ar ? `فاضل ${b.minutesLeft} دقيقة` : `${b.minutesLeft} min left`}</p>
              </div>
              <Button className="w-full" onClick={end} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? "أنهِ الاستراحة دلوقتي" : "End break now"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setMinutes(String(p))}
                    className={`rounded-lg border py-2 text-sm font-semibold ${
                      minutes === String(p) ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted/60"
                    }`}
                  >
                    {p >= 60 ? (ar ? `${p / 60} س` : `${p / 60}h`) : ar ? `${p} د` : `${p}m`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Input type="number" min={1} max={720} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
                <span className="shrink-0 text-sm text-muted-foreground">{ar ? "دقيقة" : "min"}</span>
              </div>
              <Button className="w-full" onClick={start} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : ar ? "ابدأ الاستراحة" : "Start break"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
