import { fetchHelper } from "@/api/fetch";
import { useQuery } from "@tanstack/react-query";

/**
 * True for the main admin (the seeded default Admin role). Custom dashboard
 * roles never see coupons, commission / discounts / prices & offers, or
 * invoice editing — the API refuses them anyway; this only hides the buttons.
 */
export function useIsMainAdmin(): boolean {
  const { data } = useQuery({
    queryKey: ["profile"],
    queryFn: () => fetchHelper({ endPoint: ["profile"] }),
    staleTime: 60_000,
    retry: false
  });
  const profile: any = (data as any)?.data?.user ?? (data as any)?.data ?? null;
  const isAdmin = profile?.roleKey === "Admin" || profile?.Role?.roleKey === "Admin";
  return !!isAdmin && (profile?.Role?.default === true || profile?.default === true);
}
