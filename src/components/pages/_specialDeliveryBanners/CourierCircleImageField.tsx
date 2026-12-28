import { Button } from "@/components/ui/button";
import { resolveDashboardImageUrl } from "@/pages/dashboard/home-builder/homeBuilderUtils";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { circleImageError, circleImageTypes } from "./courierCircleImage";

export function CourierCircleImageField({ isAr, image, file, disabled, onChange }: {
  isAr: boolean;
  image: string;
  file: File | null;
  disabled: boolean;
  onChange: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState("");
  const [broken, setBroken] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const src = file ? preview : resolveDashboardImageUrl(image);
  const hasImage = !!(file || image);

  return (
    <div className="flex items-center gap-4 rounded-xl border p-4 md:col-span-2">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted">
        {src && src !== broken ? (
          <img src={src} alt={isAr ? "معاينة صورة الدايرة" : "Circle preview"}
            className="h-full w-full object-cover" onError={() => setBroken(src)} />
        ) : <ImagePlus className="h-6 w-6 text-muted-foreground" aria-hidden />}
      </div>
      <div className="min-w-0 space-y-2">
        <p className="text-sm font-medium">{isAr ? "صورة الدايرة (اختياري)" : "Circle image (optional)"}</p>
        <input type="file" hidden ref={input} disabled={disabled} accept={circleImageTypes.join(",")}
          onChange={(event) => {
            const chosen = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!chosen) return;
            const error = circleImageError(chosen, isAr);
            if (error) return toast.error(error);
            onChange(chosen);
          }} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden />
            {hasImage ? (isAr ? "تغيير الصورة" : "Change image") : (isAr ? "اختيار صورة من الجهاز" : "Choose image")}
          </Button>
          {hasImage && (
            <Button type="button" variant="ghost" size="sm" className="text-destructive"
              disabled={disabled} onClick={() => onChange(null)}>
              <Trash2 className="h-4 w-4" aria-hidden />
              {isAr ? "إزالة الصورة" : "Remove image"}
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {isAr ? "JPG أو PNG أو WebP بحد أقصى ٥ ميجابايت. يفضّل صورة مربعة." : "JPG, PNG or WebP up to 5 MB. A square image works best."}
        </p>
        {src && src === broken && <p role="alert" className="text-xs text-destructive">
          {isAr ? "تعذّر عرض الصورة. جرّب اختيار صورة أخرى." : "Preview unavailable. Try another image."}
        </p>}
      </div>
    </div>
  );
}
