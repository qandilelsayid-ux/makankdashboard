export const circleImageTypes = ["image/jpeg", "image/png", "image/webp"];
const maxBytes = 5 * 1024 * 1024;

export function circleImageError(file: File, isAr: boolean) {
  if (!file.size || !circleImageTypes.includes(file.type)) {
    return isAr ? "اختار صورة بصيغة JPG أو PNG أو WebP" : "Choose a JPG, PNG or WebP image";
  }
  if (file.size > maxBytes) {
    return isAr ? "حجم الصورة لازم يكون ٥ ميجابايت أو أقل" : "Choose an image up to 5 MB";
  }
  return null;
}

export function circleImageForm(cityId: number, circle: object, file: File) {
  const form = new FormData();
  form.append("cityId", String(cityId));
  form.append("circle", JSON.stringify({ ...circle, image: "" }));
  form.append("image", file);
  return form;
}
