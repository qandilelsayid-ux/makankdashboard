import CustomHeader from "@/components/layouts/header/CustomHeader";
import CouponWizard from "@/components/pages/_coupons/wizard/CouponWizard";

export default async function Page(): Promise<JSX.Element> {
  return (
    <>
      <CustomHeader />
      <CouponWizard />
    </>
  );
}
