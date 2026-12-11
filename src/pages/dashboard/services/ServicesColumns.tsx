import ActiveCol from "@/components/common/table/columns/Ative.column";
import DateCol from "@/components/common/table/columns/date.column";
import EntityInfoCell from "@/components/common/table/columns/entity-info-cell";
import IconHeader from "@/components/common/table/columns/icon-header";
import LocaleViewColumn from "@/components/common/table/columns/locale-view.column";
import TableStatusBadge from "@/components/common/table/tableHelperComponents/TableStatusBadge";
import { DefaultCustomerPrice, type DefaultCustomerPricing } from "@/components/pages/_services/DefaultCustomerPrice";
import { PriceAmount } from "@/components/PriceAmount";
import { type ColumnDef } from "@tanstack/react-table";
import ToggleStatus from "@/components/common/table/tableActions/ToggleStatus";

export default function ServicesColumns(): ColumnDef<Record<string, unknown>>[] {
  const columns = [
    {
      id: "serviceInfo",
      header: () => <IconHeader columnKey="Service" />,
      cell: ({ row }) => (
        <EntityInfoCell
          image={row.original.image as string | null | undefined}
          name={row.original.name?.en as string | null | undefined}
          email={row.original.name?.ar as string | null | undefined}
        />
      )
    },
    {
      accessorKey: "description",
      header: () => <IconHeader key="description" columnKey="Description" />,
      cell: ({ row }) => {
        const en = row.original.description?.en as string;
        const ar = row.original.description?.ar as string;
        return (
          <LocaleViewColumn value={{ en, ar }} />
        );
      }
    },
    {
      accessorKey: "durationMinutes",
      header: () => <IconHeader columnKey="DurationMinutes" />,
      cell: ({ getValue }) => <span>{getValue() as string}</span>
    },
    {
      accessorKey: "price",
      header: () => <IconHeader columnKey="restaurantPriceColumn" />,
      cell: ({ getValue }) => <PriceAmount value={getValue() as number} />
    },
    {
      id: "priceWithDefaultOptions",
      accessorFn: row => {
        const pricing = row.customerDefaultPricing as DefaultCustomerPricing | undefined;
        return pricing?.total ?? (row.restaurantPricing ? undefined : row.priceWithDefaultOptions);
      },
      header: () => <IconHeader columnKey="PriceWithDefaultOptions" />,
      cell: ({ row }) => {
        const product = row.original;
        return (
          <div className="font-medium">
            <DefaultCustomerPrice
              pricing={product.customerDefaultPricing as DefaultCustomerPricing | undefined}
              fallback={product.restaurantPricing ? null : product.priceWithDefaultOptions}
            />
          </div>
        );
      }
    },
    {
      accessorKey: "status",
      header: () => <IconHeader columnKey="Status" />,
      cell: ({ getValue }) => {
        const status = getValue() as string;
        return <TableStatusBadge status={status} />;
      }
    },
    {
      accessorKey: "totalOrders",
      header: () => <IconHeader columnKey="TotalOrders" />,
      cell: ({ row, getValue }) => {
        const count = (getValue() as number) ?? (row.original.soldCount as number) ?? 0;
        return (
          <span className="font-semibold text-sm px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60 inline-flex items-center gap-1">
            🔥 {count}
          </span>
        );
      }
    },
    {
      accessorKey: "totalAmountSold",
      header: () => <IconHeader columnKey="TotalAmountSold" />,
      cell: ({ getValue }) => <PriceAmount value={getValue() as number} />
    },
    {
      accessorKey: "rating",
      header: () => <IconHeader columnKey="Rating" />,
      cell: ({ getValue }) => <span>{getValue() as string}</span>
    },
    {
      accessorKey: "review",
      header: () => <IconHeader columnKey="Review" />,
      cell: ({ getValue }) => <span>{getValue() as string}</span>
    },
    {
      accessorKey: "bestRated",
      header: () => <IconHeader columnKey="BestRated" />,
      cell: ({ getValue }) => <ActiveCol value={getValue() as boolean} />
    },
    {
      accessorKey: "mostSeller",
      header: () => <IconHeader columnKey="MostSeller" />,
      cell: ({ getValue }) => <ActiveCol value={getValue() as boolean} />
    },
    {
      accessorKey: "available",
      header: () => <IconHeader columnKey="available" />,
      cell: ({ row }) => (
        <ToggleStatus
          id={row.original.id as string | number}
          body={{
            available: !row.original.available as boolean
          }}
          isActive={row.original.available as boolean}
          endpoint={["services"]}
        />
      )
    },
    {
      // "موقوف مؤقتًا": hidden until reopened (one product or all at once).
      id: "paused",
      header: () => <IconHeader columnKey="pausedTemporarily" />,
      cell: ({ row }) => (
        <ToggleStatus
          id={row.original.id as string | number}
          body={{ paused: !row.original.pausedAt }}
          isActive={Boolean(row.original.pausedAt)}
          endpoint={["services"]}
        />
      )
    },
    {
      accessorKey: "createdAt",
      header: () => <IconHeader columnKey="CreatedAt" />,
      cell: ({ getValue }) => {
        return <DateCol date={getValue()} />;
      }
    },
    {
      accessorKey: "Store.name",
      header: () => <IconHeader columnKey="Store > Name" />,
      cell: ({ row }) => {
        const value = row.original.Store?.name;
        return <LocaleViewColumn value={value} />;
      }
    }
  ];

  return columns;
}
