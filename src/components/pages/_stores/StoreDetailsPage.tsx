import { stores } from "@/pages/dashboard/stores/types";
import { useIsCityAdmin, useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import ResetPeriodButton from "@/components/pages/_dashboard/ResetPeriodButton";
import { StoreAbout } from "./details/StoreAbout";
import { StorePricingChip, StorePricingDialog } from "../_pricing/StorePricingDialog";
import { ApplyTemplateButton } from "./details/ApplyTemplateButton";
import { StoreApprovalAction } from "./StoreApprovalAction";
import { StoreHero } from "./details/StoreHero";
import { StoreSidebar } from "./details/StoreSidebar";
import { StoreStats } from "./details/StoreStats";
import { StoreTabs } from "./details/StoreTabs";
import { StoreManagedByAdminToggle } from "./details/StoreManagedByAdminToggle";
import { RestaurantCouponButton } from "./details/RestaurantCouponButton";
import { StorePickupToggle } from "./details/StorePickupToggle";
import { StorePrepTimeButton } from "./details/StorePrepTimeButton";
import { StoreReportDialog } from "./details/StoreReportDialog";
import { StoreSettleWalletButton } from "./details/StoreSettleWalletButton";
import { StoreSettleFortuneDiscountButton } from "./details/StoreSettleFortuneDiscountButton";
import { StorePickupWalletDebt } from "./details/StorePickupWalletDebt";
import { useTranslations } from "@/lib/i18n";
import { AlertTriangle } from "lucide-react";

interface StoreDetailsPageProps {
  data: stores & {
    editableRestaurantCouponId?: number | null;
    pickupEnabled?: boolean;
    pickupGloballyEnabled?: boolean;
    pickupBranchBalances?: {
      id: number;
      name?: string | Record<string, string>;
      Wallet?: { currentBalance?: number } | null;
    }[];
  };
  branches: ApiResponse<any[]>;
  categories: ApiResponse<any[]>;
  orders: ApiResponse<any[]>;
  services: ApiResponse<any[]>;
  appliedTemplates: ApiResponse<any[]>;
  bundles: ApiResponse<any[]>;
}

export default function StoreDetailsPage({
  data,
  branches,
  categories,
  orders,
  services,
  appliedTemplates,
  bundles
}: StoreDetailsPageProps) {
  const t = useTranslations();
  // Commission / discounts / coupons and the store's money: main admin only.
  const isMainAdmin = useIsMainAdmin();
  // Commission / prices & offers and the restaurant coupon: main admin, or the
  // city admin for his own city's stores (the API refuses other cities).
  const isCityAdmin = useIsCityAdmin();
  const canPricing = isMainAdmin || isCityAdmin;
  // Mart / Kiosk charge the prices the admin sets: no commission there.
  const isMartOrKiosk = Boolean((data as any)?.isMart || (data as any)?.isKiosk);
  const currentCommission = Number((data as any)?.commission ?? (data as any)?.commotion ?? 0);
  const currentCommissionType = ((data as any)?.commissionType === "FIXED" ? "FIXED" : "PERCENTAGE") as
    | "PERCENTAGE"
    | "FIXED";

  const walletBalance =
    ((data as any)?.branches || []).reduce(
      (acc: number, b: any) => acc + Number(b?.Wallet?.currentBalance || 0),
      0
    ) || 0;

  const accumulatedDiscount =
    ((data as any)?.branches || []).reduce(
      (acc: number, b: any) => acc + Number(b?.Wallet?.accumulatedFortuneDiscount || 0),
      0
    ) || 0;
  const pendingPlatformSubsidy = accumulatedDiscount / 2;

  const isPendingApproval = (data as any)?.isStoreAccepted === false;

  return (
    <div className="flex flex-col gap-8 pb-20">
      {isPendingApproval && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 px-4 py-3">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-sm font-medium">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            {t("storePendingReviewBanner")}
          </div>
          <StoreApprovalAction storeId={Number(data.id)} />
        </div>
      )}

      {/* Hero + commission action in one strip */}
      <div className="space-y-3">
        <StoreHero data={data} />
        {/* Info badges — commission & discount */}
        <div className="flex flex-wrap items-center gap-2 px-1">
          {isMartOrKiosk && (
            <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground bg-muted/50 px-3 py-1.5 rounded-lg border">
              {t("martKioskNoCommission")}
            </div>
          )}
          {/* Commission, product commissions, discounts and pause in one line */}
          {canPricing && <StorePricingChip storeId={Number(data.id)} />}
          {accumulatedDiscount > 0 && (
            <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground bg-amber-500/10 dark:bg-amber-500/20 px-3 py-1.5 rounded-lg border border-amber-400/40">
              <span>{t("Unsettled Fortune Discounts") || "خصومات معلقة"}:</span>
              <span className="text-amber-700 dark:text-amber-400 font-semibold">{accumulatedDiscount.toFixed(2)} {t("EGP") || "ج.م"}</span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">(دعم المنصة 50%: {pendingPlatformSubsidy.toFixed(2)} ج.م)</span>
            </div>
          )}
        </div>

        {!isMartOrKiosk && (isMainAdmin || isCityAdmin) && (
          <StorePickupToggle
            key={data.id}
            storeId={Number(data.id)}
            initialEnabled={data.pickupEnabled}
            globallyEnabled={data.pickupGloballyEnabled}
          />
        )}

        {/* Action buttons — scrollable row on mobile */}
        <div className="flex items-center gap-2 px-1 overflow-x-auto pb-1 scrollbar-none">
          <div className="flex items-center gap-2 shrink-0">
            <StoreManagedByAdminToggle
              storeId={Number(data.id)}
              initialEnabled={(data as any).managedByAdmin}
            />
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-nowrap">
            {canPricing && (
              <StorePricingDialog
                storeId={Number(data.id)}
                isMartOrKiosk={isMartOrKiosk}
                initialCommission={currentCommission}
                initialCommissionType={currentCommissionType}
              />
            )}
            {canPricing && !isMartOrKiosk && (
              <RestaurantCouponButton
                storeId={data.id}
                coupon={data.Coupon?.id === data.editableRestaurantCouponId ? data.Coupon : undefined}
              />
            )}
            <ApplyTemplateButton storeId={Number(data.id)} />
            <StorePrepTimeButton
              storeId={Number(data.id)}
              initialPrepTime={Number((data as any)?.prepTimeMinutes ?? 0)}
              initialDeliveryMin={Number((data as any)?.deliveryTimeMinMinutes ?? 0)}
              initialDeliveryMax={Number((data as any)?.deliveryTimeMaxMinutes ?? 0)}
              initialMinOrderAmount={Number((data as any)?.minOrderAmount ?? 0)}
            />
          </div>
          {/* Store accounts (money), kept apart from prices so they aren't hit by mistake */}
          {isMainAdmin && (
          <div className="flex items-center gap-2 shrink-0 flex-nowrap border-s ps-3 ms-1">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              {t("storeAccounts") || "حسابات المتجر"}
            </span>
            <ResetPeriodButton
              endPoint={["storeResetPeriod"]}
              label={t("Reset Store Period") || "تصفير فترة المتجر"}
              variant="secondary"
            />
            <StoreSettleWalletButton
              storeId={Number(data.id)}
              currentBalance={walletBalance}
              storeName={typeof data.name === "string" ? data.name : (data.name as any)?.ar ?? ""}
              isPartner={(data as any).isPartner}
            />
            <StoreSettleFortuneDiscountButton
              storeId={Number(data.id)}
              accumulatedDiscounts={accumulatedDiscount}
              storeName={typeof data.name === "string" ? data.name : (data.name as any)?.ar ?? ""}
            />
            <StoreReportDialog
              store={data}
              storeId={Number(data.id)}
            />
          </div>
          )}
        </div>
      </div>

      {/* Two-column: main content left, sidebar right */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <StoreStats data={data} />
          {isMainAdmin && (
            <StorePickupWalletDebt storeId={Number(data.id)} branches={data.pickupBranchBalances ?? []} />
          )}
          <StoreAbout data={data} />
        </div>

        {(data?.lat && data?.lng) && (
          <div className="lg:col-span-1">
            <StoreSidebar data={data} />
          </div>
        )}
      </div>

      {/* Full-width data tabs */}
      <StoreTabs
        branches={branches}
        categories={categories}
        orders={orders}
        services={services}
        appliedTemplates={appliedTemplates}
        bundles={bundles}
        storeId={Number(data.id)}
      />
    </div>
  );
}
