import { PriceAmount } from "@/components/PriceAmount";
import { fetchHelper } from "@/api/fetch";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import DeliveryProfileHeader from "@/components/pages/_delivery/DeliveryProfileHeader";
import DeliveryScheduleSection from "@/components/pages/_delivery/DeliveryScheduleSection";
import DeliveryDateFilterToolbar from "@/components/pages/_delivery/DeliveryDateFilterToolbar";
import DriverOrdersTable, { driverOrderStatus } from "@/components/pages/_delivery/DriverOrdersTable";
import { DriverCommissionSection } from "@/components/pages/_driverCommission/DriverCommissionSection";
import ResetWalletAction from "@/components/pages/_delivery/ResetWalletAction";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Link } from "@/lib/navigation";
import { Banknote, Calendar, CheckCircle2, Clock3, PackageCheck, PackageX, Search } from "lucide-react";
import { getLocale, getTranslations } from "@/lib/i18n";

type LocalizedText = string | { ar?: string; en?: string } | null | undefined;

type DashboardOrder = {
  id: number;
  customerName?: string | null;
  customerPhone?: string | null;
  storeName?: LocalizedText;
  productsSummary?: Array<{ quantity?: number; name?: LocalizedText }>;
  invoiceTotal?: number | string | null;
  deliveryPrice?: number | string | null;
  notes?: string | null;
  status?: string | null;
  createdAt?: string | null;
  customDeliveryKind?: "PURCHASE" | "RESTAURANT" | "ONLINE" | "PHARMACY" | null;
  zoneId?: number | null;
  zoneName?: LocalizedText;
  stations?: Array<{
    sequence: number;
    type: "PICKUP" | "DROPOFF";
    name?: string | null;
    lat?: number | null;
    lng?: number | null;
    zoneId?: number | null;
    zoneName?: LocalizedText;
    addressDetails?: string | null;
    contactPhone?: string | null;
  }>;
};

type DriverPeriodAccount = {
  cashCollected: number;
  cashRemittance: number;
  cashToAccountFor?: number;
  remittanceToAdmin?: number;
  cashCommission?: number;
  otherCashDue?: number;
  onlineCommission?: number;
  cashDeliveryRetained: number;
  deliveryFees: number;
  deliveryFeesCash?: number;
  deliveryFeesCard?: number;
  deliverySupportTotal?: number;
  deliveryFeesWallet?: number;
  deliveryFeesOther?: number;
  onlineOrdersTotalExDelivery?: number;
  tips: number;
  deliverySupport: number;
  orderReimbursements: number;
  deliveryEarnings: number;
  dueFromPlatform: number;
  netSettlement?: number;
  onlineOrdersTotal: number;
  platformCommission: number;
  payments: Array<{ method: string; orders: number; orderTotal: number; deliveryFees: number; tips: number; dueFromPlatform: number }>;
};

type DeliveryDashboard = {
  profile?: Record<string, any>;
  statistics?: {
    selectedDate?: string;
    acceptedOrders?: number;
    rejectedOrders?: number;
    deliveredOrders?: number;
  };
  financialSummary?: {
    totalOrdersAmount?: number;
    deliveryFees?: number;
    adminCommission?: number;
    walletBalance?: number;
    collectedCash?: number;
    cashCollectedInPeriod?: number;
    cashInHand?: number;
    periodAccount?: DriverPeriodAccount;
  };
  acceptanceSummary?: {
    acceptedOrders?: number;
    rejectedOrders?: number;
  };
  orders?: DashboardOrder[];
};

type PeriodAccountFinance = {
  deliveryFees?: number | null;
  deliverySupport?: number | null;
  onlineOrdersTotal?: number | null;
  deliveryFeesCash?: number | null;
  deliveryFeesCard?: number | null;
  deliveryFeesWallet?: number | null;
  deliveryFeesOther?: number | null;
  deliverySupportTotal?: number | null;
  onlineOrdersTotalExDelivery?: number | null;
};

type FinanceRow = {
  ar: string;
  en: string;
  value: number;
  /** Sub-rows are shown under the row above and are part of its value. */
  sub?: boolean;
};

const has = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** True only when the API sent the 12 Dec channel-split fields. */
function hasChannelSplit(account: PeriodAccountFinance): boolean {
  return has(account.deliveryFeesCash) && has(account.deliverySupportTotal);
}

/**
 * Collected delivery fees and the Makanak support line, in the order they are shown.
 * Old payload: the two original rows with their original labels.
 * New payload: cash fees, support including card delivery, then the card part marked
 * "of which" so it is never added twice. Wallet and other stay on their own rows.
 */
function collectedDeliveryRows(account: PeriodAccountFinance): FinanceRow[] {
  if (!hasChannelSplit(account)) {
    return [
      {
        ar: "رسوم التوصيل المدفوعة",
        en: "Delivery fees paid by customers",
        value: account.deliveryFees ?? 0,
      },
      {
        ar: "دعم التوصيل من مكانك",
        en: "Makanak delivery subsidy",
        value: account.deliverySupport ?? 0,
      },
    ];
  }

  const rows: FinanceRow[] = [
    {
      ar: "رسوم التوصيل المحصلة كاش",
      en: "Delivery fees collected in cash",
      value: account.deliveryFeesCash as number,
    },
    {
      ar: "دعم التوصيل من مكانك (شامل توصيل الفيزا)",
      en: "Makanak delivery support (including card delivery)",
      value: account.deliverySupportTotal as number,
    },
  ];
  // Genuine zeros are kept: only a missing field hides a row.
  if (has(account.deliveryFeesCard) && account.deliveryFeesCard > 0) {
    rows.push({
      ar: "منها توصيل طلبات الفيزا",
      en: "of which card orders delivery",
      value: account.deliveryFeesCard,
      sub: true,
    });
  }
  if (has(account.deliveryFeesWallet) && account.deliveryFeesWallet > 0) {
    rows.push({
      ar: "رسوم توصيل مدفوعة بالمحفظة",
      en: "Delivery fees paid from the wallet",
      value: account.deliveryFeesWallet,
    });
  }
  if (has(account.deliveryFeesOther) && account.deliveryFeesOther > 0) {
    rows.push({
      ar: "رسوم توصيل بقنوات أونلاين أخرى",
      en: "Delivery fees paid on other online channels",
      value: account.deliveryFeesOther,
    });
  }
  return rows;
}

/**
 * The online order row. Old payload keeps the original "including delivery" figure and
 * label; new payload shows the total without the delivery fee, plus how much delivery
 * was taken out, so the two can be reconciled on screen.
 */
function onlineOrderRows(account: PeriodAccountFinance): FinanceRow[] {
  if (!has(account.onlineOrdersTotalExDelivery)) {
    return [
      {
        ar: "إجمالي الطلبات الأونلاين شامل التوصيل",
        en: "Online order total including delivery",
        value: account.onlineOrdersTotal ?? 0,
      },
    ];
  }
  const withoutDelivery = account.onlineOrdersTotalExDelivery as number;
  const rows: FinanceRow[] = [
    {
      ar: "إجمالي الطلبات الأونلاين (بدون التوصيل)",
      en: "Online order total excluding delivery",
      value: withoutDelivery,
    },
  ];
  if (has(account.onlineOrdersTotal)) {
    const removed = Math.round((account.onlineOrdersTotal - withoutDelivery) * 100) / 100;
    if (removed > 0) {
      rows.push({
        ar: "منها التوصيل",
        en: "of which delivery",
        value: removed,
        sub: true,
      });
    }
  }
  return rows;
}

function getLocalizedText(value: LocalizedText, locale: string) {
  if (!value) return "—";
  if (typeof value === "string") return value;
  return value[locale as "ar" | "en"] || value.ar || value.en || "—";
}

function formatMoney(value: number | string | null | undefined, locale: string) {
  const numberValue = Number(value ?? 0);
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
    maximumFractionDigits: 2
  }).format(Number.isFinite(numberValue) ? numberValue : 0);
}

function formatProducts(products: DashboardOrder["productsSummary"], locale: string) {
  if (!products?.length) return "—";
  return products
    .map(product => `${product.quantity ?? 1}× ${getLocalizedText(product.name, locale)}`)
    .join("، ");
}

function getStatusVariant(status?: string | null): "success" | "warning" | "destructive" | "secondary" {
  if (status === "DELIVERED") return "success";
  if (["REJECTED", "CANCELLED", "PAYMENT_FAILD", "PAYMENT_FAILED"].includes(String(status))) return "destructive";
  if (["ON_THE_WAY", "READY_PICKUP", "PREPARING"].includes(String(status))) return "warning";
  return "secondary";
}

function DriverPeriodFinance({ account, ar }: { account: DriverPeriodAccount; ar: boolean }) {
  const payments: Record<string, [string, string]> = {
    CASH: ["كاش", "Cash"], CARD: ["بطاقة بنكية", "Bank card"], WALLET: ["محفظة التطبيق", "App wallet"],
    INSTAPAY: ["إنستاباي", "InstaPay"], VODAFONE_CASH: ["فودافون كاش", "Vodafone Cash"],
    BANK_TRANSFER: ["تحويل بنكي", "Bank transfer"], TRANSFER: ["تحويل", "Transfer"], ONLINE: ["أونلاين", "Online"],
  };
  const label = (arabic: string, english: string) => ar ? arabic : english;
  const net = account.netSettlement;
  const primary = [
    [label("الكاش المحصّل من العملاء", "Cash collected from customers"), account.cashCollected],
    [label("التوريد للإدارة (عمولة + رسوم خدمة)", "Due to Makanak (commission + service fee)"),
      account.remittanceToAdmin ?? account.cashToAccountFor ?? account.cashRemittance],
    [label("أرباح التوصيل المدفوعة للمندوب كاش", "Driver earnings already received in cash"), account.cashDeliveryRetained],
  ] as const;
  // Client, 12 Dec: collected delivery fees are split by channel and the card part sits
  // inside the Makanak support line. A payload from before the split keeps the original
  // rows and labels rather than relabelling an aggregate as cash; see the rows module.
  const deliveryRows = collectedDeliveryRows(account);
  const onlineRows = onlineOrderRows(account);
  // Tips are the driver's own line (client, 11 Dec), not part of delivery.
  const earnings = deliveryRows.map((row) => [label(row.ar, row.en), row.value, row.sub] as const);
  if (account.orderReimbursements) earnings.push([label("تعويضات الطلبات", "Order reimbursements"), account.orderReimbursements, false]);
  const settlement = [
    [label("المتبقي للمندوب قبل المقاصة", "Remaining due to the driver before settlement"), account.dueFromPlatform],
    [account.cashCommission === undefined ? label("المستحق للإدارة من الكاش", "Cash owed to Makanak")
      : label("عمولة الكاش المستحقة على المندوب", "Cash order commission owed by the driver"), account.cashCommission ?? account.cashRemittance],
  ] as Array<readonly [string, number]>;
  if (account.onlineCommission) settlement.push([label("💳 عمولة طلبات الفيزا/الأونلاين على المندوب", "Card/online order commission owed by the driver"), account.onlineCommission]);
  if (account.otherCashDue) settlement.push([label("مبالغ كاش أخرى مستحقة للإدارة", "Other cash owed to Makanak"), account.otherCashDue]);

  return <section className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      {primary.map(([title, value]) => <div key={title} className="rounded-xl border bg-primary/5 p-3">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="mt-1 text-xl font-semibold"><PriceAmount value={value} /></p>
      </div>)}
    </div>
    <div className="grid gap-3 lg:grid-cols-2">
      <dl className="space-y-2 rounded-xl border p-3">
        {earnings.map(([title, value, sub]) => <div key={title} className={sub
          ? "flex justify-between gap-3 ps-3 text-xs text-muted-foreground"
          : "flex justify-between gap-3 text-sm"}>
          <dt>{title}</dt><dd className="shrink-0 font-medium"><PriceAmount value={value} /></dd>
        </div>)}

        <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
          <dt>{label("أرباح التوصيل", "Delivery earnings")}</dt>
          <dd><PriceAmount value={Math.round(((account.deliveryEarnings || 0) - (account.tips || 0)) * 100) / 100} /></dd>
        </div>
        <div className="flex justify-between gap-3 rounded-md bg-amber-50 px-2 py-1 text-sm font-semibold dark:bg-amber-950/30">
          <dt>🎁 {label("الإكراميات (للمندوب)", "Tips (the driver's)")}</dt><dd><PriceAmount value={account.tips} /></dd>
        </div>
        <div className="flex justify-between gap-3 border-t pt-2 font-semibold">
          <dt>{label("إجمالي مستحقات المندوب", "Driver's total earnings")}</dt><dd><PriceAmount value={account.deliveryEarnings} /></dd>
        </div>
      </dl>
      {typeof net === "number" && <dl className="space-y-2 rounded-xl border bg-primary/5 p-3">
        {settlement.map(([title, value]) => <div key={title} className="flex justify-between gap-3 text-sm">
          <dt>{title}</dt><dd className="shrink-0 font-medium"><PriceAmount value={value} /></dd>
        </div>)}
        <div className="flex justify-between gap-3 border-t pt-2">
          <dt><p className="font-semibold">{label("الصافي بعد المقاصة", "Net after settlement")}</p>
            <p className="text-sm text-muted-foreground">{net > 0 ? label("مكانك تدفع للمندوب", "Makanak pays the driver") :
              net < 0 ? label("المندوب يورّد لمكانك", "The driver pays Makanak") : label("الحساب متعادل", "The account is balanced")}</p></dt>
          <dd className="shrink-0 text-xl font-bold"><PriceAmount value={Math.abs(net)} /></dd>
        </div>
      </dl>}
    </div>
    <dl className="grid gap-2 rounded-xl border p-3 sm:grid-cols-2">
      {onlineRows.map((row) => <div key={row.en} className={row.sub
        ? "flex justify-between gap-3 ps-3 text-xs text-muted-foreground"
        : "flex justify-between gap-3 text-sm"}>
        <dt>{label(row.ar, row.en)}</dt><dd><PriceAmount value={row.value} /></dd>
      </div>)}
      <div className="flex justify-between gap-3 text-sm"><dt>{label("عمولة المنصة للفترة", "Platform commission for this period")}</dt>
        <dd><PriceAmount value={account.platformCommission} /></dd></div>
    </dl>
    {account.payments.length > 0 && <div className="overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[580px] text-start text-sm">
        <thead className="bg-muted/50"><tr>{[
          label("طريقة الدفع", "Payment method"), label("إجمالي الطلبات", "Total paid"),
          label("رسوم التوصيل المدفوعة", "Delivery fees"), label("الإكراميات", "Tips"), label("مستحق من مكانك", "Due from Makanak"),
        ].map(title => <th key={title} className="p-2 text-start font-medium">{title}</th>)}</tr></thead>
        <tbody>{account.payments.map(payment => <tr key={payment.method} className="border-t">
          <td className="p-2">{(payments[payment.method] ?? payments.ONLINE)[ar ? 0 : 1]} <span className="text-muted-foreground">({payment.orders})</span></td>
          {[payment.orderTotal, payment.deliveryFees, payment.tips, payment.dueFromPlatform].map((value, index) =>
            <td key={index} className="whitespace-nowrap p-2"><PriceAmount value={value} /></td>)}
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}

const page = async ({ params, searchParams }: { params: Params; searchParams: SearchParams }) => {
  const t = await getTranslations();
  const locale = await getLocale();
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;
  const deliveryId = Number(resolvedParams.id);
  const selectedDate = typeof resolvedSearchParams.date === "string" ? resolvedSearchParams.date : undefined;
  const fromDate = typeof resolvedSearchParams.fromDate === "string" ? resolvedSearchParams.fromDate : undefined;
  const toDate = typeof resolvedSearchParams.toDate === "string" ? resolvedSearchParams.toDate : undefined;

  const dashboardParams: Record<string, string> = {};
  if (selectedDate) dashboardParams.date = selectedDate;
  if (fromDate) dashboardParams.fromDate = fromDate;
  if (toDate) dashboardParams.toDate = toDate;
  const status = driverOrderStatus(resolvedSearchParams.status);
  if (status) dashboardParams.status = status;
  if (typeof resolvedSearchParams.search === "string") dashboardParams.search = resolvedSearchParams.search;

  const [response, scheduleResponse] = await Promise.all([
    fetchHelper<DeliveryDashboard>({
      endPoint: ["delivery", deliveryId, "deliveryDashboard"],
      method: "GET",
      params: Object.keys(dashboardParams).length > 0 ? dashboardParams : undefined,
      redirectOnUnauthorized: false
    }),
    fetchHelper({
      endPoint: ["delivery", deliveryId],
      method: "GET",
      redirectOnUnauthorized: false
    })
  ]);

  const dashboard = response?.data;
  if (!dashboard?.profile) {
    return <div className="p-8 text-center text-muted-foreground">{t("No Data Available")}</div>;
  }

  // Extract schedules from DeliveryDetails (handles both object & array structures safely)
  const deliveryDetails = (scheduleResponse as any)?.DeliveryDetails || 
                          (scheduleResponse as any)?.data?.DeliveryDetails || 
                          (scheduleResponse as any)?.data?.data?.DeliveryDetails ||
                          (scheduleResponse as any)?.data ||
                          scheduleResponse;

  const scheduleData = Array.isArray(deliveryDetails)
    ? (deliveryDetails[0]?.Schedule || [])
    : (deliveryDetails?.Schedule || (scheduleResponse as any)?.Schedule || []);

  const statistics = dashboard.statistics ?? {};
  const financialSummary = dashboard.financialSummary ?? {};
  const acceptanceSummary = dashboard.acceptanceSummary ?? {};
  const orders = dashboard.orders ?? [];
  const rejectedOrders = orders.filter(order => ["REJECTED", "CANCELLED", "PAYMENT_FAILD", "PAYMENT_FAILED"].includes(String(order.status)));
  const dateValue = selectedDate || statistics.selectedDate;

  return (
    <>
      <CustomHeader />
      <div className="container mx-auto max-w-6xl space-y-6 py-8">
        <DeliveryProfileHeader data={dashboard.profile as any} />

        <DriverCommissionSection deliveryId={Number(deliveryId)} />

        <Card className="border-border/60 bg-card/80">
          <CardHeader>
            <CardTitle>{t("Working hours")}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <DeliveryScheduleSection data={scheduleData as any} deliveryId={String(deliveryId)} />
          </CardContent>
        </Card>

        <DeliveryDateFilterToolbar
          currentFromDate={fromDate}
          currentToDate={toDate}
          currentDate={selectedDate}
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t("Accepted Orders")}</p>
                  <p className="mt-2 text-3xl font-bold">{statistics.acceptedOrders ?? orders.length}</p>
                </div>
                <PackageCheck className="h-8 w-8 text-emerald-500" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t("Unaccepted Orders")}</p>
                  <p className="mt-2 text-3xl font-bold">{statistics.rejectedOrders ?? rejectedOrders.length}</p>
                </div>
                <PackageX className="h-8 w-8 text-rose-500" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t("Delivered Orders")}</p>
                  <p className="mt-2 text-3xl font-bold">{statistics.deliveredOrders ?? 0}</p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{t("Selected Date")}</p>
                  <p className="mt-2 text-base font-semibold">
                    {fromDate && toDate ? `${fromDate} → ${toDate}` : dateValue ? new Date(dateValue).toLocaleDateString(locale, { timeZone: "Africa/Cairo" }) : t("Today")}
                  </p>
                </div>
                <Clock3 className="h-8 w-8 text-amber-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/60 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-primary" />
              {t("Delivery Finance")}
            </CardTitle>
            <ResetWalletAction deliveryId={deliveryId} />
          </CardHeader>
          {financialSummary.periodAccount && <CardContent><DriverPeriodFinance account={financialSummary.periodAccount} ar={locale === "ar"} /></CardContent>}
          <CardContent className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-2xl border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">{t("Orders Amount")}</p>
              <p className="mt-2 text-xl font-bold"><PriceAmount value={financialSummary.totalOrdersAmount} /></p>
            </div>
            {!financialSummary.periodAccount && <><div className="rounded-2xl border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">{t("Driver Delivery Earnings")}</p>
              <p className="mt-2 text-xl font-bold"><PriceAmount value={financialSummary.deliveryFees} /></p>
            </div>
            <div className="rounded-2xl border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">{t("Admin Commission")}</p>
              <p className="mt-2 text-xl font-bold"><PriceAmount value={financialSummary.adminCommission} /></p>
            </div></>}
            <div className="rounded-2xl border bg-violet-50/40 dark:bg-violet-950/20 border-violet-200 p-4">
              <p className="text-xs text-violet-700 dark:text-violet-300 font-semibold">رصيد المحفظة</p>
              <p className="mt-2 text-xl font-bold text-violet-900 dark:text-violet-100"><PriceAmount value={financialSummary.walletBalance} /></p>
            </div>
            <div className="rounded-2xl border bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 p-4">
              <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">{locale === "ar" ? "الكاش المحصّل بالدورة الحالية" : "Cash collected in the current cycle"}</p>
              <p className="mt-2 text-xl font-bold text-amber-900 dark:text-amber-100"><PriceAmount value={financialSummary.cashInHand ?? (!Object.keys(dashboardParams).length ? financialSummary.collectedCash : undefined)} /></p>
            </div>
            {!financialSummary.periodAccount && <div className="rounded-2xl border bg-muted/20 p-4">
              <p className="text-xs text-muted-foreground">{t("Driver Cash Collected In Period")}</p>
              <p className="mt-2 text-xl font-bold"><PriceAmount value={financialSummary.cashCollectedInPeriod ?? (Object.keys(dashboardParams).length ? financialSummary.collectedCash : undefined)} /></p>
            </div>}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/80">
          <CardHeader>
            <CardTitle>{t("Order Acceptance Summary")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-emerald-800 dark:text-emerald-100">{t("Accepted Orders")}</p>
                  <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">{locale === "ar" ? "الطلبات المسندة للمندوب في الجدول" : "Assigned orders in the table"}</p>
                </div>
                <Badge variant="success">{acceptanceSummary.acceptedOrders ?? orders.length}</Badge>
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900 dark:bg-rose-950/30">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-rose-800 dark:text-rose-100">{t("Unaccepted Orders")}</p>
                  <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{t("Rejected or cancelled orders for this delivery")}</p>
                </div>
                <Badge variant="destructive">{acceptanceSummary.rejectedOrders ?? rejectedOrders.length}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <DriverOrdersTable deliveryId={deliveryId} date={dateValue} fromDate={fromDate} toDate={toDate} />
      </div>
    </>
  );
};

export default page;
