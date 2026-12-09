import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Download, Pencil } from "lucide-react";
import { toast } from "sonner";
import { fetchHelper } from "@/api/fetch";
import getPermissions from "@/api/permissions";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import CitySelector from "@/components/shared/CitySelector";
import { defaultPeriod } from "@/components/pages/_driverCommission/PeriodPicker";
import {
  arrivalLabel, AttendanceEditDialog, AttendanceRow, departureLabel, timeLabel
} from "@/components/pages/_delivery/AttendanceEditDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsCityAdmin, useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import { useLocale } from "@/lib/i18n";
import { useSearchParams, useRouter } from "@/lib/navigation";
import { useCityStore } from "@/store/cityStore";
import { matchesSearch } from "@/utils/arabicSearch";

type AttendanceReport = {
  graceMinutes: number;
  rows: AttendanceRow[];
};

const PAGE_SIZE = 40;

export default function DriverAttendancePage() {
  const ar = useLocale() === "ar";
  const cityId = useCityStore((state) => state.selectedCityId);
  const isMainAdmin = useIsMainAdmin();
  const isCityAdmin = useIsCityAdmin();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedDriver = Number(searchParams.get("driver")) || undefined;
  const { data: permissions } = useQuery({ queryKey: ["myPermissions"], queryFn: getPermissions, staleTime: 60_000 });
  const canEdit = isMainAdmin || Boolean(permissions?.delivery?.patch);
  const canSaveGrace = isMainAdmin || (isCityAdmin && canEdit);
  const [period, setPeriod] = useState(() => defaultPeriod("today"));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [grace, setGrace] = useState<string | null>(null);
  const [savingGrace, setSavingGrace] = useState(false);
  const [editRow, setEditRow] = useState<AttendanceRow | null>(null);
  const [activityRow, setActivityRow] = useState<number | null>(null);
  const { fromDate, toDate } = period;
  const { data, refetch, isLoading } = useQuery({
    queryKey: ["driverAttendance", cityId, selectedDriver, fromDate, toDate],
    queryFn: () => fetchHelper<AttendanceReport>({
      endPoint: ["driverAttendance"],
      params: { cityId: cityId ?? undefined, deliveryId: selectedDriver, fromDate, toDate }
    }),
    enabled: Boolean(fromDate && toDate && fromDate <= toDate),
    refetchInterval: 30_000,
    retry: false
  });

  useEffect(() => {
    setPage(0);
    setActivityRow(null);
  }, [cityId, selectedDriver, fromDate, toDate, search]);

  useEffect(() => setGrace(null), [cityId]);

  const report = data?.success ? data.data : null;
  const rows = useMemo(() => (report?.rows ?? []).filter((row) =>
    !search.trim() || matchesSearch(search, row.name, String(row.deliveryId))
  ), [report, search]);

  const totals = useMemo(() => {
    const days = new Map<string, { attended: boolean; late: boolean; allAbsent: boolean }>();
    for (const row of rows) {
      const key = row.deliveryId + ":" + row.shiftDate;
      const day = days.get(key) ?? { attended: false, late: false, allAbsent: true };
      day.attended ||= row.arrivalStatus === "ON_TIME" || row.arrivalStatus === "LATE";
      day.late ||= row.arrivalStatus === "LATE";
      day.allAbsent &&= row.arrivalStatus === "ABSENT";
      days.set(key, day);
    }
    const values = [...days.values()];
    return {
      present: values.filter((day) => day.attended).length,
      late: values.filter((day) => day.late).length,
      absent: values.filter((day) => day.allAbsent).length
    };
  }, [rows]);

  const changeDriver = (id?: number) => {
    setSearch("");
    router.push(id ? "/driver-attendance?driver=" + id : "/driver-attendance");
  };

  const exportExcel = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    const headers = ar
      ? ["المندوب", "التاريخ", "بداية الشيفت", "نهاية الشيفت", "الحضور", "حالة الحضور", "التأخير (دقيقة)", "الانصراف", "حالة الانصراف", "آخر نشاط", "سبب آخر تعديل"]
      : ["Driver", "Date", "Start", "End", "Check-in", "Attendance", "Minutes late", "Check-out", "Departure", "Last activity", "Correction reason"];
    const lines = rows.map((row) => [
      row.name, row.shiftDate, timeLabel(row.startsAt, ar), timeLabel(row.endsAt, ar),
      timeLabel(row.checkInAt, ar), arrivalLabel(row.arrivalStatus, ar), row.lateMinutes,
      timeLabel(row.checkOutAt, ar), departureLabel(row.departureStatus, ar),
      timeLabel(row.lastActiveAt, ar), row.lastEdit?.reason ?? ""
    ]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([headers, ...lines]), ar ? "الشيفتات" : "Shifts");
    const summary = ar
      ? [["أيام الحضور", totals.present], ["أيام التأخير", totals.late], ["أيام الغياب", totals.absent]]
      : [["Attendance days", totals.present], ["Late days", totals.late], ["Absent days", totals.absent]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), ar ? "الملخص" : "Summary");
    XLSX.writeFile(wb, "driver-attendance-" + fromDate + "-" + toDate + ".xlsx");
  };

  const graceValue = grace ?? String(report?.graceMinutes ?? "");
  const saveGrace = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingGrace || graceValue === "") return;
    setSavingGrace(true);
    try {
      const result = await fetchHelper({
        endPoint: ["driverAttendance", "attendanceGrace"],
        method: "PATCH",
        body: { cityId: cityId ?? undefined, minutes: Number(graceValue) }
      });
      if (!result.success) return;
      setGrace(null);
      await refetch();
      toast.success(ar ? "فترة السماح اتحفظت للشيفتات الجديدة" : "Grace period saved for new shifts");
    } finally {
      setSavingGrace(false);
    }
  };

  const labels = ar
    ? ["المندوب", "التاريخ والشيفت", "الحضور", "التأخير", "الانصراف", "آخر نشاط", "الإجراءات"]
    : ["Driver", "Date and shift", "Attendance", "Late by", "Departure", "Last activity", "Actions"];
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1));

  return (
    <>
      <CustomHeader />
      <div className="space-y-4 px-3 pb-8 md:px-6">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              {ar ? "حضور وانصراف المناديب" : "Driver attendance"}
            </CardTitle>
            <Button variant="outline" onClick={exportExcel} disabled={!rows.length}>
              <Download className="me-2 h-4 w-4" /> Excel
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="attendance-from">{ar ? "من تاريخ" : "From date"}</Label>
                <Input type="date" id="attendance-from" value={fromDate} max={toDate} onChange={(event) => setPeriod({ ...period, fromDate: event.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="attendance-to">{ar ? "إلى تاريخ" : "To date"}</Label>
                <Input type="date" id="attendance-to" value={toDate} min={fromDate} onChange={(event) => setPeriod({ ...period, toDate: event.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="attendance-search">{ar ? "بحث بالمندوب" : "Find driver"}</Label>
                <Input id="attendance-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={ar ? "الاسم أو رقم المندوب" : "Driver name or ID"} />
              </div>
              {!isCityAdmin && (
                <div className="space-y-1">
                  <Label>{ar ? "المدينة" : "City"}</Label>
                  <CitySelector />
                </div>
              )}
            </div>
            {selectedDriver && (
              <Button variant="outline" size="sm" onClick={() => changeDriver()}>
                {ar ? "عرض كل المناديب" : "Show all drivers"}
              </Button>
            )}
            {canSaveGrace && report && (
              <form className="flex flex-wrap items-end gap-2 border-t pt-4" onSubmit={saveGrace}>
                <div className="space-y-1">
                  <Label htmlFor="attendance-grace">
                    {ar ? "فترة السماح للشيفتات الجديدة (دقائق)" : "Grace period for new shifts (minutes)"}
                  </Label>
                  {isMainAdmin && !cityId && (
                    <p className="text-xs text-muted-foreground">{ar ? "القيمة العامة للمدن من غير إعداد خاص." : "Default for cities without their own setting."}</p>
                  )}
                  <Input className="w-24" id="attendance-grace" type="number" min={0} max={120} step={1} required value={graceValue} onChange={(event) => setGrace(event.target.value)} />
                </div>
                <Button type="submit" disabled={savingGrace}>{ar ? "حفظ" : "Save"}</Button>
              </form>
            )}
          </CardContent>
        </Card>
        <div className="grid grid-cols-3 gap-2">
          {[
            [ar ? "أيام الحضور" : "Attendance days", totals.present],
            [ar ? "أيام التأخير" : "Late days", totals.late],
            [ar ? "أيام الغياب" : "Absent days", totals.absent]
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="text-xl font-semibold">{value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <Table>
            <TableHeader><TableRow>{labels.map((label) => <TableHead key={label} className="text-start">{label}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={labels.length} className="py-8 text-center text-muted-foreground">
                    {isLoading ? (ar ? "جاري التحميل…" : "Loading…") :
                      data?.success === false ? (ar ? "تعذر تحميل التقرير. راجع الفترة والصلاحية." : "Could not load the report. Check the dates and permissions.") :
                        (ar ? "مفيش شيفتات للفلاتر دي." : "No shifts for these filters.")}
                  </TableCell>
                </TableRow>
              )}
              {rows.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Button variant="link" className="h-auto px-0 text-start" onClick={() => changeDriver(row.deliveryId)}>{row.name}</Button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div>{row.shiftDate}</div>
                    <div className="text-xs text-muted-foreground" dir="ltr">{timeLabel(row.startsAt, ar)} – {timeLabel(row.endsAt, ar)}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.arrivalStatus === "ABSENT" ? "destructive" : row.arrivalStatus === "ON_TIME" ? "success" : "outline"}>{arrivalLabel(row.arrivalStatus, ar)}</Badge>
                    <div className="mt-1 text-xs">{timeLabel(row.checkInAt, ar)}</div>
                  </TableCell>
                  <TableCell>{row.lateMinutes ? row.lateMinutes + (ar ? " د" : " min") : "—"}</TableCell>
                  <TableCell>
                    <div>{departureLabel(row.departureStatus, ar)}</div>
                    <div className="text-xs text-muted-foreground">{timeLabel(row.checkOutAt, ar)}</div>
                  </TableCell>
                  <TableCell>
                    <Button variant="link" className="h-auto px-0" onClick={() => setActivityRow(activityRow === row.id ? null : row.id)}>
                      {timeLabel(row.lastActiveAt, ar)}
                    </Button>
                    <div className="text-xs text-muted-foreground">
                      {row.connected ? (ar ? "متصل الآن" : "Online") : (ar ? "غير متصل" : "Offline")}
                    </div>
                    {activityRow === row.id && (
                      <div className="mt-2 space-y-1 whitespace-nowrap text-xs text-muted-foreground">
                        <div>{ar ? "فتح التطبيق" : "Opened"} {timeLabel(row.lastOpenedAt, ar)}</div>
                        <div>{ar ? "الخروج للخلفية" : "Backgrounded"} {timeLabel(row.lastBackgroundAt, ar)}</div>
                        <div>{ar ? "تسجيل خروج" : "Signed out"} {timeLabel(row.lastSignOutAt, ar)}</div>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {canEdit && row.departureStatus !== "PENDING" && (
                      <Button size="sm" variant="outline" onClick={() => setEditRow(row)}>
                        <Pencil className="me-1 h-3 w-3" /> {ar ? "تعديل" : "Edit"}
                      </Button>
                    )}
                    {row.lastEdit && (
                      <div className="mt-1 max-w-48 break-words text-xs text-muted-foreground" title={row.lastEdit.reason}>
                        {ar ? "آخر تعديل" : "Last correction"} · #{row.lastEdit.adminId} · {row.lastEdit.reason}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {rows.length > PAGE_SIZE && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <Button variant="outline" size="sm" disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>{ar ? "السابق" : "Previous"}</Button>
              <span>{pageIndex + 1} / {Math.ceil(rows.length / PAGE_SIZE)}</span>
              <Button variant="outline" size="sm" disabled={(pageIndex + 1) * PAGE_SIZE >= rows.length} onClick={() => setPage(pageIndex + 1)}>{ar ? "التالي" : "Next"}</Button>
            </div>
          )}
        </Card>
      </div>
      {editRow && <AttendanceEditDialog key={editRow.id} row={editRow} ar={ar} onClose={() => setEditRow(null)} onSave={() => { setEditRow(null); void refetch(); }} />}
    </>
  );
}
