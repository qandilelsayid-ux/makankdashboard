import useFormErrorLang from "@/components/common/Form/hooks/useFormErrorLang";
import { extractFormDefaultInputs } from "@/utils/extractFormDefaultInputs";
import { extractFormNameInputs } from "@/utils/extractFormNameInputs";
import { useFormAction } from "@/utils/FormActions";
import { getEnv } from "@/lib/env";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "@/lib/i18n";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  choiceGroupsToForm,
  choiceGroupsToPayload,
  validateChoiceGroupsForm,
  type ChoiceGroupForm
} from "./ChoiceGroupsEditor";
import { ServicesInputs } from "./services.inputs";
import { ServicesSchema, type ServicesType } from "./services.schema";

export default function useServicesLogic({ data, hideStoreInput }: { data?: ServicesType; hideStoreInput?: boolean }) {
  const t = useTranslations();
  const isAr = useLocale() === "ar";
  const formAction = useFormAction();
  const inputs = ServicesInputs({
    storeId: data?.storeId as number ?? null,
    hideStore: hideStoreInput
  });
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ServicesType>({
    mode: "onSubmit",
    resolver: zodResolver(ServicesSchema(t)),
    defaultValues: {
      ...extractFormDefaultInputs(inputs, data),
      priceBeforeDiscount: data ? (data.priceAfterDiscount ? data.price : "") : undefined,
      priceAfterDiscount: data ? (data.priceAfterDiscount ? data.priceAfterDiscount : data.price) : undefined,
      available: data?.available !== undefined ? String(data.available) : "true",
      status: data?.status || "ACTIVE",
      Sizes: data?.Sizes?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount);
        return {
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          priceBeforeDiscount: hasDiscount ? item.price : "",
          priceAfterDiscount: hasDiscount ? item.priceAfterDiscount : item.price,
          isDefault: item.isDefault !== undefined ? String(item.isDefault) : "false"
        };
      }),
      Addons: data?.Addons?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount);
        return {
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          priceBeforeDiscount: hasDiscount ? item.price : "",
          priceAfterDiscount: hasDiscount ? item.priceAfterDiscount : item.price
        };
      }),
      ChoiceGroups: choiceGroupsToForm((data as any)?.ChoiceGroups),
      storeId: (data?.Store as any)?.id
    } as ServicesType
  });

  const onSubmit = async (formData: ServicesType) => {
    const choiceGroups = (formData.ChoiceGroups ?? []) as ChoiceGroupForm[];
    const choiceError = validateChoiceGroupsForm(choiceGroups, t);
    if (choiceError) {
      toast.error(choiceError);
      return;
    }
    // Send choice groups only when this form actually loaded them (an edit whose
    // product came back without ChoiceGroups must not wipe them), and on create
    // only when there are some.
    const isEdit = Boolean((data as any)?.id);
    const choicePayload = choiceGroupsToPayload(choiceGroups);
    const sendChoices = isEdit ? Array.isArray((data as any)?.ChoiceGroups) : choicePayload.length > 0;

    let finalImage = formData.image;
    if (formData.storeId == null) {
      formData.storeId = data?.storeId as number;
    }
    delete formData.Store;
    
    if (!(data as any)?.id) {
      const hasImage =
        formData.image &&
        (formData.image instanceof File ||
          formData.image instanceof Blob ||
          (Array.isArray(formData.image) && formData.image.length > 0) ||
          (typeof formData.image === "string" && formData.image.trim() !== ""));

      if (!hasImage) {
        try {
          const response = await fetch("/logo.png");
          if (response.ok) {
            const blob = await response.blob();
            finalImage = new File([blob], "logo.png", { type: "image/png" });
          }
        } catch (error) {
          console.error("Failed to fetch default logo.png:", error);
        }
      }
    }

    const hasGlobalDiscount = Boolean(formData.priceBeforeDiscount && Number(formData.priceBeforeDiscount) > 0);

    const formattedData = {
      ...formData,
      image: finalImage,
      price: hasGlobalDiscount ? Number(formData.priceBeforeDiscount) : Number(formData.priceAfterDiscount),
      priceAfterDiscount: hasGlobalDiscount ? Number(formData.priceAfterDiscount) : undefined,
      available: formData.available === "true" || formData.available === true,
      Sizes: JSON.stringify(
        formData.Sizes?.map(item => {
          const hasDiscount = Boolean(item.priceBeforeDiscount && Number(item.priceBeforeDiscount) > 0);
          const finalPrice = hasDiscount ? Number(item.priceBeforeDiscount) : Number(item.priceAfterDiscount);
          const finalDiscount = hasDiscount ? Number(item.priceAfterDiscount) : undefined;
          return {
            name: {
              ar: item.nameAr,
              en: item.nameEn
            },
            price: finalPrice,
            priceAfterDiscount: finalDiscount,
            isDefault: item.isDefault === "true" || item.isDefault === true
          };
        })
      ),
      Addons: JSON.stringify(
        formData.Addons?.map(item => {
          const hasDiscount = Boolean(item.priceBeforeDiscount && Number(item.priceBeforeDiscount) > 0);
          const finalPrice = hasDiscount ? Number(item.priceBeforeDiscount) : Number(item.priceAfterDiscount);
          const finalDiscount = hasDiscount ? Number(item.priceAfterDiscount) : undefined;
          return {
            name: {
              ar: item.nameAr,
              en: item.nameEn
            },
            price: finalPrice,
            priceAfterDiscount: finalDiscount
          };
        })
      ),
      ChoiceGroups: sendChoices ? JSON.stringify(choicePayload) : undefined
    };

    delete (formattedData as any).priceBeforeDiscount;

    // Raising a product's price by hand to "make an offer" (raise 10%, then
    // discount it) saved the inflated price as the restaurant's real price, and
    // removing the offer later left the customer paying it. Make the admin say
    // it on purpose, and point to commission/discount instead.
    const oldPrice = Number((data as any)?.price);
    const newPrice = Number(formattedData.price);
    if (isEdit && oldPrice > 0 && newPrice > oldPrice) {
      const pct = Math.round((newPrice / oldPrice - 1) * 1000) / 10;
      const ok = window.confirm(
        isAr
          ? `انت بتزوّد سعر المطعم للمنتج ده من ${oldPrice} لـ ${newPrice} (+${pct}%).\n\n` +
              `السعر ده هيتسجّل على إنه سعر المطعم الحقيقي. لو قصدك تعمل عرض أو تاخد عمولة، متزوّدش السعر: ` +
              `استخدم "الأسعار والعروض" في صفحة المتجر، عشان لما العرض يتشال السعر يرجع زي المنيو.\n\n` +
              `المطعم فعلاً غلّى سعره؟ كمّل.`
          : `You are raising the restaurant's price of this product from ${oldPrice} to ${newPrice} (+${pct}%).\n\n` +
              `This is saved as the restaurant's real price. To make an offer or take a commission, don't raise the price: ` +
              `use "Prices & offers" on the store page.\n\nDid the restaurant really raise its price? Continue.`
      );
      if (!ok) return;
    }

    const payload = extractFormNameInputs({ inputs, data: formattedData });
    if (isEdit && !hasGlobalDiscount) {
      if (payload instanceof FormData) payload.set("priceAfterDiscount", "");
      else payload.priceAfterDiscount = null;
    }
    await formAction({
      data,
      formData: payload,
      endpoint: ["services"],
      t,
      customReset: () => {
        reset({
          nameAr: "",
          nameEn: "",
          descriptionAr: "",
          descriptionEn: "",
          image: undefined,
          durationMinutes: "",
          priceBeforeDiscount: "",
          priceAfterDiscount: "",
          status: "",
          available: "true",
          storeId: hideStoreInput ? data?.storeId : undefined,
          categoryId: undefined,
          Sizes: [],
          Addons: [],
          ChoiceGroups: []
        } as any);
        sizesReplace([]);
        addonsReplace([]);
      }
    });
  };

  const formSubmit = handleSubmit(onSubmit);
  const { lang } = useFormErrorLang({
    errors,
    name: ["name", "description"]
  });
  const {
    fields: sizesFields,
    append: sizesAppend,
    remove: sizesRemove,
    replace: sizesReplace
  } = useFieldArray({
    control,
    name: "Sizes"
  });
  const {
    fields: addonsFields,
    append: addonsAppend,
    remove: addonsRemove,
    replace: addonsReplace
  } = useFieldArray({
    control,
    name: "Addons"
  });

  useEffect(() => {
    if (data) {
      const mappedSizes = data.Sizes?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount);
        return {
          nameAr: item.nameAr || item.name?.ar || "",
          nameEn: item.nameEn || item.name?.en || "",
          priceBeforeDiscount: hasDiscount ? item.price : "",
          priceAfterDiscount: hasDiscount ? item.priceAfterDiscount : item.price,
          isDefault: item.isDefault !== undefined ? String(item.isDefault) : "false"
        };
      }) || [];

      const mappedAddons = data.Addons?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount);
        return {
          nameAr: item.nameAr || item.name?.ar || "",
          nameEn: item.nameEn || item.name?.en || "",
          priceBeforeDiscount: hasDiscount ? item.price : "",
          priceAfterDiscount: hasDiscount ? item.priceAfterDiscount : item.price
        };
      }) || [];

      reset({
        ...extractFormDefaultInputs(inputs, data),
        priceBeforeDiscount: data.priceAfterDiscount ? data.price : "",
        priceAfterDiscount: data.priceAfterDiscount ? data.priceAfterDiscount : data.price,
        available: data.available !== undefined ? String(data.available) : "true",
        Sizes: mappedSizes,
        Addons: mappedAddons,
        ChoiceGroups: choiceGroupsToForm((data as any).ChoiceGroups),
        storeId: (data as any).Store?.id
      } as any);

      sizesReplace(mappedSizes);
      addonsReplace(mappedAddons);
    }
  }, [data, reset]);
  const importServiceData = async (serviceData: any) => {
    // If there is an image path, resolve it to a binary File object so it can be re-uploaded.
    let resolvedImageFile: File | undefined = undefined;
    if (serviceData?.image && typeof serviceData.image === "string") {
      try {
        const url = serviceData.image.startsWith("http") 
          ? serviceData.image 
          : `${getEnv("VITE_API_IMG_URL")}${serviceData.image}`;
        const imgResponse = await fetch(url);
        if (imgResponse.ok) {
          const blob = await imgResponse.blob();
          const fileName = serviceData.image.split("/").pop() || "product-image.png";
          resolvedImageFile = new File([blob], fileName, { type: blob.type || "image/png" });
        }
      } catch (err) {
        console.error("Failed to resolve imported product image to file:", err);
      }
    }

    const normalizedData = {
      ...serviceData,
      nameAr: serviceData?.name?.ar ?? "",
      nameEn: serviceData?.name?.en ?? "",
      descriptionAr: serviceData?.description?.ar ?? "",
      descriptionEn: serviceData?.description?.en ?? "",
      image: resolvedImageFile ?? serviceData?.image ?? "",
      durationMinutes: serviceData?.durationMinutes ?? 0,
      price: serviceData?.price ?? 0,
      priceBeforeDiscount:
        serviceData?.priceAfterDiscount || serviceData?.salePrice || serviceData?.offerPrice
          ? (serviceData?.price ?? "")
          : "",
      priceAfterDiscount:
        serviceData?.priceAfterDiscount ??
        serviceData?.salePrice ??
        serviceData?.offerPrice ??
        serviceData?.price ??
        "",
      status: serviceData?.status,
      available:
        serviceData?.available !== undefined
          ? String(serviceData.available)
          : serviceData?.isAvailable !== undefined
            ? String(serviceData.isAvailable)
            : "true",
      storeId: hideStoreInput ? (data?.storeId as number) : (serviceData?.Store?.id ?? serviceData?.storeId),
      categoryId: serviceData?.Category?.id ?? serviceData?.categoryId,
      Sizes: serviceData?.Sizes?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount || item?.salePrice || item?.offerPrice);
        return {
          nameAr: item?.name?.ar ?? "",
          nameEn: item?.name?.en ?? "",
          priceBeforeDiscount: hasDiscount ? (item?.price ?? "") : "",
          priceAfterDiscount: item?.priceAfterDiscount ?? item?.salePrice ?? item?.offerPrice ?? item?.price ?? "",
          isDefault: item?.isDefault !== undefined ? String(item.isDefault) : "false"
        };
      }) ?? [],
      Addons: serviceData?.Addons?.map((item: any) => {
        const hasDiscount = Boolean(item?.priceAfterDiscount || item?.salePrice || item?.offerPrice);
        return {
          nameAr: item?.name?.ar ?? "",
          nameEn: item?.name?.en ?? "",
          priceBeforeDiscount: hasDiscount ? (item?.price ?? "") : "",
          priceAfterDiscount: item?.priceAfterDiscount ?? item?.salePrice ?? item?.offerPrice ?? item?.price ?? ""
        };
      }) ?? [],
      // Copied groups become new rows on this product (no ids).
      ChoiceGroups: choiceGroupsToForm(serviceData?.ChoiceGroups).map(({ id: _groupId, Options, ...group }) => ({
        ...group,
        Options: Options.map(({ id: _optionId, ...option }) => option)
      }))
    };

    reset(normalizedData as ServicesType);
    sizesReplace(normalizedData.Sizes);
    addonsReplace(normalizedData.Addons);
  };

  return {
    lang,
    control,
    inputs,
    formSubmit,
    sizesFields,
    sizesAppend,
    sizesRemove,
    sizesReplace,
    setValue,
    watch,
    addonsFields,
    addonsAppend,
    addonsRemove,
    importServiceData,
    t
  };
}
