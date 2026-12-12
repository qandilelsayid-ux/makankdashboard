import { useQuery } from "@tanstack/react-query";
import { CalendarClock, RefreshCw } from "lucide-react";
import { fetchHelper } from "@/api/fetch";
import CustomHeader from "@/components/layouts/header/CustomHeader";
import CitySelector from "@/components/shared/CitySelector";
import { timeLabel } from "@/components/pages/_delivery/AttendanceEditDialog";
import {
  boardTotals, failureText, startDistance, stateLabel, stateVariant,
  type ShiftBoardReport, type ShiftBoardRow
} from "@/components/pages/_delivery/shift-board";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useIsCityAdmin } from "@/hooks/useIsMainAdmin";
import { useLocale } from "@/lib/i18n";
import { Link } from "@/lib/navigation";
import { useCityStore } from "@/store/cityStore";

export default function DriverShiftBoardPage() {
  const ar = useLocale() === "ar";
  const cityId = useCityStore((state) => state.selectedCityId);
  const isCityAdmin = useIsCityAdmin();
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["driverShiftBoard", cityId],
    queryFn: () => fetchHelper<ShiftBoardReport>({
      endPoint: ["driverAttendance", "shiftBoard"],
      params: { cityId: cityId ?? undefined }
    }),
    refetchInterval: 30_000,
    retry: false
  });

  const failure = data && data.success === false ? data : null;
  const report = data?.success ? data.data : null;
  const rows = report?.rows ?? [];
  const totals = boardTotals(rows);
  const labels = ar
    ? ["المندوب", "الوردية", "الحضور", "التسجيل", "التأخير", "بداية الوردية", "الحالة الآن"]
    : ["Driver", "Shift", "Attendance", "Checked in", "Late by", "Shift start", "State"];
  const summary = [
    [ar ? "لسه ما بدأش / في انتظار الحضور" : "Not started / awaiting check-in", totals.upcoming],
    [ar ? "حضر في الموعد" : "Checked in on time", totals.onTime],
    [ar ? "متأخر" : "Late", totals.late],
    [ar ? "فات التسجيل والوردية لسه مفتوحة" : "Missed check-in, shift still open", totals.missed],
    [ar ? "غايب النهاردة" : "Absent today", totals.absent]
  ] as const;

  const rowKey = (row: ShiftBoardRow) => `${row.scheduleId}-${row.shiftDate}`;

  return (
    <>
      <CustomHeader />
      <div className="space-y-4 px-3 pb-8 md:px-6">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-primary" />
                {ar ? "لوحة الورديات القادمة" : "Upcoming shift board"}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {ar
                  ? `مرتبة بالأقرب لبداية الوردية. بتراقب الورديات اللي بدأت أو هتبدأ خلال ${report?.horizonHours ?? 12} ساعة، وسماح ${report?.graceMinutes ?? 0} دقيقة قبل ما يتحسب متأخر.`
                  : `Sorted by how soon the shift starts. Covers shifts running now or starting within ${report?.horizonHours ?? 12} hours, with ${report?.graceMinutes ?? 0} minutes of grace before a driver counts as late.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isCityAdmin && <CitySelector onChange={() => void refetch()} />}
              <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                <RefreshCw className={`me-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                {ar ? "تحديث" : "Refresh"}
              </Button>
            </div>
          </CardHeader>
        </Card>
        {!failure && (
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {summary.map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-3">
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="text-xl font-semibold">{value}</div>
              </CardContent>
            </Card>
          ))}
        </div>
        )}
        <Card>
          <Table>
            <TableHeader>
              <TableRow>{labels.map((label) => <TableHead key={label} className="text-start">{label}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={labels.length} className="py-8 text-center text-muted-foreground">
                    {isLoading
                      ? (ar ? "جاري التحميل…" : "Loading…")
                      : failure
                        ? failureText(failure, ar)
                        : (ar ? "مفيش ورديات قريبة دلوقتي." : "No shifts are due right now.")}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={rowKey(row)}>
                  <TableCell>
                    <Button variant="link" className="h-auto px-0 text-start" asChild>
                      <Link href={`/delivery/${row.deliveryId}`}>{row.name}</Link>
                    </Button>
                    <div className="text-xs text-muted-foreground">#{row.deliveryId}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div dir="ltr">{timeLabel(row.startsAt, ar)} – {timeLabel(row.endsAt, ar)}</div>
                    <div className="text-xs text-muted-foreground">{row.shiftDate}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={stateVariant(row.state)}>{stateLabel(row.state, ar)}</Badge>
                    {row.connected && (
                      <div className="mt-1 text-xs text-muted-foreground">{ar ? "متصل الآن" : "Online now"}</div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{timeLabel(row.checkInAt, ar, true)}</TableCell>
                  <TableCell>{row.lateMinutes ? `${row.lateMinutes} ${ar ? "د" : "min"}` : "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{startDistance(row.minutesUntilStart, ar)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.state === "UPCOMING"
                      ? (ar ? "لسه ما بدأش، مش محسوب غايب" : "Not started yet, not counted absent")
                      : row.state === "MISSED"
                        ? (ar ? "فات وقت السماح والوردية لسه مفتوحة، لسه ممكن يسجّل" : "Past the grace time, shift still open, can still check in")
                      : row.state === "PENDING"
                        ? (ar ? "الوردية بدأت ومستني يسجّل حضوره" : "Shift started, waiting for check-in")
                        : row.state === "ABSENT"
                          ? (ar ? "ما سجّلش حضوره خالص" : "Never checked in")
                          : row.state === "LATE"
                            ? (ar ? `اتأخر ${row.lateMinutes} دقيقة` : `${row.lateMinutes} min late`)
                            : (ar ? "سجّل في الموعد" : "Checked in on time")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </>
  );
}
