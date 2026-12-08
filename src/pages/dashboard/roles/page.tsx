import CustomHeader from "@/components/layouts/header/CustomHeader";
import TableWithQuery from "@/components/common/table/TableWithQuery";
import getPermissions from "@/api/permissions";
import { getTranslations } from "@/lib/i18n";
import RolesColumns from './RolesColumns';
import { DashboardRolePresets } from "@/components/pages/_roles/DashboardRolePresets";

export default async function page({ searchParams }: { searchParams: SearchParams }): Promise<JSX.Element> {
  const t = await getTranslations();
  const permissions = await getPermissions();
  const permission = permissions?.["Roles"];

  return (
    <>
      <CustomHeader />
      <DashboardRolePresets canCreate={!!permission?.post} />
      <TableWithQuery
        endPoint={["roles"]}
        columns={RolesColumns}
        hideCreateNew={!permission?.post}
        cardHeader={t("Roles")}
        tableActions={{
          onEdit: permission?.put || permission?.patch,
          onDelete: permission?.delete ? ["role"] : undefined,
          //onInfo: true,
        }}
        filters={[]}
      />
    </>
  );
}
