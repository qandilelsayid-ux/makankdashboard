import { fetchHelper } from "@/api/fetch";
import { useLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";

export const CUSTOM_COMMISSION_CHANGED = "store-custom-commission-changed";

type Row = { customCommission: number; customCommissionType: "PERCENTAGE" | "FIXED" };

/**
 * Products with their own commission keep it even when the store commission
 * is 0, so their price in the app still carries it. Say so next to the store
 * commission instead of leaving "0%" alone.
 */
export function StoreCustomCommissionBadge({ storeId }: { storeId: number }) {
  const ar = useLocale() === "ar";
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchHelper({ endPoint: ["stores", storeId, "storeCustomCommission"], isLocalized: false }).then(res => {
        if (alive) setRows(res.success && Array.isArray(res.data) ? (res.data as Row[]) : []);
      });
    load();
    // The commission dialog fires this after adding or removing one.
    window.addEventListener(CUSTOM_COMMISSION_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener(CUSTOM_COMMISSION_CHANGED, load);
    };
  }, [storeId]);

  if (!rows.length) return null;
  const values = [...new Set(rows.map(r => (r.customCommissionType === "PERCENTAGE" ? `${r.customCommission}%` : `${r.customCommission}`)))];
  return (
    <div
      className="flex items-center gap-1.5 text-sm font-medium bg-amber-500/10 px-3 py-1.5 rounded-lg border border-amber-400/50 text-amber-800 dark:text-amber-300"
      title={ar ? "اضغط على زرار عمولة المتجر وامسحها من قايمة المنتجات اللي ليها عمولة خاصة" : "Open the commission dialog to remove it"}
    >
      {ar
        ? `${rows.length} منتج ليهم عمولة خاصة (${values.join("، ")}) — سعرهم في الأبلكيشن بالعمولة دي`
        : `${rows.length} products have their own commission (${values.join(", ")})`}
    </div>
  );
}
