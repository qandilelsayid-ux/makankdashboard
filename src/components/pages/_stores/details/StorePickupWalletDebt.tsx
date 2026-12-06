import { fetchHelper } from "@/api/fetch";
import { revalidatePathAction } from "@/api/global/revalidatePath";
import { PriceAmount } from "@/components/PriceAmount";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLocale, useTranslations } from "@/lib/i18n";
import { usePathname, useRouter } from "@/lib/navigation";
import { useState } from "react";
import { toast } from "sonner";

interface BranchWallet {
  id: number;
  name?: string | Record<string, string>;
  Wallet?: { currentBalance?: number } | null;
}

export function StorePickupWalletDebt({ storeId, branches }: { storeId: number; branches: BranchWallet[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [selected, setSelected] = useState<{ branchId: number; amount: number; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const debts = branches.map(branch => ({
    branchId: branch.id,
    name: typeof branch.name === "string" ? branch.name : branch.name?.[locale] || branch.name?.ar || String(branch.id),
    amount: -Math.round(Number(branch.Wallet?.currentBalance ?? 0) * 100) / 100
  })).filter(branch => branch.amount > 0);

  const confirm = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const response = await fetchHelper({
        endPoint: ["stores", storeId, "settlePickupWalletDebt"],
        method: "PATCH",
        body: { branchId: selected.branchId, amount: selected.amount }
      });
      if (!response.success) {
        toast.error(response.result?.message || t("pickupWalletPaymentError"));
        return;
      }
      setSelected(null);
      toast.success(t("pickupWalletPaymentRecorded"));
      await revalidatePathAction(pathname);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (!debts.length) return null;

  return (
    <Card>
      <CardHeader><CardTitle>{t("pickupWalletDebts")}</CardTitle></CardHeader>
      <CardContent className="divide-y">
        {debts.map(branch => (
          <div key={branch.branchId} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="font-medium">{branch.name}</span>
            <PriceAmount value={branch.amount} />
            <Button size="sm" variant="outline" onClick={() => setSelected(branch)}>{t("pickupWalletConfirmPayment")}</Button>
          </div>
        ))}
      </CardContent>
      <Dialog open={selected !== null} onOpenChange={open => { if (!open && !saving) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("pickupWalletConfirmPayment")}</DialogTitle>
            <DialogDescription>{t("pickupWalletConfirmPaymentDescription")}</DialogDescription>
          </DialogHeader>
          {selected && <p className="flex items-center justify-between gap-3"><strong>{selected.name}</strong><PriceAmount value={selected.amount} /></p>}
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setSelected(null)}>{t("cancel")}</Button>
            <Button disabled={saving} onClick={confirm}>{t("pickupWalletConfirmPayment")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
