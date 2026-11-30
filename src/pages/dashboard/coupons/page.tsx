import CustomHeader from "@/components/layouts/header/CustomHeader";
import getPermissions from "@/api/permissions";
import CouponsHub from "@/components/pages/_coupons/hub/CouponsHub";

export default async function page(): Promise<JSX.Element> {
  const permissions = await getPermissions();
  const permission = permissions?.["Coupons"];

  return (
    <>
      <CustomHeader />
      <CouponsHub
        canCreate={Boolean(permission?.post)}
        canEdit={Boolean(permission?.patch || permission?.put)}
        canDelete={Boolean(permission?.delete)}
      />
    </>
  );
}
