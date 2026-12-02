import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiClient } from "@/lib/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { toast } from "sonner";

const services = [
  { key: "mart", ar: "مكانك مارت", en: "Makanak Mart" },
  { key: "kiosk", ar: "كشك مكانك", en: "Makanak Kiosk" },
  { key: "shipping", ar: "شحن مدن وقرى", en: "Cities & Villages Shipping" },
  { key: "bookings", ar: "الحجوزات", en: "Bookings" },
  { key: "special", ar: "الخدمات الخاصة", en: "Special Services" },
] as const;

type Service = (typeof services)[number]["key"];
type City = { id: number; name: string | { ar?: string; en?: string } };
type Status = { cityId: number; disabledHomeServices: Service[] };

function statusKey(cityId: number | undefined) {
  return ["city-home-services", cityId];
}

export default function CityHomeServices({
  locale,
  onlyCityId,
}: {
  locale: string;
  onlyCityId?: number;
}) {
  const ar = locale === "ar";
  const fieldId = useId();
  const [selectedCityId, setSelectedCityId] = useState<number>();
  const queryClient = useQueryClient();
  const cities = useQuery({
    queryKey: ["home-services-cities", onlyCityId],
    queryFn: async () => {
      let managedCityId = onlyCityId;
      if (!managedCityId) {
        const profile = (await apiClient.get("/api/users/me")).data.data;
        managedCityId = Number((profile?.user ?? profile)?.managedCityId) || undefined;
      }
      if (managedCityId) {
        const response = await apiClient.get("/api/cities/" + managedCityId);
        return { managedCityId, items: [response.data.data] as City[] };
      }
      const response = await apiClient.get("/api/cities", { params: { limit: 1000 } });
      const data = response.data.data;
      return { managedCityId, items: (Array.isArray(data) ? data : data?.data ?? []) as City[] };
    },
  });
  const cityId = cities.data?.managedCityId ?? selectedCityId;
  const status = useQuery({
    queryKey: statusKey(cityId),
    enabled: !!cityId,
    queryFn: async () => {
      const response = await apiClient.get("/api/settings/home-services", { params: { cityId } });
      const data = response.data.data as Status;
      if (data.cityId !== cityId) throw new Error("City mismatch");
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (change: { cityId: number; service: Service; enabled: boolean }) => {
      const response = await apiClient.patch("/api/settings/home-services", change);
      const data = response.data.data as Status;
      if (data.cityId !== change.cityId) throw new Error("City mismatch");
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(statusKey(data.cityId), data);
      queryClient.invalidateQueries({ queryKey: statusKey(data.cityId) });
      toast.success(ar ? "تم تحديث حالة الخدمة" : "Service updated");
    },
    onError: () => toast.error(ar ? "تعذّر تحديث الخدمة" : "Could not update the service"),
  });
  const currentStatus = status.data;

  if (cities.isPending) {
    return <p role="status" className="text-sm text-muted-foreground">{ar ? "جاري تحميل المدن…" : "Loading cities…"}</p>;
  }
  if (cities.isError) {
    return <Button variant="outline" onClick={() => cities.refetch()}>{ar ? "إعادة تحميل المدن" : "Retry loading cities"}</Button>;
  }

  return (
    <div className="space-y-4">
      <div className="grid max-w-sm gap-2">
        <Label htmlFor={fieldId}>{ar ? "المدينة" : "City"}</Label>
        <select
          id={fieldId}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={cityId ?? ""}
          disabled={!!cities.data?.managedCityId}
          onChange={(event) => setSelectedCityId(Number(event.target.value) || undefined)}
        >
          <option value="">{ar ? "اختار المدينة" : "Choose a city"}</option>
          {cities.data?.items.map(({ id, name }) => (
            <option key={id} value={id}>
              {typeof name === "string" ? name : name?.[ar ? "ar" : "en"] || name?.ar || name?.en || "#" + id}
            </option>
          ))}
        </select>
      </div>
      {cityId && status.isPending && (
        <p role="status" className="text-sm text-muted-foreground">{ar ? "جاري تحميل الخدمات…" : "Loading services…"}</p>
      )}
      {status.isError && (
        <Button variant="outline" onClick={() => status.refetch()}>{ar ? "تعذّر تحميل الخدمات. حاول تاني" : "Could not load services. Try again"}</Button>
      )}
      {cityId && currentStatus && (
        <div className="divide-y rounded-lg border">
          {services.map((service) => {
            const enabled = !currentStatus.disabledHomeServices.includes(service.key);
            const id = fieldId + "-" + service.key;
            return (
              <div key={service.key} className="flex items-center justify-between gap-3 px-4 py-3">
                <Label htmlFor={id}>{ar ? service.ar : service.en}</Label>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">
                    {enabled ? (ar ? "مفتوحة" : "Open") : (ar ? "مقفولة" : "Closed")}
                  </span>
                  <Switch
                    id={id}
                    checked={enabled}
                    disabled={save.isPending}
                    onCheckedChange={(value) => save.mutate({ cityId, service: service.key, enabled: value })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
