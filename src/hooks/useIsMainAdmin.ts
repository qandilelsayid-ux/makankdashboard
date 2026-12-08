import { fetchHelper } from "@/api/fetch";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";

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

/**
 * True for a city admin (dashboard user with managedCityId). He sees coupons
 * and the commission / prices & offers of his own city's stores only — the
 * API scopes every such request to his city.
 */
export function useIsCityAdmin(): boolean {
  const { data } = useQuery({
    queryKey: ["usersMe"],
    queryFn: () => apiClient.get("/api/users/me").then((r) => r?.data).catch(() => null),
    staleTime: 60_000,
    retry: false
  });
  const me: any = (data as any)?.data?.user ?? (data as any)?.data ?? null;
  return Number(me?.managedCityId) > 0;
}
