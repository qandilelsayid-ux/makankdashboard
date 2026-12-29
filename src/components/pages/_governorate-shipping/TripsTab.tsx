import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, CalendarDays, MapPin, Plus, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { apiClient } from "@/lib/axios";

const tripsPath = "/api/governorate-shipping/admin/trips";
const inputClass = "h-9 w-full rounded-md border bg-background px-2 text-sm";
const dateTimeFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const showTime = (date: string) => new Date(date).toLocaleString("ar-EG", {
  timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short",
});
const place = (stop: Destination) => [stop.center, stop.governorate].filter(Boolean).join("، ");
const stopKey = (stop: Destination) => JSON.stringify([stop.shippingType, stop.governorate, stop.center || ""]);
const money = (amount: number) => (amount / 100).toLocaleString("ar-EG", { style: "currency", currency: "EGP" });
const errorText = (error: any) => {
  const message = error?.response?.data?.message;
  return Array.isArray(message) ? message.join(" · ") : message || error?.message || "حصل خطأ. حاول تاني.";
};

function cairoInput(date = new Date()) {
  const parts = Object.fromEntries(dateTimeFormat.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function toInstant(value: string) {
  const wallTime = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wallTime)) throw new Error("حدد موعد انطلاق وعودة صالحين");
  const possibleOffsets = new Set([-86_400_000, 0, 86_400_000].map((delta) => {
    const sample = wallTime + delta;
    return Date.parse(`${cairoInput(new Date(sample))}:00Z`) - sample;
  }));
  const matching = [...possibleOffsets].map((offset) => new Date(wallTime - offset)).filter((date) => cairoInput(date) === value);
  if (matching.length !== 1) throw new Error("الساعة دي فيها تغيير توقيت القاهرة. اختار موعد تاني.");
  return matching[0].toISOString();
}

type Destination = { shippingType: "GOVERNORATE" | "VILLAGE"; governorate: string; center?: string | null; shipmentCount?: number };
type Shipment = { id: number; orderNumber: string; shippingType: Destination["shippingType"]; deliveryGovernorate: string; deliveryCenter?: string;
  dispatchDay?: string; status?: string; outcome?: string; receiverName?: string; receiverPhone?: string; cancellationReason?: string; deliveryAddress?: string;
  driverRejectReason?: string | null; driverRejectedById?: number | null };
type Driver = { id: number; name: string };
type TripStatus = "PLANNED" | "ACTIVE" | "RETURNED" | "SETTLED" | "CANCELLED";
type Trip = { id: number; Driver: Driver; status: TripStatus; departureAt: string; expectedReturnAt: string;
  returnedAt?: string; updatedAt: string; notes?: string; exceptionReason?: string; plannedShipmentCount: number;
  destinations: Destination[]; late: boolean; shipmentCount: number; delivered: number; unsuccessful: number;
  commissionPiastres: number; earningsPiastres: number; expensePiastres: number; collectedPiastres: number; unsettledPiastres: number;
  refundPendingPiastres: number; remittancePendingPiastres: number; settlementReference?: string; driverAcceptedAt?: string | null };
type Event = { id: number; actorId: number; action: string; shipmentId?: number; createdAt: string; latitude?: number;
  longitude?: number; details?: { note?: string; reference?: string; exceptionReason?: string; reason?: string } };
type TripDetail = Trip & { shipments: Shipment[]; events: Event[]; location?: { lat: number; lng: number; lastLocationUpdate?: string } };
type Operation = "CANCEL" | "UPDATE_ACTIVE" | "SETTLE";

const labels: Record<TripStatus, string> = { PLANNED: "مجدولة", ACTIVE: "جارية", RETURNED: "عادت · بانتظار التسوية", SETTLED: "مكتملة", CANCELLED: "ملغاة" };
const shipmentLabels: Record<string, string> = { PENDING: "بانتظار الانطلاق", ASSIGNED: "مُسندة", PICKED_UP: "تم الاستلام", IN_TRANSIT: "في الطريق", DELIVERED: "تم التسليم", CANCELLED: "ملغاة", FAILED: "تعذر التسليم", RETURNED: "مرتجع" };
const events: Record<string, string> = { CREATED: "جدولة الرحلة", EDITED: "تعديل الجدول والتوزيع", STARTED: "الانطلاق", RETURNED: "العودة للمحلة",
  CANCEL: "إلغاء الرحلة", UPDATE_ACTIVE: "تعديل رحلة جارية", SETTLE: "تسوية العهدة", SHIPMENT_PICKED_UP: "استلام شحنة", SHIPMENT_IN_TRANSIT: "شحنة في الطريق",
  SHIPMENT_DELIVERED: "تسليم شحنة", SHIPMENT_FAILED: "تعذر تسليم شحنة", SHIPMENT_RETURNED: "إرجاع شحنة",
  SHIPMENT_CANCELLED: "إلغاء الشحنة من العميل",
  SHIPMENT_TRANSFERRED_OUT: "نقل شحنة لرحلة أخرى", SHIPMENT_TRANSFERRED_IN: "إضافة شحنة من رحلة أخرى",
  DRIVER_ACCEPTED: "المندوب قبل الرحلة", SHIPMENT_REJECTED_BY_DRIVER: "المندوب رفض شحنة ورجّعها للإدارة" };
const acceptance = (trip: Trip) => trip.status !== "PLANNED" ? null : trip.driverAcceptedAt
  ? <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-800">المندوب قبل الرحلة</span>
  : <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">بانتظار قبول المندوب</span>;

const shipmentStop = (shipment: Shipment): Destination => ({ shippingType: shipment.shippingType,
  governorate: shipment.deliveryGovernorate, center: shipment.deliveryCenter });

export function AssignShipment({ orderNumber, id, onSaved }: { orderNumber: string; id: number; onSaved: () => void }) {
  const options = useQuery({
    queryKey: ["shipping-trip-options", "assign", id, orderNumber],
    queryFn: async () => (await apiClient.get<{ data: { drivers: Driver[]; shipments: Shipment[] } }>(
      `${tripsPath}/options`, { params: { search: orderNumber } },
    )).data.data,
    gcTime: 0,
  });
  if (options.isPending) return <p>جاري تحميل مناديب الشحن…</p>;
  if (options.isError) return <p role="alert">{errorText(options.error)}</p>;
  const shipment = options.data.shipments.find((item) => item.id === id);
  if (!shipment) return <p role="alert">الشحنة غير متاحة للإسناد. تأكد من نقطة الاستلام في المحلة ومن عدم إسنادها بالفعل.</p>;
  if (!options.data.drivers.length) return <p role="alert">لا يوجد مناديب نشطون في مدينة الانطلاق.</p>;
  const today = cairoInput().slice(0, 10);
  return <TripEditor day={shipment.dispatchDay && shipment.dispatchDay > today ? shipment.dispatchDay : today}
    quick={shipment} drivers={options.data.drivers} onClose={onSaved} />;
}

function TripEditor({ trip, day, onClose, quick, drivers }: {
  trip?: TripDetail; day: string; onClose: () => void; quick?: Shipment; drivers?: Driver[];
}) {
  const [start] = useState(() => quick && day === cairoInput().slice(0, 10)
    ? cairoInput(new Date(Date.now() + 5 * 60_000)) : `${day}T10:00`);
  const [driverId, setDriverId] = useState(String(trip?.Driver.id ?? ""));
  const [departure, setDeparture] = useState(trip ? cairoInput(new Date(trip.departureAt)) : start);
  const [returnTime, setReturnTime] = useState(trip ? cairoInput(new Date(trip.expectedReturnAt)) : quick ? "" : `${day}T13:00`);
  const [capacity, setCapacity] = useState(String(trip?.plannedShipmentCount ?? (quick ? 1 : "")));
  const [commission, setCommission] = useState(quick ? "" : String((trip?.commissionPiastres ?? 0) / 100));
  const [notes, setNotes] = useState(trip?.notes ?? "");
  const [exceptionReason, setExceptionReason] = useState(trip?.exceptionReason ?? "");
  const [stops, setStops] = useState<Destination[]>(trip?.destinations ?? (quick ? [shipmentStop(quick)] : []));
  const [selected, setSelected] = useState((trip?.shipments ?? (quick ? [quick] : [])).filter((shipment) => shipment.status !== "CANCELLED"));
  const [search, setSearch] = useState("");
  const [stopFilter, setStopFilter] = useState("");
  const cache = useQueryClient();
  const options = useQuery({ enabled: !quick, queryKey: ["shipping-trip-options", search], queryFn: async () =>
    (await apiClient.get<{ data: { drivers: Driver[]; shipments: Shipment[]; destinations: Destination[] } }>(`${tripsPath}/options`, { params: { search } })).data.data });
  const save = useMutation({ mutationFn: async () => {
    const departureAt = toInstant(departure);
    const expectedReturnAt = toInstant(returnTime);
    if (quick && Date.parse(departureAt) < Date.now() - 60_000) {
      throw new Error("موعد الانطلاق فات. اختار موعد جديد عشان الرحلة تظهر للمندوب في يومها.");
    }
    if (Date.parse(expectedReturnAt) <= Date.parse(departureAt)) {
      throw new Error("موعد العودة لازم يكون بعد الانطلاق");
    }
    const body = { driverId: Number(driverId), departureAt, expectedReturnAt, plannedShipmentCount: Number(capacity),
      commissionPiastres: Math.round(Number(commission) * 100), notes, exceptionReason,
      destinations: stops.map(({ shippingType, governorate, center }) => ({ shippingType, governorate, center })),
      shipmentIds: selected.map(({ id }) => id), expectedUpdatedAt: trip?.updatedAt };
    return trip ? apiClient.patch(`${tripsPath}/${trip.id}`, body) : apiClient.post(tripsPath, body);
  }, onSuccess: () => {
    void cache.invalidateQueries({ queryKey: ["governorateShippingOrders"] });
    void cache.invalidateQueries({ queryKey: ["shipping-trips"] });
    void cache.invalidateQueries({ queryKey: ["shipping-trip-options"] });
    onClose();
  } });

  function moveStop(index: number, delta: number) {
    const next = [...stops];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    setStops(next);
  }

  const available = [...new Map([...(options.data?.shipments ?? []), ...selected].map((item) => [item.id, item])).values()];
  const destinationOptions = [...new Map([...(options.data?.destinations ?? []), ...available.map(shipmentStop), ...stops].map((stop) => [stopKey(stop), stop])).values()];
  const toggleShipment = (shipment: Shipment) => {
    if (selected.some(({ id }) => id === shipment.id)) {
      setSelected(selected.filter(({ id }) => id !== shipment.id));
      return;
    }
    const destination = shipmentStop(shipment);
    if (!stops.some((stop) => stopKey(stop) === stopKey(destination))) setStops([...stops, destination]);
    setSelected([...selected, shipment]);
  };

  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-1 text-sm">المندوب<select className={inputClass} value={driverId} onChange={(e) => setDriverId(e.target.value)} required>
        <option value="">اختار مندوب من المحلة</option>
        {(drivers ?? options.data?.drivers ?? []).map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
      </select></label>
      {quick ? <div className="rounded-lg bg-muted p-2 text-sm">شحنة واحدة إلى {place(shipmentStop(quick))}</div> :
      <label className="space-y-1 text-sm">عدد الشحنات المخطط<Input type="number" min="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} required /></label>}
      <label className="space-y-1 text-sm">الانطلاق بتوقيت القاهرة<Input type="datetime-local" value={departure} onChange={(e) => setDeparture(e.target.value)} required /></label>
      <label className="space-y-1 text-sm">العودة المتوقعة بتوقيت القاهرة<Input type="datetime-local" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} required /></label>
      <label className="space-y-1 text-sm">عمولة المندوب لكل شحنة مُسلّمة (ج.م)<Input type="number" min="0" max="1000000" step="0.01" value={commission} onChange={(e) => setCommission(e.target.value)} required /></label>
      <label className="space-y-1 text-sm">تعليمات للمندوب<Input value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></label>
    </div>
    {!quick && <>
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend className="px-1 font-medium">خط السير من المحلة الكبرى</legend>
      <select aria-label="إضافة وجهة" className={inputClass} value="" onChange={(e) => {
        const stop = destinationOptions.find((item) => stopKey(item) === e.target.value);
        if (stop) setStops([...stops, stop]);
      }}>
        <option value="">أضف مدينة أو قرية</option>
        {destinationOptions.filter((item) => !stops.some((stop) => stopKey(stop) === stopKey(item))).map((stop) => <option key={stopKey(stop)} value={stopKey(stop)}>{place(stop)}</option>)}
      </select>
      {stops.map((stop, index) => <div key={stopKey(stop)} className="flex items-center gap-2 text-sm">
        <MapPin className="h-4 w-4 text-primary" /><span className="flex-1">{index + 1}. {place(stop)} ({selected.filter((shipment) => stopKey(shipmentStop(shipment)) === stopKey(stop)).length})</span>
        <Button type="button" variant="ghost" size="icon" aria-label="تقديم الوجهة" disabled={!index} onClick={() => moveStop(index, -1)}><ArrowUp className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" aria-label="تأخير الوجهة" disabled={index === stops.length - 1} onClick={() => moveStop(index, 1)}><ArrowDown className="h-4 w-4" /></Button>
        <Button type="button" variant="ghost" size="icon" aria-label="حذف الوجهة" onClick={() => {
          setSelected(selected.filter((shipment) => stopKey(shipmentStop(shipment)) !== stopKey(stop)));
          setStops(stops.filter((item) => stopKey(item) !== stopKey(stop)));
        }}><X className="h-4 w-4" /></Button>
      </div>)}
    </fieldset>
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend className="px-1 font-medium">الشحنات المتاحة · {selected.length} مختارة</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input aria-label="بحث في الشحنات" placeholder="رقم الشحنة أو الوجهة" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={inputClass} aria-label="فلتر الوجهة" value={stopFilter} onChange={(e) => setStopFilter(e.target.value)}>
          <option value="">كل الوجهات</option>
          {destinationOptions.map((stop) => <option key={stopKey(stop)} value={stopKey(stop)}>{place(stop)}</option>)}
        </select>
      </div>
      {options.isPending && <p className="text-sm text-muted-foreground">جاري تحميل الشحنات…</p>}
      {options.isError && <p role="alert" className="text-sm text-destructive">{errorText(options.error)}</p>}
      {!options.isPending && !available.length && <p className="text-sm text-muted-foreground">مفيش شحنات متاحة.</p>}
      <div className="max-h-44 space-y-1 overflow-y-auto">
        {available.filter((shipment) => !stopFilter || stopKey(shipmentStop(shipment)) === stopFilter).map((shipment) =>
          <label key={shipment.id} className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm hover:bg-muted">
            <input type="checkbox" checked={selected.some(({ id }) => id === shipment.id)} onChange={() => toggleShipment(shipment)} />
            <span>#{shipment.orderNumber} · {place(shipmentStop(shipment))} {shipment.dispatchDay && `· ${shipment.dispatchDay}`}</span>
            {shipment.driverRejectReason && <span className="rounded bg-red-50 px-1.5 text-xs text-red-700">رفضها مندوب: {shipment.driverRejectReason}</span>}
          </label>)}
      </div>
    </fieldset>
    </>}
    <details open={exceptionReason ? true : undefined} className="rounded-lg border p-3">
      <summary className="cursor-pointer text-sm font-medium">استثناء تشغيلي معتمد</summary>
      <label className="mt-2 block space-y-1 text-sm">سبب الإسناد قبل إنهاء الرحلة السابقة<Input maxLength={500} value={exceptionReason} onChange={(e) => setExceptionReason(e.target.value)} /></label>
    </details>
    {save.isError && <p role="alert" className="text-sm text-destructive">{errorText(save.error)}</p>}
    <Button type="submit" disabled={save.isPending || (!quick && options.isError) || !stops.length || selected.length > Number(capacity)}>{save.isPending ? "جاري الحفظ…" : quick ? "إرسال الرحلة للمندوب" : "حفظ الجدول"}</Button>
  </form>;
}

function TripReview({ trip, onEdit }: { trip: TripDetail; onEdit: () => void }) {
  const [action, setAction] = useState<Operation | "">("");
  const [reference, setReference] = useState("");
  const [expenses, setExpenses] = useState("0");
  const [returnTime, setReturnTime] = useState(cairoInput(new Date(trip.expectedReturnAt)));
  const [notes, setNotes] = useState(trip.notes ?? "");
  const [cashConfirmed, setCashConfirmed] = useState(false);
  const [transferOrder, setTransferOrder] = useState<Shipment | null>(null);
  const [targetTripId, setTargetTripId] = useState("");
  const [transferDay, setTransferDay] = useState(cairoInput(new Date(trip.departureAt)).slice(0, 10));
  const [transferReason, setTransferReason] = useState("");
  const cache = useQueryClient();
  const update = useMutation({ mutationFn: async () => apiClient.patch(`${tripsPath}/${trip.id}/operation`, {
    action, reference, ...(action === "SETTLE" ? { expensePiastres: Math.round(Number(expenses) * 100), cashConfirmed } : {}),
    ...(action === "UPDATE_ACTIVE" ? { expectedReturnAt: toInstant(returnTime), notes } : {}),
  }), onSuccess: () => { setAction(""); void cache.invalidateQueries({ queryKey: ["shipping-trips"] }); } });
  const transferTargets = useQuery({ queryKey: ["shipping-trips", "transfer", transferDay], enabled: transferOrder !== null && !!transferDay,
    queryFn: async () => (await apiClient.get<{ data: Trip[] }>(tripsPath, { params: { day: transferDay } })).data.data });
  const targets = (transferTargets.data ?? []).filter((candidate) => candidate.id !== trip.id && candidate.status === "PLANNED" &&
    candidate.shipmentCount < candidate.plannedShipmentCount && transferOrder &&
    candidate.destinations.some((stop) => stopKey(stop) === stopKey(shipmentStop(transferOrder))));
  const transfer = useMutation({ mutationFn: async () => apiClient.patch(`${tripsPath}/${trip.id}/shipments/${transferOrder?.id}`, {
    targetTripId: Number(targetTripId), reason: transferReason,
  }), onSuccess: () => { setTransferOrder(null); void cache.invalidateQueries({ queryKey: ["shipping-trips"] }); } });

  return <div className="space-y-4 text-sm">
    <div className="flex flex-wrap items-center gap-2 font-medium"><span>{trip.Driver.name}</span><span>· {labels[trip.status]}</span>{acceptance(trip)}
      <span>· {showTime(trip.departureAt)} ← {showTime(trip.expectedReturnAt)}</span></div>
    {trip.returnedAt && <p>عاد للمحلة في {showTime(trip.returnedAt)}</p>}
    {trip.exceptionReason && <p className="rounded-lg bg-muted p-2">الاستثناء المعتمد · {trip.exceptionReason}</p>}
    {trip.notes && <p>تعليمات الرحلة · {trip.notes}</p>}
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {[["التحصيل", money(trip.collectedPiastres)], ["المتبقي للتسوية", money(trip.unsettledPiastres)],
        ["أرباح المندوب", money(trip.earningsPiastres)], ["المصاريف", money(trip.expensePiastres)]].map(([label, value]) =>
        <div key={label} className="rounded-lg border p-2"><div className="text-muted-foreground">{label}</div><strong>{value}</strong></div>)}
    </div>
    {trip.location?.lastLocationUpdate && <a className="inline-flex gap-1 text-primary underline" target="_blank" rel="noreferrer"
      href={`https://www.google.com/maps?q=${trip.location.lat},${trip.location.lng}`}><MapPin className="h-4 w-4" /> آخر موقع للمندوب · {showTime(trip.location.lastLocationUpdate)}</a>}
    <div className="space-y-2"><h3 className="font-semibold">الشحنات · {trip.delivered} اتسلّمت · {trip.unsuccessful} لم تُسلّم</h3>
      {trip.destinations.map((stop) => <div key={stopKey(stop)} className="rounded-lg border p-2">
        <strong>{place(stop)} · {stop.shipmentCount} شحنة</strong>
        {trip.shipments.filter((item) => stopKey(shipmentStop(item)) === stopKey(stop)).map((item) => <div key={item.id} className="mt-1 flex items-center justify-between gap-2">
          <p>#{item.orderNumber} · {shipmentLabels[item.outcome ?? item.status ?? ""]} {item.receiverName && `· ${item.receiverName}`} {item.cancellationReason && `· ${item.cancellationReason}`}</p>
          {trip.status === "PLANNED" && item.status === "PENDING" && <Button size="sm" variant="ghost" onClick={() => {
            setTransferOrder(item); setTargetTripId(""); setTransferReason(""); transfer.reset();
          }}>نقل الشحنة</Button>}
        </div>)}
      </div>)}
    </div>
    {transferOrder && <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); transfer.mutate(); }}>
      <h3 className="font-semibold">نقل الشحنة #{transferOrder.orderNumber}</h3>
      <label className="block">يوم الرحلة الجديدة<Input type="date" required value={transferDay} onChange={(e) => { setTransferDay(e.target.value); setTargetTripId(""); }} /></label>
      <label className="block">الرحلة الجديدة<select className={inputClass} value={targetTripId} required onChange={(e) => setTargetTripId(e.target.value)}>
        <option value="">{targets.length ? "اختار رحلة" : "مفيش رحلة متاحة للوجهة"}</option>
        {targets.map((candidate) => <option key={candidate.id} value={candidate.id}>#{candidate.id} · {candidate.Driver.name} · {showTime(candidate.departureAt)}</option>)}
      </select></label>
      <label className="block">سبب النقل<Input value={transferReason} maxLength={191} required onChange={(e) => setTransferReason(e.target.value)} /></label>
      {transferTargets.isError && <p role="alert" className="text-destructive">{errorText(transferTargets.error)}</p>}
      {transfer.isError && <p role="alert" className="text-destructive">{errorText(transfer.error)}</p>}
      <Button type="submit" disabled={transfer.isPending || !targetTripId}>تأكيد النقل</Button>
      <Button type="button" variant="ghost" disabled={transfer.isPending} onClick={() => setTransferOrder(null)}>رجوع</Button>
    </form>}
    <div className="flex flex-wrap gap-2">
      {trip.status === "PLANNED" && <><Button onClick={onEdit}>تعديل الجدول والتوزيع</Button>
        <Button variant="outline" onClick={() => setAction("CANCEL")}>إلغاء الرحلة</Button></>}
      {trip.status === "ACTIVE" && <Button variant="outline" onClick={() => setAction("UPDATE_ACTIVE")}>تعديل العودة أو التعليمات</Button>}
      {trip.status === "RETURNED" && <Button onClick={() => setAction("SETTLE")}>تسوية العهدة</Button>}
    </div>
    {action && <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); update.mutate(); }}>
      <label className="block">{action === "SETTLE" ? "مرجع التسوية" : "سبب الإجراء"}<Input value={reference} maxLength={191} required onChange={(e) => setReference(e.target.value)} /></label>
      {action === "SETTLE" && <>
        <p>توريد للإدارة {money(trip.remittancePendingPiastres)} · رد للعملاء {money(trip.refundPendingPiastres)}</p>
        <label className="block">مصاريف الرحلة (ج.م)<Input type="number" min="0" max="1000000" step="0.01" value={expenses} onChange={(e) => setExpenses(e.target.value)} required /></label>
        {trip.unsettledPiastres > 0 && <label className="flex items-center gap-2"><input type="checkbox" checked={cashConfirmed} onChange={(e) => setCashConfirmed(e.target.checked)} /> تم التوريد ورد المبالغ الموضحة</label>}
      </>}
      {action === "UPDATE_ACTIVE" && <><label className="block">موعد العودة المتوقع<Input type="datetime-local" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} required /></label>
        <label className="block">تعليمات للمندوب<Input value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></label></>}
      {update.isError && <p role="alert" className="text-destructive">{errorText(update.error)}</p>}
      <Button type="submit" disabled={update.isPending || (action === "SETTLE" && trip.unsettledPiastres > 0 && !cashConfirmed)}>تأكيد</Button>
      <Button type="button" variant="ghost" onClick={() => setAction("")}>رجوع</Button>
    </form>}
    <details className="rounded-lg border p-3"><summary className="cursor-pointer font-semibold">سجل حركة الرحلة</summary>
      <ul className="mt-2 space-y-2">{trip.events.map((event) => <li key={event.id}>
        {events[event.action] ?? event.action} · {showTime(event.createdAt)} · مستخدم #{event.actorId} {event.shipmentId && `· شحنة #${event.shipmentId}`}
        {(event.details?.note || event.details?.reference || event.details?.exceptionReason || event.details?.reason) && <div>{event.details.note || event.details.reference || event.details.exceptionReason || event.details.reason}</div>}
        {event.latitude != null && event.longitude != null && <a className="text-primary underline" href={`https://www.google.com/maps?q=${event.latitude},${event.longitude}`} target="_blank" rel="noreferrer"> موقع التسجيل</a>}
      </li>)}</ul>
    </details>
  </div>;
}

export function TripsTab() {
  const [day, setDay] = useState(cairoInput().slice(0, 10));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<"view" | "create" | "edit" | null>(null);
  const list = useQuery({ queryKey: ["shipping-trips", day, search], queryFn: async () =>
    (await apiClient.get<{ data: Trip[] }>(tripsPath, { params: { day: day || undefined, search } })).data.data,
    refetchInterval: 30_000, retry: false });
  const detail = useQuery({ queryKey: ["shipping-trips", "detail", selected], enabled: selected !== null, queryFn: async () =>
    (await apiClient.get<{ data: TripDetail }>(`${tripsPath}/${selected}`)).data.data, refetchInterval: mode === "view" ? 30_000 : false });
  const close = () => { setMode(null); setSelected(null); };
  const trips = list.data ?? [];
  const visible = trips.filter((trip) => !status || (status === "late" ? trip.late : trip.status === status));

  return <section className="space-y-4" dir="rtl">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">جدولة رحلات المحلة الكبرى</h2><p className="text-sm text-muted-foreground">{trips.filter((trip) => cairoInput(new Date(trip.departureAt)).slice(0, 10) === (day || cairoInput().slice(0, 10)) && trip.status !== "CANCELLED").length} رحلة في اليوم المحدد · {trips.filter((trip) => trip.status === "ACTIVE").length} جارية · {trips.filter((trip) => trip.late).length} متأخرة</p></div>
      <Button onClick={() => setMode("create")} disabled={!list.isSuccess}><Plus className="me-1 h-4 w-4" /> جدولة رحلة</Button>
    </div>
    <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-3">
      <label className="text-sm">اليوم<Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
      <label className="text-sm">المندوب أو الوجهة<Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم" /></label>
      <label className="text-sm">الحالة<select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">كل الحالات</option><option value="late">متأخرة</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
    </div>
    {list.isPending && <p className="text-sm text-muted-foreground">جاري تحميل الجدول…</p>}
    {list.isError && <p role="alert" className="text-sm text-destructive">{errorText(list.error)}</p>}
    {list.isSuccess && !visible.length && <p className="rounded-lg border p-4 text-sm text-muted-foreground">مفيش رحلات في العرض الحالي.</p>}
    {visible.map((trip) => <button key={trip.id} type="button" onClick={() => { setSelected(trip.id); setMode("view"); }}
      className="flex w-full flex-wrap items-center gap-4 rounded-xl border bg-card p-4 text-start hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-primary">
      <div className="rounded-lg bg-primary/10 p-2 text-primary"><Truck className="h-5 w-5" /></div>
      <div className="min-w-40 flex-1"><div className="font-semibold">#{trip.id} · {trip.Driver.name}</div><div className="text-sm text-muted-foreground">{trip.destinations.map(place).join(" ← ")}</div></div>
      <div className="text-sm"><div className="flex items-center gap-1"><CalendarDays className="h-4 w-4" /> {showTime(trip.departureAt)} ← {showTime(trip.expectedReturnAt)}</div>
        <span>{trip.shipmentCount}/{trip.plannedShipmentCount} شحنة · {trip.delivered} اتسلّمت</span></div>
      <span className={`rounded-full px-2 py-1 text-xs font-medium ${trip.late ? "bg-amber-100 text-amber-900" : "bg-muted"}`}>{trip.late ? `متأخرة · ${labels[trip.status]}` : labels[trip.status]}</span>
      {acceptance(trip)}
    </button>)}
    <Dialog open={mode !== null} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent dir="rtl" className="max-h-[88vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>{mode === "create" ? "جدولة رحلة" : `رحلة #${selected}`}</DialogTitle><DialogDescription>شحن المدن والقرى من المحلة الكبرى</DialogDescription></DialogHeader>
        {mode === "create" && <TripEditor day={day || cairoInput().slice(0, 10)} onClose={close} />}
        {mode !== "create" && detail.isPending && <p>جاري تحميل الرحلة…</p>}
        {mode !== "create" && detail.isError && <p role="alert" className="text-destructive">{errorText(detail.error)}</p>}
        {mode === "view" && detail.data && <TripReview key={detail.data.id} trip={detail.data} onEdit={() => setMode("edit")} />}
        {mode === "edit" && detail.data && <TripEditor trip={detail.data} day={day} onClose={() => setMode("view")} />}
      </DialogContent>
    </Dialog>
  </section>;
}
