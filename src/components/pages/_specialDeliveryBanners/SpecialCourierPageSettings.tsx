"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";

type PageBlock = { key: string; enabled: boolean };
type PageCircle = {
  enabled: boolean;
  restaurantName: string;
  text: string;
  image: string;
  /** Carried through untouched; no date control is shown in the dashboard. */
  expiresAt?: string;
};
type PageConfig = {
  blocks: PageBlock[];
  cards: Record<string, boolean>;
  circle: PageCircle;
};

const ENDPOINT = ["settings", "special-courier-page"] as any;

const BLOCK_LABELS: Record<string, { ar: string; en: string }> = {
  intro: { ar: "مقدمة الصفحة", en: "Intro header" },
  service_cards: { ar: "كروت خدمات المندوب", en: "Courier service cards" },
  circle: { ar: "الدايرة الدوارة", en: "Rotating circle" },
  sections: {
    ar: "أقسام الصفحة (بانرات ومطاعم)",
    en: "Page sections (banners & stores)",
  },
};

const CARD_LABELS: Record<string, { ar: string; en: string }> = {
  purchasing: { ar: "مندوب المشتريات", en: "Purchasing courier" },
  online: { ar: "مندوب الأونلاين", en: "Online courier" },
  pharmacy: { ar: "مندوب الصيدلية", en: "Pharmacy courier" },
};

export default function SpecialCourierPageSettings() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const fieldId = useId();
  const queryClient = useQueryClient();
  const queryKey = ["special-courier-page"];
  const [circleDraft, setCircleDraft] = useState<PageCircle | null>(null);

  const load = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetchHelper<PageConfig>({ endPoint: ENDPOINT });
      if (!response.success || !response.data) throw new Error(response.message);
      return response.data;
    },
  });

  const save = useMutation({
    mutationFn: async (config: PageConfig) => {
      const response = await fetchHelper<PageConfig>({
        endPoint: ENDPOINT,
        method: "PATCH",
        body: config,
      });
      if (!response.success || !response.data) throw new Error(response.message);
      return response.data;
    },
    onSuccess: (config) => {
      queryClient.setQueryData(queryKey, config);
      setCircleDraft(config.circle);
      toast.success(
        isAr ? "تم حفظ صفحة المندوب الخاص" : "Private courier page saved",
      );
    },
    onError: (error: any) =>
      toast.error(
        error?.message || (isAr ? "تعذّر الحفظ" : "Could not save"),
      ),
  });

  const config = load.data;

  useEffect(() => {
    if (config && !circleDraft) setCircleDraft(config.circle);
  }, [config, circleDraft]);

  // Every switch saves on its own, so flipping one on or off takes effect in the
  // app without a second "save" step.
  const commit = (next: PageConfig) => save.mutate(next);

  const toggleBlock = (index: number) => {
    if (!config) return;
    const blocks = config.blocks.map((block, i) =>
      i === index ? { ...block, enabled: !block.enabled } : block,
    );
    commit({ ...config, blocks });
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    if (!config) return;
    const target = index + direction;
    if (target < 0 || target >= config.blocks.length) return;
    const blocks = [...config.blocks];
    const [moved] = blocks.splice(index, 1);
    blocks.splice(target, 0, moved);
    commit({ ...config, blocks });
  };

  const toggleCard = (key: string) => {
    if (!config) return;
    commit({ ...config, cards: { ...config.cards, [key]: !config.cards[key] } });
  };

  const toggleCircle = (enabled: boolean) => {
    if (!config || !circleDraft) return;
    if (enabled && !circleDraft.restaurantName.trim()) {
      toast.error(
        isAr
          ? "اكتب اسم المطعم الأول بعدين فعّل الدايرة"
          : "Type the restaurant name before enabling the circle",
      );
      return;
    }
    const circle = { ...circleDraft, enabled };
    commit({ ...config, circle });
  };

  const saveCircleDetails = () => {
    if (!config || !circleDraft) return;
    if (circleDraft.enabled && !circleDraft.restaurantName.trim()) {
      toast.error(
        isAr ? "اكتب اسم المطعم" : "Type the restaurant name",
      );
      return;
    }
    commit({ ...config, circle: circleDraft });
  };

  const saving = save.isPending;
  const blockLabel = (key: string) =>
    BLOCK_LABELS[key]?.[isAr ? "ar" : "en"] ?? key;

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>
          {isAr ? "صفحة المندوب الخاص" : "Private courier page"}
        </CardTitle>
        <CardDescription>
          {isAr
            ? "ترتيب أقسام صفحة المندوب الخاص، إظهار أو إخفاء كل قسم، والدايرة الدوارة اللي بتفتح مندوب المشتريات بمطعم محدد وتوصيل مجاني."
            : "Order the private courier page blocks, show or hide each one, and set the rotating circle that opens the purchasing courier for one restaurant with free delivery."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {load.isPending ? (
          <p role="status">{isAr ? "جاري تحميل الإعدادات…" : "Loading settings…"}</p>
        ) : !config ? (
          <Button variant="outline" onClick={() => load.refetch()}>
            {isAr
              ? "تعذّر تحميل الإعدادات. حاول تاني"
              : "Could not load settings. Try again"}
          </Button>
        ) : (
          <>
            <div className="space-y-3">
              <h3 className="text-sm font-bold">
                {isAr ? "ترتيب الأقسام" : "Block order"}
              </h3>
              <ul className="space-y-2">
                {config.blocks.map((block, index) => (
                  <li
                    key={block.key}
                    className="flex items-center gap-3 rounded-md border bg-background px-3 py-2"
                  >
                    <span className="w-6 text-xs text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="flex-1 text-sm">{blockLabel(block.key)}</span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={isAr ? "لأعلى" : "Move up"}
                      disabled={saving || index === 0}
                      onClick={() => moveBlock(index, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={isAr ? "لأسفل" : "Move down"}
                      disabled={saving || index === config.blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Switch
                      checked={block.enabled}
                      disabled={saving}
                      aria-label={blockLabel(block.key)}
                      onCheckedChange={() => toggleBlock(index)}
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold">
                {isAr ? "كروت الخدمات" : "Service cards"}
              </h3>
              <div className="grid gap-2 md:grid-cols-3">
                {Object.keys(CARD_LABELS).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <Label htmlFor={`${fieldId}-card-${key}`}>
                      {CARD_LABELS[key][isAr ? "ar" : "en"]}
                    </Label>
                    <Switch
                      id={`${fieldId}-card-${key}`}
                      checked={config.cards[key] !== false}
                      disabled={saving}
                      onCheckedChange={() => toggleCard(key)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch
                  id={`${fieldId}-circle`}
                  checked={Boolean(circleDraft?.enabled)}
                  disabled={saving || !circleDraft}
                  onCheckedChange={toggleCircle}
                />
                <Label htmlFor={`${fieldId}-circle`}>
                  {isAr
                    ? "إظهار الدايرة الدوارة في التطبيق"
                    : "Show the rotating circle in the app"}
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                {isAr
                  ? "الدايرة بتظهر على صفحة المندوب الخاص. لما العميل يدوس عليها بيفتح مندوب المشتريات واسم المطعم مقفول، والتوصيل مجاني للمطعم ده بس."
                  : "The circle shows on the private courier page. Tapping it opens the purchasing courier with the restaurant name locked and free delivery for that restaurant only."}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-restaurant`}>
                    {isAr ? "اسم المطعم (مش لازم يكون في التطبيق)" : "Restaurant name (not in the app)"}
                  </Label>
                  <Input
                    id={`${fieldId}-restaurant`}
                    value={circleDraft?.restaurantName ?? ""}
                    maxLength={80}
                    disabled={saving || !circleDraft}
                    onChange={(event) =>
                      setCircleDraft((prev) =>
                        prev
                          ? { ...prev, restaurantName: event.target.value }
                          : prev,
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${fieldId}-text`}>
                    {isAr ? "نص الدايرة (اختياري)" : "Circle text (optional)"}
                  </Label>
                  <Input
                    id={`${fieldId}-text`}
                    value={circleDraft?.text ?? ""}
                    maxLength={40}
                    disabled={saving || !circleDraft}
                    onChange={(event) =>
                      setCircleDraft((prev) =>
                        prev ? { ...prev, text: event.target.value } : prev,
                      )
                    }
                  />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Label htmlFor={`${fieldId}-image`}>
                    {isAr ? "رابط صورة الدايرة (اختياري)" : "Circle image URL (optional)"}
                  </Label>
                  <Input
                    id={`${fieldId}-image`}
                    value={circleDraft?.image ?? ""}
                    placeholder="https://..."
                    disabled={saving || !circleDraft}
                    onChange={(event) =>
                      setCircleDraft((prev) =>
                        prev ? { ...prev, image: event.target.value } : prev,
                      )
                    }
                  />
                </div>
              </div>
              <Button onClick={saveCircleDetails} disabled={saving || !circleDraft}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isAr ? "حفظ بيانات الدايرة" : "Save circle details"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
