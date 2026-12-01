"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLocale, useTranslations } from "@/lib/i18n";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { isOk, loc, paginationOf, rowsOf } from "./booking-utils";

export default function BookingReviewsClient() {
  const t = useTranslations();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [placeId, setPlaceId] = useState("");
  const [page, setPage] = useState(1);

  const places = useQuery({
    queryKey: ["bookingPlacesPick"],
    queryFn: () => fetchHelper({ endPoint: ["bookingPlaces"], params: { limit: 100 }, isLocalized: false })
  });
  const reviews = useQuery({
    queryKey: ["booking", "reviews", placeId, page],
    enabled: !!placeId,
    queryFn: () => fetchHelper({
      endPoint: ["bookingReviews", "bookingReviewPlaces", Number(placeId)],
      params: { page, limit: 20 },
      isLocalized: false,
    })
  });
  const pagination = paginationOf(reviews.data);

  const toggle = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "hide" | "show" }) =>
      fetchHelper({ endPoint: ["bookingReviews", id, action === "hide" ? ("bookingReviewHide" as any) : ("bookingReviewShow" as any)], method: "PATCH", isLocalized: false }),
    onSuccess: res => {
      if (isOk(res)) {
        toast.success(t("Saved successfully"));
        queryClient.invalidateQueries({ queryKey: ["booking", "reviews"] });
      } else toast.error((res as any)?.message || t("Something went wrong"));
    }
  });

  return (
    <Card>
      <CardHeader><CardTitle>{t("Booking Reviews")}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="max-w-sm space-y-1">
          <label className="text-xs text-muted-foreground">{t("Place")}</label>
          <Select value={placeId} onValueChange={(id) => { setPlaceId(id); setPage(1); }}>
            <SelectTrigger><SelectValue placeholder="-" /></SelectTrigger>
            <SelectContent>
              {rowsOf(places.data).map((p: any) => (
                <SelectItem key={p.id} value={String(p.id)}>{loc(p.name, locale)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!placeId ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("Choose a filter to see the list")}</p>
        ) : reviews.isLoading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("Loading")}</p>
        ) : !isOk(reviews.data) ? (
          <p className="py-6 text-center text-sm text-destructive">{reviews.data?.message || t("Something went wrong")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow><TableHead>{t("Customer")}</TableHead><TableHead>{t("Rating")}</TableHead><TableHead>{t("Comment")}</TableHead><TableHead /></TableRow>
            </TableHeader>
            <TableBody>
              {rowsOf(reviews.data).length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">{t("No data")}</TableCell></TableRow>}
              {rowsOf(reviews.data).map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell>{r.User?.name ?? r.userName ?? `#${r.userId}`}</TableCell>
                  <TableCell>{"★".repeat(r.rating ?? 0)}</TableCell>
                  <TableCell>{r.comment ?? "-"}</TableCell>
                  <TableCell className="space-x-1 text-end">
                    {r.isHidden ? (
                      <Button size="sm" variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: r.id, action: "show" })}>{t("Show")}</Button>
                    ) : (
                      <Button size="sm" variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: r.id, action: "hide" })}>{t("Hide")}</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>{t("Previous")}</Button>
            <span className="text-sm text-muted-foreground">{page} / {pagination.totalPages}</span>
            <Button variant="outline" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>{t("Next")}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
