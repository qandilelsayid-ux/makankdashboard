"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { StoreCategoryCheckboxes } from "./StoreCategoryCheckboxes";
import { useTranslations } from "@/lib/i18n";
import { useRouter } from "@/lib/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Percent, Trash2, Loader2 } from "lucide-react";

type DiscountType = "PERCENTAGE" | "FIXED";

/** The offer that is on the store now, to prefill the form. */
export interface CurrentStoreDiscount {
  value: number;
  type: DiscountType;
  platformShare: number;
  categoryIds: number[];
  /** e.g. "5% على المتجر كله" */
  label: string;
}

export function StoreDiscountButton({
  storeId,
  embedded = false,
  onChanged,
  current = null
}: {
  storeId: number;
  /** Current offer (from the pricing summary): prefills the form. */
  current?: CurrentStoreDiscount | null;
  /** Rendered inside the "Prices & offers" dialog instead of its own dialog. */
  embedded?: boolean;
  /** Called after any change, so the pricing summary can reload. */
  onChanged?: () => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>("PERCENTAGE");
  const [value, setValue] = useState<string>("");
  // Share (%) of this offer the platform carries, out of its commission.
  const [platformShare, setPlatformShare] = useState<string>("");
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [isApplying, setIsApplying] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  // Show the offer that is on the store now instead of an empty form.
  const currentKey = current ? JSON.stringify(current) : "";
  useEffect(() => {
    if (!embedded) return;
    setDiscountType(current?.type ?? "PERCENTAGE");
    setValue(current ? String(current.value) : "");
    setPlatformShare(current?.platformShare ? String(current.platformShare) : "");
    setCategoryIds(current?.categoryIds ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded, currentKey]);

  const numericValue = useMemo(() => {
    const val = Number(value);
    return isNaN(val) ? 0 : val;
  }, [value]);

  const handleApply = async () => {
    if (numericValue <= 0) {
      toast.error(t("pleaseEnterValidDiscountValue"));
      return;
    }
    // No category ticked = the whole store: make that an explicit choice.
    if (!categoryIds.length && !window.confirm(t("discountWholeStoreConfirm"))) {
      return;
    }

    if (discountType === "PERCENTAGE" && numericValue > 100) {
      toast.error(t("percentageDiscountCannotExceed100"));
      return;
    }

    setIsApplying(true);

    const res = await fetchHelper({
      endPoint: ["stores", storeId, "storeDiscount"],
      method: "PATCH",
      body: {
        discountType,
        value: numericValue,
        ...(categoryIds.length ? { categoryIds } : {}),
        ...(Number(platformShare) > 0 ? { platformShare: Math.min(100, Number(platformShare)) } : {})
      }
    });

    if (res.success) {
      const appliedCount = res.data?.appliedCount ?? 0;
      const skippedCount = res.data?.skipped?.length ?? 0;

      const reportText = t("discountAppliedReport")
        .replace("{appliedCount}", String(appliedCount))
        .replace("{skippedCount}", String(skippedCount));

      toast.success(t("discountAppliedSuccessfully"), {
        description: reportText
      });
      onChanged?.();
      setOpen(false);
      if (!embedded) {
        setValue("");
        setPlatformShare("");
        setCategoryIds([]);
      }
      router.refresh();
    } else {
      toast.error(t("error"), {
        description: res?.result?.message ?? t("error")
      });
    }

    setIsApplying(false);
  };

  const handleRemove = async () => {
    if (!categoryIds.length && !window.confirm(t("discountRemoveWholeStoreConfirm"))) {
      return;
    }
    setIsRemoving(true);

    const res = await fetchHelper({
      endPoint: ["stores", storeId, "storeDiscountRemove"],
      method: "PATCH",
      body: categoryIds.length ? { categoryIds } : {}
    });

    if (res.success) {
      toast.success(t("discountRemovedSuccessfully"));
      onChanged?.();
      setOpen(false);
      if (!embedded) {
        setValue("");
        setPlatformShare("");
        setCategoryIds([]);
      }
      router.refresh();
    } else {
      toast.error(t("error"), {
        description: res?.result?.message ?? t("error")
      });
    }

    setIsRemoving(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setDiscountType("PERCENTAGE");
      setValue("");
      setPlatformShare("");
      setCategoryIds([]);
    }
  };

  const body = (
    <div className="space-y-4 py-2">
      {embedded && (
        <p className="rounded-md border bg-muted/40 p-2.5 text-sm">
          {current ? (
            <>
              <span className="text-muted-foreground">{t("currentDiscount")}: </span>
              <span className="font-semibold">{current.label}</span>
            </>
          ) : (
            <span className="text-muted-foreground">{t("noCurrentDiscount")}</span>
          )}
        </p>
      )}
      <RadioGroup
        value={discountType}
        onValueChange={nextType => setDiscountType(nextType as DiscountType)}
        className="grid grid-cols-2 gap-3"
      >
        {(["PERCENTAGE", "FIXED"] as DiscountType[]).map(type => (
          <Label
            key={type}
            className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm font-medium hover:bg-muted/50"
          >
            <RadioGroupItem value={type} />
            {t(type)}
          </Label>
        ))}
      </RadioGroup>

      <div className="space-y-2">
        <Label htmlFor="store-discount-value">{t("Discount Value")}</Label>
        <Input
          id="store-discount-value"
          type="number"
          min={0}
          max={discountType === "PERCENTAGE" ? 100 : undefined}
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder={discountType === "PERCENTAGE" ? "0 - 100" : "0"}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="store-discount-platform-share">{t("platformDiscountShare")}</Label>
        <Input
          id="store-discount-platform-share"
          type="number"
          min={0}
          max={100}
          value={platformShare}
          onChange={e => setPlatformShare(e.target.value)}
          placeholder="0"
        />
        <p className="text-xs text-muted-foreground">{t("platformDiscountShareHint")}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="store-discount-category">{t("Discount Category")}</Label>
        <StoreCategoryCheckboxes storeId={storeId} value={categoryIds} onChange={setCategoryIds} />
        <p className="text-xs text-muted-foreground">{t("discountCategoryHint")}</p>
      </div>
    </div>
  );

  const actions = (
    <>
      <Button
        variant="destructive"
        className="gap-2 sm:mr-auto"
        onClick={handleRemove}
        disabled={isRemoving || isApplying}
      >
        {isRemoving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Trash2 className="h-4 w-4" />
        )}
        {categoryIds.length ? t("Remove Category Discount") : t("Remove Discount")}
      </Button>

      <div className="flex gap-2">
        {!embedded && (
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t("cancel")}
          </Button>
        )}
        <Button onClick={handleApply} disabled={isApplying || isRemoving}>
          {isApplying && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {t("apply")}
        </Button>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-3">
        {body}
        <div className="flex flex-col sm:flex-row justify-between gap-2">{actions}</div>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Percent className="h-4 w-4" />
          {t("storeProductsDiscount")}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("storeProductsDiscount")}</DialogTitle>
          <DialogDescription>
            {t("StoreDiscountDescription")}
          </DialogDescription>
        </DialogHeader>

        {body}

        <DialogFooter className="flex flex-col sm:flex-row justify-between gap-2">
          {actions}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
