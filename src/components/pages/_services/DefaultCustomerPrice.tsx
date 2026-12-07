import { PriceAmount } from "@/components/PriceAmount";

export interface DefaultCustomerPricing {
  beforeDiscount: number;
  total: number;
}

export function DefaultCustomerPrice({ pricing, fallback }: { pricing?: DefaultCustomerPricing | null; fallback?: unknown }) {
  const total = pricing?.total ?? fallback;
  if (typeof total !== "number" || !Number.isFinite(total)) return <span>—</span>;

  return (
    <div className="flex flex-col whitespace-nowrap">
      {pricing && pricing.beforeDiscount > total && (
        <span className="text-xs font-normal text-muted-foreground line-through">
          <PriceAmount value={pricing.beforeDiscount} />
        </span>
      )}
      <PriceAmount value={total} />
    </div>
  );
}
