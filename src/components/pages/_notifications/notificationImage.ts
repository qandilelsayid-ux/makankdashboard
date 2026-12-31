export const notificationImageTypes = "image/jpeg,image/png,image/webp";

export function notificationImageError(file: File, locale = "ar") {
  if (!notificationImageTypes.split(",").includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
    return locale === "ar"
      ? "اختر صورة JPG أو PNG أو WebP بحد أقصى 10 ميجابايت، أو احذف الصورة لإرسال النص فقط."
      : "Choose a JPG, PNG or WebP up to 10 MB, or remove the image to send text only.";
  }
  return "";
}

export function attachNotificationImage(body: FormData, file: File) {
  body.set("imageAttached", "true");
  body.set("image", file, file.name);
}
