import CustomHeader from "@/components/layouts/header/CustomHeader";
import { useIsMainAdmin } from "@/hooks/useIsMainAdmin";
import StorePricingAnnouncementsManager from "@/components/pages/_stores/pricing-announcements/StorePricingAnnouncementsManager";

export default function PricingAnnouncementsPage() {
  const isMainAdmin = useIsMainAdmin();
  if (!isMainAdmin) return null;

  return (
    <>
      <CustomHeader />
      <StorePricingAnnouncementsManager />
    </>
  );
}
