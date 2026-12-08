"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { Coins } from "lucide-react";
import { useState } from "react";
import { DriverCommissionDays } from "./DriverCommissionDays";
import { defaultPeriod, Period, PeriodPicker } from "./PeriodPicker";

// The driver page's "commission day by day" card.
export function DriverCommissionSection({ deliveryId }: { deliveryId: number }) {
  const isAr = useLocale() === "ar";
  const [period, setPeriod] = useState<Period>(() => defaultPeriod("week"));
  return (
    <Card className="border-border/60 bg-card/80">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-primary" />
            {isAr ? "العمولات يوم بيوم" : "Commission day by day"}
          </CardTitle>
          <CardDescription>
            {isAr ? "عمولة المندوب في كل يوم لوحده عشان الحساب معاه يبقى واضح." : "The driver's commission for each day on its own."}
          </CardDescription>
        </div>
        <Link href={`/driver-commission?driver=${deliveryId}`} className="text-sm text-primary hover:underline">
          {isAr ? "افتح في تقرير العمولات" : "Open in the commission report"}
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        <PeriodPicker value={period} onChange={setPeriod} />
        <DriverCommissionDays deliveryId={deliveryId} period={period} />
      </CardContent>
    </Card>
  );
}
