import SelectPaginated from "@/components/common/Inputs/select/SelectPaginatedInput";
import { useTranslations } from "@/lib/i18n";
import type { endpointType } from "@/utils/endpoints";
import { useMemo } from "react";

const driversEndpoint: endpointType = ["assignDrivers"];

export function canManuallyAssignOrder(status?: string, type?: string, driverId?: number | null) {
  return driverId == null &&
    ["PENDING", "PREPARING", "READY_PICKUP"].includes(status ?? "") &&
    type !== "PICKUP" && type !== "DINE_IN";
}

export default function AssignmentDriverSelect({
  orderIds, value, onChange, disabled
}: {
  orderIds: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations();
  const filters = useMemo(() => [
    { key: "orderIds", value: orderIds },
    { key: "includeAvailability", value: "1" },
  ], [orderIds]);

  return (
    <SelectPaginated
      key={orderIds}
      apiUrl={driversEndpoint}
      name="assignmentDriverId"
      value={value}
      onChange={value => onChange(String(value))}
      placeholder={t("Select delivery")}
      searchFilters={filters}
      disabled={disabled}
    />
  );
}
