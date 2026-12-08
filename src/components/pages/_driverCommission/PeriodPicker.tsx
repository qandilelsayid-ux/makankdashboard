"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/lib/i18n";
import { PeriodKey, periodRange } from "./commission-utils";

export interface Period {
  key: PeriodKey;
  fromDate: string;
  toDate: string;
}

export const defaultPeriod = (key: Exclude<PeriodKey, "custom"> = "today"): Period => ({ key, ...periodRange(key) });

// Quick periods (today / yesterday / this week / this month / last month) and
// a custom from–to. A single day = the same date in both boxes.
export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const isAr = useLocale() === "ar";
  const quick: [Exclude<PeriodKey, "custom">, string][] = [
    ["today", isAr ? "النهارده" : "Today"],
    ["yesterday", isAr ? "امبارح" : "Yesterday"],
    ["week", isAr ? "الأسبوع ده" : "This week"],
    ["month", isAr ? "الشهر ده" : "This month"],
    ["lastMonth", isAr ? "الشهر اللي فات" : "Last month"]
  ];
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-wrap gap-1.5">
        {quick.map(([key, label]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={value.key === key ? "default" : "outline"}
            onClick={() => onChange({ key, ...periodRange(key) })}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">{isAr ? "من" : "From"}</span>
          <Input
            type="date"
            className="h-9 w-[150px]"
            value={value.fromDate}
            max={value.toDate}
            onChange={e => e.target.value && onChange({ key: "custom", fromDate: e.target.value, toDate: value.toDate })}
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-muted-foreground">{isAr ? "إلى" : "To"}</span>
          <Input
            type="date"
            className="h-9 w-[150px]"
            value={value.toDate}
            min={value.fromDate}
            onChange={e => e.target.value && onChange({ key: "custom", fromDate: value.fromDate, toDate: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
