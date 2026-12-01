// Shared order money helpers for the orders table and the dashboard overview.

/** Every discount on the order: coupon + fortune wheel + per-item store discounts. */
export const getOrderTotalDiscount = (order: Record<string, any>): number => {
  if (!order) return 0;
  
  const summary = order?.invoice?.summary;
  if (summary?.totalDiscount != null && Number(summary.totalDiscount) > 0) {
    return Number(summary.totalDiscount);
  }

  const explicitCoupon = Number(
    order?.discountAmount ?? 
    order?.discountValue ?? 
    summary?.couponDiscount ?? 
    summary?.discountValue ?? 
    0
  );
  const fortuneDiscount = Number(summary?.fortuneDiscount ?? 0);

  let itemDiscounts = Number(summary?.itemDiscount ?? 0);
  if (itemDiscounts === 0 && Array.isArray(order?.OrderItems)) {
    itemDiscounts = order.OrderItems.reduce((acc: number, item: any) => {
      const originalPrice = Number(item?.Service?.price ?? item?.service?.price ?? 0);
      const itemPrice = Number(
        item?.priceAfterDiscount ??
        item?.price ??
        item?.Service?.priceAfterDiscount ??
        item?.service?.priceAfterDiscount ??
        originalPrice
      );
      const diff = originalPrice > itemPrice ? originalPrice - itemPrice : 0;
      const count = Number(item?.count ?? item?.quantity ?? 1);
      return acc + diff * count;
    }, 0);
  }

  return explicitCoupon + fortuneDiscount + itemDiscounts;
};

/**
 * What the store commission really earns the platform on this order.
 * The commission markup first covers the order's discounts, so a 10%
 * commission on a 10% discount earns nothing (same rule the backend uses
 * for adminCommission and the wallets).
 */
export const getEffectiveStoreCommission = (order: Record<string, any>): number => {
  if (!order) return 0;
  const excess = order?.invoice?.summary?.excessStoreCommission;
  if (excess !== undefined && excess !== null) return Number(excess) || 0;
  const raw = Number(order?.storeCommission ?? order?.store_commission ?? order?.invoice?.summary?.storeCommission ?? 0);
  return Math.max(0, Number((raw - getOrderTotalDiscount(order)).toFixed(2)));
};
