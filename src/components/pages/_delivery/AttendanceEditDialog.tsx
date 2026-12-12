import { useState } from "react";
import { toast } from "sonner";
import { fetchHelper } from "@/api/fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type Arrival = "PENDING" | "ON_TIME" | "LATE" | "ABSENT";
export type Departure = "PENDING" | "NORMAL" | "EARLY" | "UNRECORDED";
export type AttendanceRow = {
  id: number;
  deliveryId: number;
  name: string;
  shiftDate: string;
  startsAt: string;
  endsAt: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  lastActiveAt: string | null;
  lastOpenedAt: string | null;
  lastBackgroundAt: string | null;
  lastSignOutAt: string | null;
  arrivalStatus: Arrival;
  departureStatus: Departure;
  lateMinutes: number;
  connected: boolean;
  lastEdit: { adminId: number; reason: string; at: string } | null;
};

export const arrivalLabel = (status: Arrival, ar: boolean) => ({
  PENDING: ar ? "في انتظار الحضور" : "Awaiting attendance",
  ON_TIME: ar ? "ملتزم" : "On time",
  LATE: ar ? "متأخر" : "Late",
  ABSENT: ar ? "غائب" : "Absent"
})[status];

export const departureLabel = (status: Departure, ar: boolean) => ({
  PENDING: ar ? "في انتظار الانصراف" : "Awaiting departure",
  NORMAL: ar ? "طبيعي" : "Normal",
  EARLY: ar ? "مبكر" : "Early",
  UNRECORDED: ar ? "غير مسجل" : "Unrecorded"
})[status];

export const timeLabel = (value: string | null, ar: boolean, withSeconds = false) => value
  ? new Intl.DateTimeFormat(ar ? "ar-EG" : "en-GB", {
      timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hour12: false,
      second: withSeconds ? "2-digit" : undefined
    }).format(new Date(value))
  : "—";

function cairoInput(value: string | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((piece) => piece.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

export function AttendanceEditDialog({ row, ar, onClose, onSave }: {
  row: AttendanceRow;
  ar: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const [arrival, setArrival] = useState<Arrival>(row.arrivalStatus === "PENDING" ? "ON_TIME" : row.arrivalStatus);
  const [departure, setDeparture] = useState<Departure>(row.departureStatus === "PENDING" ? "UNRECORDED" : row.departureStatus);
  const [checkInAt, setCheckIn] = useState(cairoInput(row.checkInAt ?? row.startsAt));
  const [checkOutAt, setCheckOut] = useState(cairoInput(row.checkOutAt ?? row.endsAt));
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !reason.trim()) return;
    setSaving(true);
    try {
      const result = await fetchHelper({
        endPoint: ["driverAttendance", row.id],
        method: "PATCH",
        body: {
          arrivalStatus: arrival,
          departureStatus: arrival === "ABSENT" ? "UNRECORDED" : departure,
          checkInAt: arrival === "ABSENT" ? null : checkInAt,
          checkOutAt: arrival === "ABSENT" || departure === "UNRECORDED" ? null : checkOutAt,
          reason: reason.trim()
        }
      });
      if (!result.success) return;
      toast.success(ar ? "اتحفظ تعديل الشيفت" : "Attendance correction saved");
      onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ar ? "تعديل سجل الشيفت" : "Correct shift attendance"}</DialogTitle>
        </DialogHeader>
        <form className="space-y-4" onSubmit={save}>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">{row.name}</span>
            <Badge variant="outline">{row.shiftDate}</Badge>
            <span>{timeLabel(row.startsAt, ar)} – {timeLabel(row.endsAt, ar)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>{ar ? "حالة الحضور" : "Arrival status"}</Label>
              <Select value={arrival} onValueChange={(value) => setArrival(value as Arrival)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["ON_TIME", "LATE", "ABSENT"] as const).map((item) => (
                    <SelectItem key={item} value={item}>{arrivalLabel(item, ar)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {arrival !== "ABSENT" && (
              <div className="space-y-1">
                <Label htmlFor="attendance-in">{ar ? "وقت الحضور بتوقيت مصر" : "Check-in, Cairo time"}</Label>
                <Input id="attendance-in" type="datetime-local" value={checkInAt} required onChange={(event) => setCheckIn(event.target.value)} />
              </div>
            )}
          </div>
          {arrival !== "ABSENT" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{ar ? "حالة الانصراف" : "Departure status"}</Label>
                <Select value={departure} onValueChange={(value) => setDeparture(value as Departure)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["NORMAL", "EARLY", "UNRECORDED"] as const).map((item) => (
                      <SelectItem key={item} value={item}>{departureLabel(item, ar)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {departure !== "UNRECORDED" && (
                <div className="space-y-1">
                  <Label htmlFor="attendance-out">{ar ? "وقت الانصراف بتوقيت مصر" : "Check-out, Cairo time"}</Label>
                  <Input id="attendance-out" type="datetime-local" value={checkOutAt} required onChange={(event) => setCheckOut(event.target.value)} />
                </div>
              )}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="attendance-reason">{ar ? "سبب التعديل" : "Reason for correction"}</Label>
            <Textarea id="attendance-reason" value={reason} onChange={(event) => setReason(event.target.value)} required maxLength={500} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving || !reason.trim()}>{ar ? "حفظ التعديل" : "Save correction"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
