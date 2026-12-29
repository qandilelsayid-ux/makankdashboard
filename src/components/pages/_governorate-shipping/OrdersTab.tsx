import { AssignShipment } from "./TripsTab";
import { fetchHelper } from "@/api/fetch";
import { getEnv } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  ExternalLink,
  Eye,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  deliveryModeLabel,
  formatCityLabel,
  formatScheduledDispatchAr,
  ShippingOrder,
  ShippingOrderStatus,
  shippingTypeLabel,
  statusMap,
} from "./types";

interface OrdersTabProps {
  effectiveCityId: number | null;
}

const defaultShippingSteps: Record<ShippingOrderStatus, ShippingOrderStatus[]> = {
  PENDING: ["PICKED_UP", "CANCELLED"],
  ASSIGNED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const demoShipment = (order: { orderNumber: string }) => order.orderNumber.startsWith("DEMO-");

const cashStatusLabels = {
  DUE: "بانتظار التحصيل",
  COLLECTED: "تم التحصيل • بانتظار التسوية",
  REMITTED: "تم توريد المبلغ",
  REFUNDED: "تم رد المبلغ",
};

export function OrdersTab({ effectiveCityId }: OrdersTabProps) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [shippingTypeFilter, setShippingTypeFilter] = useState<string>("ALL");
  const [deliveryModeFilter, setDeliveryModeFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [cashFilter, setCashFilter] = useState("ALL");
  const [pageSelection, setPageSelection] = useState({ cityId: effectiveCityId, page: 1 });
  const page = pageSelection.cityId === effectiveCityId ? pageSelection.page : 1;
  const setPage = (next: number) => setPageSelection({ cityId: effectiveCityId, page: next });

  const [assignment, setAssignment] = useState<ShippingOrder | null>(null);
  const [openedOrder, setSelectedOrder] = useState<ShippingOrder | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const {
    data: ordersResponse,
    isLoading: isOrdersLoading,
    refetch: refetchOrders,
  } = useQuery({
    refetchInterval: 15_000,
    queryKey: [
      "governorateShippingOrders",
      page,
      statusFilter,
      shippingTypeFilter,
      deliveryModeFilter,
      cashFilter,
      searchQuery,
      effectiveCityId,
    ],
    queryFn: async () => {
      const params: Record<string, string> = {
        page: String(page),
        limit: "20",
      };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (shippingTypeFilter !== "ALL") params.shippingType = shippingTypeFilter;
      if (deliveryModeFilter !== "ALL") params.deliveryMode = deliveryModeFilter;
      if (cashFilter !== "ALL") params.cashStatus = cashFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (effectiveCityId) params.cityId = String(effectiveCityId);

      return await fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingOrders"],
        method: "GET",
        params,
      });
    },
  });
  const pages = (ordersResponse as { pages?: number } | undefined)?.pages ?? 1;
  const totalOrders = (ordersResponse as { total?: number } | undefined)?.total;

  const ordersList: ShippingOrder[] = useMemo(
    () => (Array.isArray(ordersResponse?.data) ? ordersResponse.data : []),
    [ordersResponse],
  );

  const selectedOrder = ordersList.find((order) => order.id === openedOrder?.id) ?? openedOrder;
  const counts = (ordersResponse as { statusCounts?: Record<string, number> } | undefined)?.statusCounts;
  const summary = [
    ["ALL", "كل الشحنات"], ["PENDING", "بانتظار الانطلاق"], ["ASSIGNED", "تم الإسناد"],
    ["PICKED_UP", "تم الاستلام"], ["IN_TRANSIT", "في الطريق"], ["DELIVERED", "تم التسليم"], ["CANCELLED", "ملغاة"],
  ];
  const assignButton = (order: ShippingOrder) =>
    order.status === "PENDING" && !order.tripId && !order.deliveryBoyId && !order.DeliveryBoy && !demoShipment(order)
      ? <Button size="sm" className="text-xs" onClick={() => {
          setIsDetailsOpen(false);
          setAssignment(order);
        }}>إسناد لمندوب</Button>
      : null;

  const allowedStatuses = selectedOrder
    ? selectedOrder.allowedStatuses ?? defaultShippingSteps[selectedOrder.status]
    : [];

  const refreshOrders = () => {
    setIsDetailsOpen(false);
    setSelectedOrder(null);
    queryClient.invalidateQueries({ queryKey: ["governorateShippingOrders"] });
    queryClient.invalidateQueries({ queryKey: ["governorateShippingPendingCount"] });
  };

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      order,
      status,
      cancellationReason,
      cashReceived,
    }: {
      order: ShippingOrder;
      status: ShippingOrderStatus;
      cancellationReason?: string;
      cashReceived?: boolean;
    }) =>
      fetchHelper({
        endPoint: [
          "governorateShipping",
          "govShippingAdmin",
          "govShippingOrders",
          order.id,
          "govShippingStatus",
        ],
        method: "PATCH",
        body: {
          status,
          cancellationReason,
          cashReceived,
          expectedUpdatedAt: order.allowedStatuses ? order.updatedAt : undefined,
        },
      }),
    onSuccess: (res: any) => {
      if (res?.success === false) {
        toast.error(res?.message || "فشل تحديث الحالة");
        if (res.code === 409) refreshOrders();
        return;
      }
      toast.success("تم تحديث حالة الشحنة بنجاح");
      refreshOrders();
    },
    onError: (err: any) => toast.error(err?.message || "فشل تحديث الحالة"),
  });

  const settleCash = useMutation({
    mutationFn: ({ order, reference }: { order: ShippingOrder; reference: string }) =>
      fetchHelper({
        endPoint: ["governorateShipping", "govShippingAdmin", "govShippingOrders", order.id, "govShippingSettleCash"],
        method: "PATCH",
        body: { reference, expectedUpdatedAt: order.updatedAt },
      }),
    onSuccess: (res) => {
      if (res.success === false) {
        toast.error(res.message || "تعذر تسجيل التسوية");
        if (res.code === 409) refreshOrders();
        return;
      }
      toast.success("تم تسجيل التسوية");
      refreshOrders();
    },
  });

  function confirmStep(order: ShippingOrder, status: ShippingOrderStatus) {
    const needsCash = order.cashCollectionStep === status;
    if (needsCash && !window.confirm(`هل تم تحصيل ${order.deliveryPrice} ج.م نقدًا؟`)) return;
    updateStatusMutation.mutate({ order, status, cashReceived: needsCash || undefined });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">طلبات الشحن الواردة</h2>
        <span className="text-xs text-muted-foreground">تحديث تلقائي كل ١٥ ثانية</span>
      </div>
      {counts && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {summary.map(([key, label]) => (
          <button type="button" key={key} aria-pressed={statusFilter === key}
            onClick={() => { setStatusFilter(key); setPage(1); }}
            className={`rounded-xl border p-3 text-start transition-colors hover:border-primary ${statusFilter === key ? "border-primary bg-primary/10" : "bg-card"}`}>
            <span className="text-xs text-muted-foreground">{label}</span>
            <strong className="mt-1 block text-xl tabular-nums">
              {key === "ALL" ? Object.values(counts).reduce((sum, n) => sum + n, 0) : counts[key] ?? 0}
            </strong>
          </button>
        ))}
      </div>}
      {ordersResponse?.success === false && <p role="alert" className="text-destructive">{ordersResponse.message || "تعذر تحميل الشحنات"}</p>}
      {/* Filters Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="flex flex-1 flex-wrap w-full gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 absolute right-3 top-3 text-gray-400" />
              <Input
                placeholder="ابحث برقم الشحنة، اسم الراسل/المستلم، المركز أو القرية..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                className="pr-9"
              />
            </div>

            <Select value={shippingTypeFilter} onValueChange={(value) => { setShippingTypeFilter(value); setPage(1); }}>
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="نوع الشحن" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">الكل (مدن + قرى)</SelectItem>
                <SelectItem value="GOVERNORATE">شحن مدن</SelectItem>
                <SelectItem value="VILLAGE">شحن قرى</SelectItem>
              </SelectContent>
            </Select>

            <Select value={deliveryModeFilter} onValueChange={(value) => { setDeliveryModeFilter(value); setPage(1); }}>
              <SelectTrigger className="w-[165px]">
                <SelectValue placeholder="نظام التوصيل" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">فوري + بالحجز</SelectItem>
                <SelectItem value="INSTANT">شحن فوري</SelectItem>
                <SelectItem value="SCHEDULED">شحن بالحجز</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}>
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="تصفية بالحالة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">جميع الحالات</SelectItem>
                <SelectItem value="PENDING">قيد الانتظار</SelectItem>
                <SelectItem value="ASSIGNED">تم تعيين مندوب</SelectItem>
                <SelectItem value="PICKED_UP">تم الاستلام</SelectItem>
                <SelectItem value="IN_TRANSIT">جاري التوصيل</SelectItem>
                <SelectItem value="DELIVERED">تم التسليم</SelectItem>
                <SelectItem value="CANCELLED">ملغي</SelectItem>
              </SelectContent>
            </Select>
            <Select value={cashFilter} onValueChange={(value) => { setCashFilter(value); setPage(1); }}>
              <SelectTrigger className="w-[185px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">كل حالات التحصيل</SelectItem>
                {Object.entries(cashStatusLabels).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchOrders()}
            disabled={isOrdersLoading}
            className="gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isOrdersLoading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span>قائمة طلبات الشحن (مدن وقرى)</span>
            <span className="text-xs text-muted-foreground font-normal">
              إجمالي: {totalOrders ?? ordersList.length} شحنة
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isOrdersLoading ? (
            <div className="py-12 text-center text-gray-500">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-primary" />
              جاري تحميل الشحنات...
            </div>
          ) : ordersList.length === 0 ? (
            <div className="py-12 text-center text-gray-500">
              <Package className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-700" />
              <p className="font-semibold">لا توجد طلبات شحن مطابقة حالياً</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>رقم الشحنة والنوع</TableHead>
                    <TableHead>من (الاستلام)</TableHead>
                    <TableHead>إلى (التسليم)</TableHead>
                    <TableHead>الحمولة والوزن</TableHead>
                    <TableHead>التكلفة والدفع</TableHead>
                    <TableHead>متابعة التنفيذ</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead className="text-left">الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ordersList.map((order) => {
                    const statusConfig = statusMap[order.status] || {
                      label: order.status,
                      color: "bg-gray-100 text-gray-800",
                      icon: Clock,
                    };
                    const StatusIcon = statusConfig.icon;
                    const isVillage = order.shippingType === "VILLAGE";

                    return (
                      <TableRow key={order.id}>
                        <TableCell>
                          <button type="button" className="font-mono font-bold text-xs text-primary hover:underline"
                            onClick={() => { setSelectedOrder(order); setIsDetailsOpen(true); }}>{order.orderNumber}</button>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <Badge
                              variant="outline"
                              className={
                                isVillage
                                  ? "text-[10px] bg-orange-50 text-orange-700 border-orange-200"
                                  : "text-[10px] bg-sky-50 text-sky-700 border-sky-200"
                              }
                            >
                              {shippingTypeLabel(order.shippingType)}
                            </Badge>
                            <Badge
                              variant="outline"
                              className={
                                order.deliveryMode === "SCHEDULED"
                                  ? "text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 gap-1"
                                  : "text-[10px] bg-amber-50 text-amber-700 border-amber-200 gap-1"
                              }
                            >
                              {order.deliveryMode === "SCHEDULED" ? (
                                <>
                                  <Calendar className="w-2.5 h-2.5" />
                                  <span>
                                    بالحجز
                                    {order.scheduledDispatchDate
                                      ? ` • ${formatScheduledDispatchAr(order.scheduledDispatchDate, order.scheduledDayKey)}`
                                      : ""}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Zap className="w-2.5 h-2.5" />
                                  <span>فوري</span>
                                </>
                              )}
                            </Badge>
                            {order.City && (
                              <Badge variant="outline" className="text-[10px]">
                                {formatCityLabel(order.City)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-sm">{order.senderName}</div>
                          <div className="text-xs text-muted-foreground">{order.senderPhone}</div>
                          <div className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>
                              {order.pickupGovernorate}
                              {order.pickupCenter ? ` - ${order.pickupCenter}` : ""}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="font-semibold text-sm">{order.receiverName}</div>
                          <div className="text-xs text-muted-foreground">{order.receiverPhone}</div>
                          <div className="text-xs text-emerald-600 font-medium flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>
                              {order.deliveryGovernorate}
                              {order.deliveryCenter ? ` - ${order.deliveryCenter}` : ""}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="max-w-[210px]">
                          <p className="truncate font-medium text-xs">{order.packageDescription}</p>
                          {order.driverRejectReason && !order.tripId && (
                            <span className="block text-[10px] font-semibold text-red-600">رفضها مندوب · {order.driverRejectReason}</span>
                          )}
                          {(order.shippingOptionName || order.packageSize) && (
                            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              الحمولة: {order.shippingOptionName || order.packageSize}
                            </div>
                          )}
                          {order.packageWeightKg && (
                            <span className="text-[11px] text-gray-500">
                              الوزن: {order.packageWeightKg} كجم
                            </span>
                          )}
                        </TableCell>

                        <TableCell>
                          <div className="font-bold text-sm text-primary">
                            {order.deliveryPrice} ج.م
                          </div>
                          {(Number(order.optionExtraPrice) > 0 || Number(order.serviceFee) > 0) && (
                            <div className="text-[10px] text-muted-foreground">
                              مسار {order.routePrice ?? order.deliveryPrice}
                              {Number(order.optionExtraPrice) > 0 && ` + وزن وحمولة ${order.optionExtraPrice}`}
                              {Number(order.serviceFee) > 0 && ` + خدمة ${order.serviceFee}`}
                            </div>
                          )}
                          <span className="text-[11px] text-muted-foreground block">
                            {demoShipment(order)
                              ? <Badge variant="outline" className="border-amber-500 text-amber-600">تجريبي · بدون تحصيل</Badge>
                              : order.paymentType === "CASH_ON_PICKUP"
                              ? "كاش عند الاستلام"
                              : "كاش عند التسليم"}
                          </span>
                          {order.cashStatus && <Badge variant="outline">{cashStatusLabels[order.cashStatus]}</Badge>}
                        </TableCell>

                        <TableCell>
                          {order.DeliveryBoy ? (
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                                {order.DeliveryBoy.name.slice(0, 1)}
                              </div>
                              <div>
                                <div className="font-medium text-xs">{order.DeliveryBoy.name}</div>
                                <div className="text-[10px] text-muted-foreground">
                                  {order.DeliveryBoy.phone}
                                </div>
                              </div>
                            </div>
                          ) : order.Trip ? (
                            <div className="text-xs">
                              <strong>{order.Trip.Driver.name}</strong>
                              <div>{order.Trip.driverAcceptedAt ? "قبل الرحلة" : "بانتظار قبول المندوب"}</div>
                            </div>
                          ) : assignButton(order) ?? <span className="text-xs text-muted-foreground">{demoShipment(order) ? "تجريبية بدون مندوب" : "فريق الشحن"}</span>}
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-[11px] gap-1 px-2 py-0.5 font-bold ${statusConfig.color}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            <span>{statusConfig.label}</span>
                          </Badge>
                        </TableCell>

                        <TableCell className="text-left">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsDetailsOpen(true);
                            }}
                          >
                            <Eye className="w-4 h-4 text-gray-600" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {(pages > 1 || page > 1) && (
            <div className="flex justify-end items-center gap-2 pt-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</Button>
              <span>{page} / {Math.max(pages, 1)}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>التالي</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!assignment} onOpenChange={(open) => { if (!open) setAssignment(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>إسناد الشحنة {assignment?.orderNumber}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">هتظهر رحلة جديدة للمندوب في رحلات الشحن عشان يقبلها. لتجميع عدة شحنات استخدم جدولة الرحلات.</p>
          {assignment && <AssignShipment key={assignment.id} id={assignment.id} orderNumber={assignment.orderNumber} onSaved={() => {
            setAssignment(null);
            toast.success("تم إسناد الرحلة وبانتظار قبول المندوب");
          }} />}
        </DialogContent>
      </Dialog>

      {/* ORDER DETAILS MODAL */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 text-lg">
                  <span className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-primary" />
                    <span>تفاصيل الشحنة #{selectedOrder.orderNumber}</span>
                    <Badge variant="outline" className="text-xs">
                      {shippingTypeLabel(selectedOrder.shippingType)}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={
                        selectedOrder.deliveryMode === "SCHEDULED"
                          ? "text-xs bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "text-xs bg-amber-50 text-amber-700 border-amber-200"
                      }
                    >
                      {deliveryModeLabel(selectedOrder.deliveryMode)}
                      {selectedOrder.deliveryMode === "SCHEDULED" &&
                      selectedOrder.scheduledDispatchDate
                        ? ` (${formatScheduledDispatchAr(selectedOrder.scheduledDispatchDate, selectedOrder.scheduledDayKey)})`
                        : ""}
                    </Badge>
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-xs ${statusMap[selectedOrder.status]?.color || ""}`}
                  >
                    {statusMap[selectedOrder.status]?.label || selectedOrder.status}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  تاريخ الإنشاء: {new Date(selectedOrder.createdAt).toLocaleString("ar-EG")}
                  {selectedOrder.City ? ` • المدينة: ${formatCityLabel(selectedOrder.City)}` : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg border bg-gray-50/50 dark:bg-gray-900/50 space-y-1.5">
                    <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                      <MapPin className="w-4 h-4" />
                      <span>
                        بيانات الراسل (
                        {selectedOrder.shippingType === "VILLAGE" ? "قرية الاستلام" : "نقطة الاستلام"}
                        )
                      </span>
                    </div>
                    <div className="text-sm font-semibold">{selectedOrder.senderName}</div>
                    <div className="text-xs text-muted-foreground">{selectedOrder.senderPhone}</div>
                    <div className="text-xs font-medium">
                      {selectedOrder.shippingType === "VILLAGE" ? "القرية:" : "المدينة:"}{" "}
                      {selectedOrder.pickupGovernorate}
                      {selectedOrder.pickupCenter ? ` — مركز: ${selectedOrder.pickupCenter}` : ""}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      العنوان: {selectedOrder.pickupAddress}
                    </div>
                    {selectedOrder.pickupLat && selectedOrder.pickupLng && (
                      <a
                        href={`https://maps.google.com/?q=${selectedOrder.pickupLat},${selectedOrder.pickupLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>عرض على الخريطة</span>
                      </a>
                    )}
                  </div>

                  <div className="p-3 rounded-lg border bg-gray-50/50 dark:bg-gray-900/50 space-y-1.5">
                    <div className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4" />
                      <span>
                        بيانات المستلم (
                        {selectedOrder.shippingType === "VILLAGE" ? "قرية التسليم" : "نقطة التسليم"}
                        )
                      </span>
                    </div>
                    <div className="text-sm font-semibold">{selectedOrder.receiverName}</div>
                    <div className="text-xs text-muted-foreground">
                      {selectedOrder.receiverPhone}
                    </div>
                    <div className="text-xs font-medium">
                      {selectedOrder.shippingType === "VILLAGE" ? "القرية:" : "المدينة:"}{" "}
                      {selectedOrder.deliveryGovernorate}
                      {selectedOrder.deliveryCenter
                        ? ` — مركز: ${selectedOrder.deliveryCenter}`
                        : ""}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      العنوان: {selectedOrder.deliveryAddress}
                    </div>
                    {selectedOrder.deliveryLat && selectedOrder.deliveryLng && (
                      <a
                        href={`https://maps.google.com/?q=${selectedOrder.deliveryLat},${selectedOrder.deliveryLng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline mt-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>عرض على الخريطة</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-lg border space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-primary" />
                    <span>تفاصيل الشحنة والحمولة والوزن</span>
                  </div>
                  <p className="text-sm font-medium">{selectedOrder.packageDescription}</p>
                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    {(selectedOrder.shippingOptionName || selectedOrder.packageSize) && (
                      <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 font-semibold">
                        أوبشن الشحن: {selectedOrder.shippingOptionName || selectedOrder.packageSize}
                      </span>
                    )}
                    {selectedOrder.cargoType && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        الحمولة: {selectedOrder.cargoType}
                      </span>
                    )}
                    {selectedOrder.packageCategory && (
                      <span>التصنيف: {selectedOrder.packageCategory}</span>
                    )}
                    {selectedOrder.packageWeightKg && (
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        الوزن: {selectedOrder.packageWeightKg} كجم
                      </span>
                    )}
                    {(selectedOrder as any).shipmentTypeName && (
                      <span>نوع الشحنة: {(selectedOrder as any).shipmentTypeName}</span>
                    )}
                    {(selectedOrder as any).lengthCm && (
                      <span>
                        الأبعاد: {(selectedOrder as any).lengthCm} × {(selectedOrder as any).widthCm} × {(selectedOrder as any).heightCm} سم
                      </span>
                    )}
                  </div>
                  {selectedOrder.images?.length ? <div className="space-y-1 border-t pt-2">
                    <div className="text-xs font-medium">صور الشحنة</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedOrder.images.filter(Boolean).map((image) => {
                        const url = /^https?:\/\//.test(image) ? image
                          : `${getEnv("VITE_API_IMG_URL")}${encodeURIComponent(image.replace(/^\/+/, ""))}`;
                        return <a key={image} href={url} target="_blank" rel="noreferrer">
                          <img src={url} alt="صورة الشحنة" className="h-20 w-20 rounded-md border object-cover" />
                        </a>;
                      })}
                    </div>
                  </div> : null}
                  {selectedOrder.driverRejectReason && !selectedOrder.tripId ? (
                    <div className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
                      المندوب {selectedOrder.DriverRejectedBy?.name ?? `#${selectedOrder.driverRejectedById ?? ""}`} رفض الشحنة
                      {selectedOrder.driverRejectedAt ? ` (${new Date(selectedOrder.driverRejectedAt).toLocaleString("ar-EG")})` : ""}
                      {" "}· السبب: {selectedOrder.driverRejectReason} · وزّعها على رحلة تانية من جدولة الرحلات.
                    </div>
                  ) : null}
                  {selectedOrder.formAnswers?.length ? <dl className="space-y-2 border-t pt-2 text-sm">
                    {selectedOrder.formAnswers.map(({ id, label, value }) => (
                      <div key={id} className="grid gap-1 sm:grid-cols-2">
                        <dt className="font-medium">{label}</dt>
                        <dd className="break-words text-muted-foreground">{typeof value === "boolean" ? (value ? "نعم" : "لا") : value}</dd>
                      </div>
                    ))}
                  </dl> : null}
                  {selectedOrder.notes && (
                    <div className="text-xs bg-amber-50 dark:bg-amber-950/30 p-2 rounded text-amber-800 dark:text-amber-300">
                      ملاحظات لفريق الشحن: {selectedOrder.notes}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg border">
                    <div className="text-xs text-muted-foreground">السعر وطريقة التحصيل</div>
                    <div className="text-lg font-bold text-primary mt-1">
                      {selectedOrder.deliveryPrice} ج.م
                    </div>
                    {/* 16 Dec: every part of the customer's total on its own line. */}
                    <dl className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {Number(selectedOrder.routeDiscount) > 0 && <>
                        <div className="flex justify-between"><dt>السعر الأساسي</dt><dd>{selectedOrder.originalRoutePrice} ج.م</dd></div>
                        <div className="flex justify-between text-emerald-600"><dt>الخصم</dt><dd>− {selectedOrder.routeDiscount} ج.م</dd></div>
                      </>}
                      <div className="flex justify-between"><dt>{Number(selectedOrder.routeDiscount) > 0 ? "السعر بعد الخصم" : "سعر الشحن"}</dt><dd>{selectedOrder.routePrice} ج.م</dd></div>
                      {Number(selectedOrder.serviceFee) > 0 && (
                        <div className="flex justify-between"><dt>رسوم خدمة الشحن</dt><dd>{selectedOrder.serviceFee} ج.م</dd></div>
                      )}
                      {Number(selectedOrder.optionExtraPrice) > 0 && (
                        <div className="flex justify-between"><dt>رسوم الوزن / الحمولة</dt><dd>{selectedOrder.optionExtraPrice} ج.م</dd></div>
                      )}
                    </dl>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {demoShipment(selectedOrder)
                        ? "شحنة تجريبية · غيّر حالتها من هنا بدون إرسال مندوب أو تحصيل"
                        : selectedOrder.paymentType === "CASH_ON_PICKUP"
                        ? "كاش عند الاستلام (من الراسل)"
                        : "كاش عند التسليم (من المستلم)"}
                    </div>
                    {selectedOrder.cashStatus && (
                      <div className="mt-2 space-y-1 text-xs">
                        <div>{cashStatusLabels[selectedOrder.cashStatus]}</div>
                        {selectedOrder.cashCollectedPiastres != null && (
                          <div>المبلغ المحصل {(selectedOrder.cashCollectedPiastres / 100).toFixed(2)} ج.م</div>
                        )}
                        {selectedOrder.cashCollectedAt && (
                          <div>التحصيل {new Date(selectedOrder.cashCollectedAt).toLocaleString("ar-EG")} · حساب #{selectedOrder.cashCollectedById}</div>
                        )}
                        {selectedOrder.cashSettlementReference && (
                          <div>مرجع التسوية {selectedOrder.cashSettlementReference}</div>
                        )}
                        {selectedOrder.cashSettledAt && (
                          <div>التسوية {new Date(selectedOrder.cashSettledAt).toLocaleString("ar-EG")} · حساب #{selectedOrder.cashSettledById}</div>
                        )}
                        {selectedOrder.tripId != null && <div>تسوية الشحنة ضمن الرحلة #{selectedOrder.tripId} من تبويب جدولة الرحلات.</div>}
                        {selectedOrder.tripId == null && selectedOrder.cashStatus === "COLLECTED" && ["DELIVERED", "CANCELLED"].includes(selectedOrder.status) && (
                          <Button variant="outline" size="sm" disabled={settleCash.isPending} onClick={() => {
                            const refund = selectedOrder.status === "CANCELLED";
                            const reference = window.prompt(refund ? "بعد رد المبلغ، اكتب مرجع عملية الرد" : "بعد استلام الكاش، اكتب مرجع التوريد")?.trim();
                            if (reference) settleCash.mutate({ order: selectedOrder, reference });
                          }}>{selectedOrder.status === "CANCELLED" ? "تسجيل رد المبلغ" : "تسجيل التوريد"}</Button>
                        )}
                      </div>
                    )}
                    {selectedOrder.cashTrackingRequired === false && selectedOrder.deliveryPrice > 0 && (
                      <div className="mt-2 text-xs text-muted-foreground">شحنة سابقة لسجل التحصيل</div>
                    )}
                  </div>

                  <div className="p-3 rounded-lg border flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground">متابعة التنفيذ</div>
                      <div className="font-bold text-sm mt-1">
                        {selectedOrder.DeliveryBoy
                          ? selectedOrder.DeliveryBoy.name
                          : selectedOrder.Trip?.Driver.name ?? (demoShipment(selectedOrder) ? "تجريبية بدون مندوب" : "فريق الشحن")}
                        {selectedOrder.Trip?.status === "PLANNED" && (
                          <p className="my-1 text-xs">{selectedOrder.Trip.driverAcceptedAt ? "قبل الرحلة" : "بانتظار قبول المندوب"}</p>
                        )}
                        {assignButton(selectedOrder)}
                      </div>
                      {selectedOrder.DeliveryBoy && (
                        <div className="text-xs text-muted-foreground">
                          {selectedOrder.DeliveryBoy.phone}
                        </div>
                      )}
                    </div>

                  </div>
                </div>

                {allowedStatuses.length > 0 && <div className="pt-2 border-t">
                  <div className="text-xs font-bold mb-2">تحديث حالة الشحنة:</div>
                  <div className="flex flex-wrap gap-2">
                    {allowedStatuses.includes("PICKED_UP") && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        disabled={updateStatusMutation.isPending}
                        onClick={() => confirmStep(selectedOrder, "PICKED_UP")}
                      >
                        تأكيد الاستلام
                      </Button>
                    )}
                    {allowedStatuses.includes("IN_TRANSIT") && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        disabled={updateStatusMutation.isPending}
                        onClick={() =>
                          updateStatusMutation.mutate({
                            order: selectedOrder,
                            status: "IN_TRANSIT",
                          })
                        }
                      >
                        جاري التوصيل
                      </Button>
                    )}
                    {allowedStatuses.includes("DELIVERED") && (
                      <Button
                        size="sm"
                        className="text-xs bg-emerald-600 hover:bg-emerald-700"
                        disabled={updateStatusMutation.isPending}
                        onClick={() => confirmStep(selectedOrder, "DELIVERED")}
                      >
                        تأكيد التسليم
                      </Button>
                    )}
                    {allowedStatuses.includes("CANCELLED") && (
                      <Button
                        size="sm"
                        variant="destructive"
                        className="text-xs"
                        disabled={updateStatusMutation.isPending}
                        onClick={() => {
                          const reason = prompt("يرجى كتابة سبب الإلغاء:");
                          if (reason !== null) {
                            updateStatusMutation.mutate({
                              order: selectedOrder,
                              status: "CANCELLED",
                              cancellationReason: reason,
                            });
                          }
                        }}
                      >
                        إلغاء الشحنة
                      </Button>
                    )}
                  </div>
                </div>}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}
