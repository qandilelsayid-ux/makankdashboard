"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n";
import { queryClient } from "@/lib/queryClient";
import { useCityStore } from "@/store/cityStore";
import { useQuery } from "@tanstack/react-query";
import { Loader2, PlayCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Header button (client, 12 Dec): reopens every product paused for a while
 * ("موقوف مؤقتًا") in one click. Hidden when nothing is paused or the user
 * can't manage products. Products turned off as "غير متاح" are left alone.
 */
export function ReopenPausedButton() {
  const isAr = useLocale() === "ar";
  const cityId = useCityStore((state) => state.selectedCityId);
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["services", "pausedCount", cityId],
    queryFn: () => fetchHelper({ endPoint: ["services", "servicesUnavailable"], params: { kind: "paused", limit: 1, cityId: cityId ?? undefined }, redirectOnUnauthorized: false, silent: true }),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false
  });
  const paused = Number((data as any)?.data?.totals?.paused) || 0;
  if (!paused) return null;

  const reopen = async () => {
    const question = isAr
      ? `هتفتح ${paused} منتج موقوف مؤقتًا وهيظهروا للعملاء تاني. المنتجات "غير المتاحة" مش هتتفتح. متأكد؟`
      : `Reopen ${paused} paused products for customers? Unavailable products stay off.`;
    if (!window.confirm(question)) return;
    setBusy(true);
    const res = await fetchHelper<{ reopened: number }>({ endPoint: ["services", "servicesReopenPaused"], method: "PATCH", body: cityId ? { cityId } : {} });
    setBusy(false);
    if (res.success) {
      toast.success(isAr ? `تم فتح ${res.data?.reopened ?? paused} منتج` : `Reopened ${res.data?.reopened ?? paused} products`);
      queryClient.invalidateQueries({ queryKey: ["services"] });
    } else {
      toast.error(isAr ? "ما اتفتحوش، حاول تاني" : "Could not reopen, try again");
    }
  };

  return (
    <Button size="sm" variant="outline" className="h-8 gap-1 border-amber-400 text-amber-700" onClick={reopen} disabled={busy}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
      {isAr ? `افتح الموقوف (${paused})` : `Reopen paused (${paused})`}
    </Button>
  );
}
