"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTranslations } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useIsCityAdmin, useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import { Loader2, PauseCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export const COMMISSION_PAUSE_CHANGED = "commission-pause-changed";

interface PauseStatus {
  allPaused: boolean;
  pausedStoreIds: number[];
  storePaused?: boolean;
}

// storeId given: pauses this store's commission. Without it: every store.
// While paused the app shows the store's own prices, so prices can be edited
// without removing the commission first. The commission values are kept.
export function CommissionPauseToggle({ storeId }: { storeId?: number }) {
  const t = useTranslations();
  const router = useRouter();
  const isMainAdmin = useIsMainAdmin();
  const isCityAdmin = useIsCityAdmin();
  const [status, setStatus] = useState<PauseStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await fetchHelper({
      endPoint: ["commissionPauseStatus"],
      params: storeId ? { storeId } : undefined,
      isLocalized: false
    });
    if (res.success) setStatus(res.data as PauseStatus);
  }, [storeId]);

  useEffect(() => {
    load();
    const onChange = () => load();
    window.addEventListener(COMMISSION_PAUSE_CHANGED, onChange);
    return () => window.removeEventListener(COMMISSION_PAUSE_CHANGED, onChange);
  }, [load]);

  const paused = storeId ? !!status?.storePaused : !!status?.allPaused;
  const pausedByAll = !!storeId && !!status?.allPaused;

  const save = async (next: boolean) => {
    setBusy(true);
    const res = storeId
      ? await fetchHelper({
          endPoint: ["stores", storeId, "storeCommissionPause"],
          method: "PATCH",
          body: { paused: next }
        })
      : await fetchHelper({
          endPoint: ["commissionPauseAll"],
          method: "PATCH",
          body: { paused: next }
        });
    if (res.success) {
      setStatus(prev => ({ ...(prev ?? { allPaused: false, pausedStoreIds: [] }), ...(res.data as PauseStatus) }));
      toast.success(next ? t("commissionPaused") : t("commissionResumed"));
      window.dispatchEvent(new Event(COMMISSION_PAUSE_CHANGED));
      router.refresh();
    } else {
      toast.error(res?.result?.message ?? t("error"));
    }
    setBusy(false);
  };

  const onToggle = (next: boolean) => {
    if (next) setConfirmOpen(true);
    else save(false);
  };

  const id = storeId ? `commission-pause-${storeId}` : "commission-pause-all";

  // Commission is the main admin's; a city admin pauses one store of his city
  // (never all stores). The API refuses anything else anyway.
  if (!isMainAdmin && !(isCityAdmin && storeId)) return null;

  return (
    <>
      <div
        className={`flex items-center gap-2.5 rounded-lg border px-3 py-1.5 transition-colors ${
          paused || pausedByAll ? "border-amber-400/60 bg-amber-500/10" : "bg-muted/30 hover:bg-muted/50"
        }`}
      >
        {busy || !status ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        ) : (
          <PauseCircle className={`h-4 w-4 ${paused || pausedByAll ? "text-amber-600" : "text-muted-foreground"}`} />
        )}
        <Label htmlFor={id} className="cursor-pointer text-sm font-medium">
          {storeId
            ? paused
              ? t("resumeCommission")
              : t("pauseCommission")
            : paused
              ? t("resumeAllCommission")
              : t("pauseAllCommission")}
        </Label>
        <Switch id={id} checked={paused} onCheckedChange={onToggle} disabled={busy || !status} />
      </div>
      {pausedByAll && !paused && (
        <span className="text-xs font-medium text-amber-700 dark:text-amber-400">{t("commissionPausedAllBadge")}</span>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{storeId ? t("pauseCommission") : t("pauseAllCommission")}</DialogTitle>
            <DialogDescription>
              {storeId ? t("pauseCommissionConfirm") : t("pauseAllCommissionConfirm")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              onClick={() => {
                setConfirmOpen(false);
                save(true);
              }}
            >
              {storeId ? t("pauseCommission") : t("pauseAllCommission")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
