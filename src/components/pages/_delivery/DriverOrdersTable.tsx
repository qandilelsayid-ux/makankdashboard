"use client";

import TableWithQuery from "@/components/common/table/TableWithQuery";
import OrdersColumns from "@/pages/dashboard/orders/OrdersColumns";

const statusOptions = [
  { label: "تم التوصيل (DELIVERED)", value: "DELIVERED" },
  { label: "في الطريق (ON_THE_WAY)", value: "ON_THE_WAY" },
  { label: "جاهز للاستلام (READY_PICKUP)", value: "READY_PICKUP" },
  { label: "جاري التحضير (PREPARING)", value: "PREPARING" },
  { label: "مرفوض (REJECTED)", value: "REJECTED" },
  { label: "ملغى (CANCELLED)", value: "CANCELLED" },
];

export function driverOrderStatus(value: unknown) {
  return statusOptions.find(option => option.value === value)?.value;
}

export default function DriverOrdersTable({ deliveryId, date, fromDate, toDate }: {
  deliveryId: number;
  date?: string;
  fromDate?: string;
  toDate?: string;
}) {
  return <TableWithQuery
    endPoint={["orders"]}
    columns={OrdersColumns() as any}
    cardHeader="طلبات المندوب للفترة المحددة"
    extraParams={{ deliveryId, driverReport: true, date, fromDate, toDate }}
    omitParams={["deliveryId", "driverReport", "date", "fromDate", "toDate"]}
    tableActions={{ onInfo: "/orders", fixedActions: true }}
    filters={[{ name: "status", type: "select", width: 3, label: "حالة الطلب", options: statusOptions }]}
  />;
}
