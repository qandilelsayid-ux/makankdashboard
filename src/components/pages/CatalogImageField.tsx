import { fetchHelper } from "@/api/fetch";
import { Input } from "@/components/ui/input";
import { resolveDashboardImageUrl } from "@/pages/dashboard/home-builder/homeBuilderUtils";
import { useState } from "react";
import { toast } from "sonner";

export default function CatalogImageField({
  catalog,
  label,
  value,
  onChange,
  onUploadingChange,
  showThumbnail = true,
}: {
  catalog: "mart" | "kiosk" | "governorate-shipping";
  label: string;
  value: string;
  onChange: (path: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  showThumbnail?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const preview = resolveDashboardImageUrl(value);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      toast.error("اختار صورة حجمها لحد ٥ ميجا");
      return;
    }
    setUploading(true);
    onUploadingChange?.(true);
    try {
      const body = new FormData();
      body.append("image", file);
      const res = await fetchHelper<{ image: string }>({
        endPoint: catalog === "governorate-shipping"
          ? ["governorateShipping", "govShippingAdmin", "govShippingUpload"]
          : `${catalog}/admin/upload` as any,
        method: "POST",
        body,
      });
      if (res.success && res.data?.image) onChange(res.data.image);
      else toast.error(res.message || "تعذّر رفع الصورة");
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-xs font-bold">{label}</label>
      <div className="flex flex-wrap items-center gap-3">
        {showThumbnail && preview && <img src={preview} alt="" className="h-20 w-20 rounded-lg border object-cover" />}
        <label className="inline-flex cursor-pointer rounded-md border px-3 py-2 text-xs font-semibold">
          {uploading ? "جاري الرفع…" : value ? "تغيير الصورة" : "رفع صورة"}
          <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={handleFile} />
        </label>
        {value && <button type="button" className="text-xs text-destructive" disabled={uploading} onClick={() => onChange("")}>إزالة الصورة</button>}
      </div>
      <Input dir="ltr" value={value} disabled={uploading} onChange={(event) => onChange(event.target.value)}
        aria-label={label} placeholder="https://…" />
    </div>
  );
}
