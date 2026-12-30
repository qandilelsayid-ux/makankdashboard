"use client";

import { fetchHelper } from "@/api/fetch";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useTranslations } from "@/lib/i18n";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Store, Loader2 } from "lucide-react";

interface StorePickupToggleProps {
  storeId: number;
  initialEnabled?: boolean;
  globallyEnabled?: boolean;
}

export function StorePickupToggle({
  storeId,
  initialEnabled = false,
  globallyEnabled = true
}: StorePickupToggleProps) {
  const t = useTranslations();
  const [enabled, setEnabled] = useState<boolean>(initialEnabled);
  const [isToggling, setIsToggling] = useState(false);

  useEffect(() => {
    setEnabled(initialEnabled);
  }, [initialEnabled]);

  const handleToggle = async (checked: boolean) => {
    setIsToggling(true);
    const res = await fetchHelper<{ pickupEnabled: boolean }>({
      endPoint: ["stores", storeId, "storePickupToggle"],
      method: "PATCH",
      body: { enabled: checked }
    });

    if (res?.success) {
      const saved = res.data?.pickupEnabled ?? checked;
      setEnabled(saved);
      toast.success(
        saved ? t("storePickupEnabled") : t("storePickupDisabled")
      );
    } else {
      toast.error(res?.result?.message ?? t("error"));
    }
    setIsToggling(false);
  };

  return (
    <div className="mx-1 flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
      {isToggling ? (
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
      ) : (
        <Store className={`h-5 w-5 shrink-0 ${enabled && globallyEnabled ? "text-primary" : "text-muted-foreground"}`} />
      )}
      <Label
        htmlFor="store-pickup-toggle"
        className="flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 text-sm font-semibold"
      >
        <span>{t("storePickupLabel")}</span>
        <span className="text-xs font-normal leading-5 text-muted-foreground">
          {enabled ? t("storePickupOnHint") : t("storePickupOffHint")}
        </span>
        {!globallyEnabled && (
          <span className="text-xs leading-5 text-amber-600 dark:text-amber-400">{t("storePickupPaused")}</span>
        )}
      </Label>
      <Switch
        id="store-pickup-toggle"
        aria-label={t("storePickupLabel")}
        checked={enabled}
        onCheckedChange={handleToggle}
        disabled={isToggling}
      />
    </div>
  );
}
