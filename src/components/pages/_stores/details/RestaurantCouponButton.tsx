import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n";
import { Link, useRouter } from "@/lib/navigation";
import { TicketPercent } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type RestaurantCoupon = { id: number; discountValue: number; code: string };

export function RestaurantCouponButton({
  storeId,
  coupon,
}: {
  storeId: number;
  coupon?: RestaurantCoupon;
}) {
  const ar = useLocale() === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  if (!coupon) {
    return (
      <Button asChild variant="outline" size="sm" className="gap-1.5">
        <Link href={`/coupons/create?restaurantId=${storeId}`}>
          <TicketPercent className="h-4 w-4" />
          {ar ? "إضافة كوبون خصم للمطعم" : "Add restaurant discount coupon"}
        </Link>
      </Button>
    );
  }

  const percentage = Number(value);
  const valid = Number.isInteger(percentage) && percentage >= 1 && percentage <= 100;

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    const result = await fetchHelper({
      endPoint: ["coupons", "couponStores", storeId, coupon.id, "couponPercentage"],
      method: "PATCH",
      body: { percentage },
    });
    setSaving(false);
    if (!result.success) {
      toast.error(result.message || (ar ? "تعذّر حفظ النسبة" : "Could not save the percentage"));
      return;
    }
    toast.success(ar ? "تم حفظ نسبة خصم المطعم" : "Restaurant discount percentage saved");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (saving) return;
      if (next) setValue(String(coupon.discountValue));
      setOpen(next);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <TicketPercent className="h-4 w-4" />
          {ar ? "نسبة كوبون المطعم" : "Restaurant coupon percentage"}
          <span dir="ltr" className="tabular-nums">{coupon.discountValue}%</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSave} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{ar ? "نسبة كوبون المطعم" : "Restaurant coupon percentage"}</DialogTitle>
            <DialogDescription>
              {ar ? "النسبة بتظهر للعميل وبتتطبق لما يستخدم الكود" : "Customers see the percentage and get the discount when they use the code"}{" "}
              <bdi className="font-medium">{coupon.code}</bdi>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="restaurant-coupon-percentage">{ar ? "الخصم (%)" : "Discount (%)"}</Label>
            <Input
              id="restaurant-coupon-percentage"
              type="number"
              min={1}
              max={100}
              step={1}
              required
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={saving}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!valid || saving || percentage === coupon.discountValue}>
              {ar ? "حفظ النسبة" : "Save percentage"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
