import { FormEvent, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Gift, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fetchHelper } from "@/api/fetch";
import getPermissions from "@/api/permissions";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import CitySelector from "@/components/shared/CitySelector";
import { defaultPeriod, PeriodPicker } from "@/components/pages/_driverCommission/PeriodPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsCityAdmin, useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import { useLocale } from "@/lib/i18n";
import { useCityStore } from "@/store/cityStore";

type Status = "PENDING" | "APPROVED" | "PAID" | "REJECTED";
type Action = "APPROVE" | "PAY" | "REJECT";
type Rules = {
  enabled: boolean; shiftCents: number; weeklyCents: number; weeklyMinShifts: number;
  orders: { target: number; amountCents: number }[];
};
type Policy = {
  cityId: number;
  current: { effectiveDay: string; rules: Rules } | null;
  scheduled: { effectiveDay: string; savedAt: string; rules: Rules } | null;
  rules: Rules;
};
type Award = {
  id: number; driverName: string; deliveryId: number; cityId: number; periodDay: string;
  kind: "SHIFT" | "ORDERS" | "WEEK"; targetCount: number | null; earnedCount: number | null;
  amountCents: number; status: Status; paymentNote: string | null; rejectReason: string | null;
};
type Report = {
  rows: Award[]; total: number; pageSize: number;
  pendingCents: number; approvedCents: number; paidCents: number;
};

const cents = (value: string) => Math.round(Number(value) * 100);
const statusLabels = (ar: boolean): Record<Status, string> => ({
  PENDING: ar ? "بانتظار الاعتماد" : "Pending approval",
  APPROVED: ar ? "معتمد للصرف" : "Approved",
  PAID: ar ? "تم الصرف" : "Paid",
  REJECTED: ar ? "مرفوض" : "Rejected"
});

function PolicyForm({ ar, data, canEdit, onSave }: { ar: boolean; data: Policy; canEdit: boolean; onSave: () => void }) {
  const [enabled, setEnabled] = useState(data.rules.enabled);
  const [shift, setShift] = useState(String(data.rules.shiftCents / 100));
  const [week, setWeek] = useState(String(data.rules.weeklyCents / 100));
  const [minimum, setMinimum] = useState(String(data.rules.weeklyMinShifts));
  const [orders, setOrders] = useState(data.rules.orders.map((tier, id) => ({
    id, target: String(tier.target), amount: String(tier.amountCents / 100)
  })));
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !canEdit) return;
    const targets = orders.map(({ target }) => Number(target));
    if (new Set(targets).size !== targets.length) {
      toast.error(ar ? "كل هدف لازم يكون بعدد أوردرات مختلف" : "Use a different count for each milestone");
      return;
    }
    setSaving(true);
    try {
      const result = await fetchHelper({
        endPoint: ["driverIncentives", "incentivePolicy"], method: "PATCH",
        body: {
          cityId: data.cityId, enabled, shiftCents: cents(shift), weeklyCents: cents(week),
          weeklyMinShifts: Number(minimum),
          orders: orders.map(({ target, amount }) => ({ target: Number(target), amountCents: cents(amount) }))
        }
      });
      if (result.success) {
        toast.success(ar ? "اتحفظت القواعد لليوم الجديد" : "Rules saved for the next day");
        onSave();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <fieldset disabled={!canEdit || saving} className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Switch id="incentives-enabled" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="incentives-enabled">{ar ? "تشغيل برنامج الحوافز" : "Enable incentives"}</Label>
          <Badge variant="outline">
            {data.current?.rules.enabled ? (ar ? "البرنامج شغال حاليًا" : "Currently active") : (ar ? "البرنامج متوقف حاليًا" : "Currently inactive")}
          </Badge>
          {data.scheduled && <Badge variant="outline">{ar ? "تعديل مجدول" : "Scheduled change"} · {data.scheduled.effectiveDay}</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          {ar ? "القواعد الجديدة تبدأ من بكرة بتوقيت مصر، وحافز الأسبوع ماشي بقواعد بداية الأسبوع (السبت)." :
            "New rules start tomorrow in Cairo. Weekly rewards use the rules active on Saturday."}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="shift-incentive">{ar ? "الحضور في الموعد وإكمال الشيفت (جنيه)" : "On-time, completed shift (EGP)"}</Label>
            <Input id="shift-incentive" type="number" min="0" max="1000000" step=".01" value={shift} required onChange={(e) => setShift(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="weekly-incentive">{ar ? "إكمال كل شيفتات الأسبوع (جنيه)" : "Complete all weekly shifts (EGP)"}</Label>
            <Input id="weekly-incentive" type="number" min="0" max="1000000" step=".01" value={week} required onChange={(e) => setWeek(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="weekly-minimum">{ar ? "أقل عدد شيفتات للأسبوع" : "Minimum scheduled shifts per week"}</Label>
            <Input id="weekly-minimum" type="number" min="1" max="50" value={minimum} required onChange={(e) => setMinimum(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{ar ? "أهداف الأوردرات المكتملة يوميًا (تراكمية)" : "Daily completed-order milestones (cumulative)"}</p>
          {orders.map((tier) => (
            <div key={tier.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 max-w-lg">
              <div className="space-y-1">
                <Label htmlFor={"incentive-target-" + tier.id}>{ar ? "عدد الأوردرات" : "Order count"}</Label>
                <Input id={"incentive-target-" + tier.id} type="number" min="1" max="500" required value={tier.target} onChange={(e) => setOrders(orders.map((r) => r.id === tier.id ? { ...r, target: e.target.value } : r))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor={"incentive-amount-" + tier.id}>{ar ? "المكافأة الإضافية (جنيه)" : "Additional reward (EGP)"}</Label>
                <Input id={"incentive-amount-" + tier.id} type="number" min=".01" max="1000000" step=".01" required value={tier.amount} onChange={(e) => setOrders(orders.map((r) => r.id === tier.id ? { ...r, amount: e.target.value } : r))} />
              </div>
              <Button type="button" variant="outline" size="icon" aria-label={ar ? "حذف الهدف" : "Remove milestone"} onClick={() => setOrders(orders.filter((r) => r.id !== tier.id))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" disabled={orders.length >= 8} onClick={() => setOrders([...orders, {
            id: Math.max(-1, ...orders.map((tier) => tier.id)) + 1, target: "", amount: ""
          }])}><Plus className="me-1 h-4 w-4" />{ar ? "أضف هدف" : "Add milestone"}</Button>
        </div>
        {canEdit && <Button type="submit">{ar ? "حفظ قواعد المدينة" : "Save city rules"}</Button>}
      </fieldset>
    </form>
  );
}

function AwardDialog({ ar, action, row, onClose, onSave }: { ar: boolean; action: Action; row: Award; onClose: () => void; onSave: () => void }) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const actionLabel = {
    APPROVE: ar ? "اعتماد المكافأة" : "Approve reward",
    PAY: ar ? "تسجيل الصرف" : "Record payment",
    REJECT: ar ? "رفض المكافأة" : "Reject reward"
  }[action];
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const result = await fetchHelper({
        endPoint: ["driverIncentives", row.id], method: "PATCH", body: { action, note: note.trim() || undefined }
      });
      if (result.success) {
        toast.success(ar ? "تم تحديث المكافأة" : "Reward updated");
        onSave();
      }
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{actionLabel}</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <p className="font-medium">{row.driverName} · {(row.amountCents / 100).toFixed(2)} {ar ? "جنيه" : "EGP"}</p>
          {action === "PAY" && <p className="text-sm text-muted-foreground">{ar ? "سجّل العملية بعد ما الشركة تصرف المبلغ للمندوب." : "Record this after the company has paid the driver."}</p>}
          {action !== "APPROVE" && (
            <div className="space-y-1">
              <Label htmlFor="incentive-note">{action === "PAY" ? (ar ? "طريقة أو مرجع الصرف" : "Payment method or reference") : (ar ? "سبب الرفض" : "Rejection reason")}</Label>
              <Input id="incentive-note" required maxLength={250} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
          <Button type="submit" disabled={saving || (action !== "APPROVE" && !note.trim())}>{actionLabel}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function DriverIncentivesPage() {
  const ar = useLocale() === "ar";
  const cityId = useCityStore((state) => state.selectedCityId);
  const isCityAdmin = useIsCityAdmin();
  const isMainAdmin = useIsMainAdmin();
  const { data: permissions } = useQuery({ queryKey: ["myPermissions"], queryFn: getPermissions, staleTime: 60_000 });
  const canEdit = isMainAdmin || Boolean(permissions?.["driver-incentives"]?.patch);
  const [period, setPeriod] = useState(() => defaultPeriod("month"));
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [status, setStatus] = useState<Status | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ action: Action; row: Award } | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => setPage(1), [cityId, period, searchTerm, status]);

  const params = { fromDate: period.fromDate, toDate: period.toDate, cityId: cityId ?? undefined,
    status: status === "ALL" ? undefined : status, search: searchTerm || undefined, page };
  const reportQuery = useQuery({
    queryKey: ["driverIncentiveReport", params],
    queryFn: () => fetchHelper<Report>({ endPoint: ["driverIncentives"], params }),
    enabled: Boolean(period.fromDate && period.toDate && period.fromDate <= period.toDate),
    refetchInterval: 60_000
  });
  const policyQuery = useQuery({
    queryKey: ["driverIncentivePolicy", cityId, isCityAdmin],
    queryFn: () => fetchHelper<Policy>({ endPoint: ["driverIncentives", "incentivePolicy"], params: { cityId: cityId ?? undefined } }),
    enabled: Boolean(cityId || isCityAdmin)
  });
  const report = reportQuery.data?.data;
  const policy = policyQuery.data?.data;
  const labels = statusLabels(ar);
  const currency = new Intl.NumberFormat(ar ? "ar-EG" : "en-EG", { style: "currency", currency: "EGP" });
  const money = (amount: number) => currency.format(amount / 100);
  const kind = (row: Award) => ({
    SHIFT: ar ? "الالتزام بالشيفت" : "Shift completion",
    ORDERS: ar ? "إنجاز " + row.targetCount + " أوردر" : row.targetCount + " completed orders",
    WEEK: ar ? "الالتزام الأسبوعي" : "Weekly attendance"
  })[row.kind];

  return (
    <>
      <CustomHeader />
      <div className="space-y-4 px-3 pb-8 md:px-6">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Gift className="h-5 w-5 text-primary" />{ar ? "حوافز المناديب" : "Driver incentives"}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {!isCityAdmin && <div className="max-w-xs"><CitySelector /></div>}
            {policy ? (
              <PolicyForm key={policy.cityId + ":" + (policy.scheduled?.savedAt ?? policy.current?.effectiveDay ?? "")} ar={ar} data={policy} canEdit={canEdit} onSave={() => void policyQuery.refetch()} />
            ) : <p className="text-sm text-muted-foreground">
              {cityId || isCityAdmin
                ? (policyQuery.isLoading ? (ar ? "جاري تحميل القواعد…" : "Loading rules…") : (ar ? "تعذر تحميل قواعد المدينة" : "Could not load city rules"))
                : (ar ? "اختار مدينة لتعديل قواعد البونص بتاعتها." : "Choose a city to edit its reward rules.")}
            </p>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{ar ? "تقرير الحوافز والصرف" : "Incentives and payments report"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <PeriodPicker value={period} onChange={setPeriod} />
            <div className="flex flex-wrap gap-2">
              <Input className="max-w-xs" aria-label={ar ? "البحث بالمندوب" : "Find a driver"} placeholder={ar ? "اسم أو رقم المندوب" : "Driver name or ID"} value={search} onChange={(e) => setSearch(e.target.value)} />
              <Select value={status} onValueChange={(value) => setStatus(value as Status | "ALL")}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{ar ? "كل الحالات" : "All statuses"}</SelectItem>
                  {(Object.keys(labels) as Status[]).map((value) => <SelectItem key={value} value={value}>{labels[value]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                [labels.PENDING, report?.pendingCents ?? 0],
                [labels.APPROVED, report?.approvedCents ?? 0],
                [labels.PAID, report?.paidCents ?? 0]
              ] as const).map(([label, amount]) => (
                <div className="rounded-lg border p-2 sm:p-3" key={label}>
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="font-semibold tabular-nums">{money(amount)}</div>
                </div>
              ))}
            </div>
          </CardContent>
          <Table>
            <TableHeader><TableRow>
              {(ar ? ["المندوب", "المكافأة", "التاريخ", "المبلغ", "الحالة", "الإجراءات"] : ["Driver", "Reward", "Date", "Amount", "Status", "Actions"])
                .map((label) => <TableHead key={label} className="text-start">{label}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>
              {!report?.rows?.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                {reportQuery.isLoading ? (ar ? "جاري التحميل…" : "Loading…") : reportQuery.data?.success === false
                  ? (ar ? "تعذر تحميل التقرير" : "Could not load report")
                  : (ar ? "مفيش مكافآت للفترة دي" : "No rewards in this period")}
              </TableCell></TableRow>}
              {report?.rows?.map((row) => <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap">{row.driverName} <span className="text-xs text-muted-foreground">#{row.deliveryId}</span></TableCell>
                <TableCell>{kind(row)}{row.kind === "WEEK" && <span className="text-xs text-muted-foreground"> · {row.earnedCount} {ar ? "شيفت" : "shifts"}</span>}</TableCell>
                <TableCell>{row.periodDay}</TableCell>
                <TableCell className="whitespace-nowrap">{money(row.amountCents)}</TableCell>
                <TableCell>
                  <Badge variant={row.status === "PAID" ? "success" : row.status === "REJECTED" ? "destructive" : "outline"}>{labels[row.status]}</Badge>
                  {(row.paymentNote || row.rejectReason) && <p className="mt-1 text-xs text-muted-foreground">{row.paymentNote || row.rejectReason}</p>}
                </TableCell>
                <TableCell>
                  {canEdit && (row.status === "PENDING" || row.status === "APPROVED") && <div className="flex gap-1 whitespace-nowrap">
                    <Button size="sm" onClick={() => setDialog({ row, action: row.status === "PENDING" ? "APPROVE" : "PAY" })}>
                      {row.status === "PENDING" ? (ar ? "اعتماد" : "Approve") : (ar ? "تسجيل الصرف" : "Record payment")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDialog({ row, action: "REJECT" })}>{ar ? "رفض" : "Reject"}</Button>
                  </div>}
                </TableCell>
              </TableRow>)}
            </TableBody>
          </Table>
          {!!report && report.total > report.pageSize && <div className="flex items-center justify-between border-t px-4 py-2 text-sm">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>{ar ? "السابق" : "Previous"}</Button>
            <span>{page} / {Math.ceil(report.total / report.pageSize)}</span>
            <Button variant="outline" size="sm" disabled={page * report.pageSize >= report.total} onClick={() => setPage(page + 1)}>{ar ? "التالي" : "Next"}</Button>
          </div>}
        </Card>
      </div>
      {dialog && <AwardDialog ar={ar} {...dialog} onClose={() => setDialog(null)} onSave={() => { setDialog(null); void reportQuery.refetch(); }} />}
    </>
  );
}
