import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocale } from "@/lib/i18n";
import { useId } from "react";

export function DiscountFundingField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const isAr = useLocale() === "ar";
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{isAr ? "نسبة الخصم اللي مكانك هتتحملها (%)" : "Discount funded by Makanak (%)"}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant={Number(value) === 0 ? "secondary" : "outline"} onClick={() => onChange("0")}>
          {isAr ? "على المطعم" : "Restaurant funds it"}
        </Button>
        <Button type="button" size="sm" variant={Number(value) === 100 ? "secondary" : "outline"} onClick={() => onChange("100")}>
          {isAr ? "من عمولة مكانك" : "From Makanak commission"}
        </Button>
        <Input id={id} className="w-24" type="number" min={0} max={100} step="any" placeholder="0"
          value={value} onChange={event => onChange(event.target.value)} />
      </div>
      <p className="text-xs text-muted-foreground">
        {isAr
          ? "الاختيار ده للخصم لحد سعر المنيو. لو السعر النهائي أقل من سعر المنيو، مكانك تغطي العمولة والفرق تحت سعر المنيو يتقسم بالنص بينها وبين المطعم."
          : "This choice applies up to the menu price. If the final price goes below the menu price, Makanak covers the commission and shares the difference equally with the restaurant."}
      </p>
    </div>
  );
}
