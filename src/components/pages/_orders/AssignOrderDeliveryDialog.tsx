import { fetchHelper } from "@/api/fetch";
import { revalidatePathAction } from "@/api/global/revalidatePath";
import AssignmentDriverSelect from "./AssignmentDriverSelect";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { useTranslations } from "@/lib/i18n";
import { usePathname, useRouter } from "@/lib/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { useMemo, useState } from "react";
import { toast } from "sonner";

type AssignOrderDeliveryDialogProps = {
  orderId: number;
  triggerLabel?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerSize?: ButtonProps["size"];
  triggerClassName?: string;
  disabled?: boolean;
};

export default function AssignOrderDeliveryDialog({
  orderId,
  triggerLabel,
  triggerVariant = "outline",
  triggerSize = "sm",
  triggerClassName,
  disabled
}: AssignOrderDeliveryDialogProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const defaultLabel = useMemo(() => t("Assign delivery"), [t]);
  const [open, setOpen] = useState(false);
  const [deliveryId, setDeliveryId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAssign = async () => {
    if (!deliveryId) {
      toast.error(t("Please select a delivery"));
      return;
    }

    try {
      setIsSubmitting(true);
      const response = await fetchHelper({
        endPoint: ["orders", "assign"],
        method: "PATCH",
        body: {
          specialistId: Number(deliveryId),
          orderIds: [Number(orderId)]
        }
      });

      if (!response?.success) {
        throw response;
      }

      const failedAssignments = response?.data?.failed ?? [];
      const succeededAssignments = response?.data?.succeeded ?? [];

      if (failedAssignments.length > 0 && succeededAssignments.length === 0) {
        toast.error(failedAssignments[0]?.reason || t("Failed to assign delivery"));
        return;
      }

      toast.success(t("Assignment offer sent"));
      setOpen(false);
      setDeliveryId("");
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      await queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      await revalidatePathAction(pathname);
      router.refresh();
    } catch (error: any) {
      toast.error(error?.result?.message || error?.message || t("Failed to assign delivery"));
    } finally {
      setIsSubmitting(false);
    }
  };



  return (
    <Dialog open={open} onOpenChange={next => {
      setOpen(next);
      if (!next) setDeliveryId("");
    }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={triggerVariant}
          size={triggerSize}
          className={triggerClassName}
          disabled={disabled}
        >
          {triggerLabel ? t(triggerLabel) : defaultLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] overflow-visible">
        <DialogHeader>
          <DialogTitle>{t("Assign delivery")}</DialogTitle>
          <DialogDescription>{t("Select a delivery for this order")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <div className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              {t("Delivery")}
            </div>
            <AssignmentDriverSelect orderIds={String(orderId)} value={deliveryId} onChange={setDeliveryId} />
          </div>
        </div>
        <DialogFooter className="flex gap-2 justify-end">
          <Button type="button" variant="secondary" onClick={() => {
            setOpen(false);
            setDeliveryId("");
          }}>
            {t("Cancel")}
          </Button>
          <Button type="button" onClick={handleAssign} isLoading={isSubmitting} disabled={!deliveryId}>
            {t("Assign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
