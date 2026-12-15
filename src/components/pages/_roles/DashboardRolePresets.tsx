"use client";

import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Preset = {
  key: string;
  name: { ar: string; en: string };
  description: { ar: string; en: string };
  permissions: Record<string, string[]>;
};

// The ready-made dashboard roles (one job each) and, for the main admin, the
// button that creates them or brings them back to their preset permissions.
export function DashboardRolePresets({ canCreate }: { canCreate: boolean }) {
  const isAr = useLocale() === "ar";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { data } = useQuery({
    queryKey: ["rolePresetsInfo"],
    // Main admin only: a city admin gets a 403 here and simply sees no presets box.
    queryFn: () => fetchHelper({ endPoint: ["rolePresetsInfo"], isLocalized: false, silent: true, redirectOnUnauthorized: false }),
    staleTime: 5 * 60_000
  });
  const presets: Preset[] = Array.isArray((data as any)?.data) ? (data as any).data : [];

  const create = async () => {
    setBusy(true);
    const res = await fetchHelper({ endPoint: ["rolePresets"], method: "POST" });
    setBusy(false);
    if (res.success) {
      const rows: any[] = Array.isArray(res.data) ? (res.data as any[]) : [];
      const created = rows.filter(r => r.created).length;
      toast.success(isAr ? "الأدوار الجاهزة بقت موجودة" : "Ready-made roles are in place", {
        description: isAr
          ? `${created} دور جديد، و${rows.length - created} اتحدّث. تقدر تديها للمستخدمين من صفحة المستخدمين.`
          : `${created} new, ${rows.length - created} refreshed.`
      });
      router.refresh();
      window.location.reload();
    } else {
      toast.error(isAr ? "محصلش تغيير" : "Nothing changed", { description: (res as any)?.message ?? "" });
    }
  };

  if (!presets.length) return null;
  return (
    <Card className="mb-4">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {isAr ? "الأدوار الجاهزة" : "Ready-made roles"}
          </CardTitle>
          <CardDescription>
            {isAr
              ? "كل دور ليه شغلانة واحدة، وتقدر تدي المستخدم أكتر من دور من صفحة المستخدمين (أدوار إضافية). ولا دور فيهم بيشوف الحسابات والفلوس، ولا الكوبونات والعمولة والخصومات، ولا بيعدّل فاتورة أوردر، ولا بيغيّر الأدوار والصلاحيات. الحاجات دي للأدمن الرئيسي بس."
              : "One job per role; a user can hold several. None sees accounts, coupons, commission or discounts, edits an invoice or changes roles."}
          </CardDescription>
        </div>
        {canCreate && (
          <Button className="gap-1.5" onClick={create} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {isAr ? "إنشاء / تحديث الأدوار الجاهزة" : "Create / refresh ready-made roles"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {presets.map(p => (
          <div key={p.key} className="space-y-1.5 rounded-lg border p-3">
            <div className="font-semibold">{isAr ? p.name.ar : p.name.en}</div>
            <p className="text-xs text-muted-foreground">{isAr ? p.description.ar : p.description.en}</p>
            <div className="flex flex-wrap gap-1 pt-1">
              <Badge variant="outline" className="text-[10px]">
                {isAr ? `${Object.keys(p.permissions).length} قسم` : `${Object.keys(p.permissions).length} sections`}
              </Badge>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
