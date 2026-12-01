
import useFormErrorLang from "@/components/common/Form/hooks/useFormErrorLang";
import { apiClient } from "@/lib/axios";
import { useCityStore } from "@/store/cityStore";
import { extractFormDefaultInputs } from "@/utils/extractFormDefaultInputs";
import { extractFormNameInputs } from "@/utils/extractFormNameInputs";
import { useFormAction } from "@/utils/FormActions";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "@/lib/i18n";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { ZonesInputs } from "./zones.inputs";
import { ZonesSchema, type ZonesType } from "./zones.schema";

export default function useZonesLogic({ data }: { data?: ZonesType }) {
	const t = useTranslations();
  const formAction = useFormAction();
	const selectedCityId = useCityStore(state => state.selectedCityId);
	const { data: managedCityId } = useQuery({
		queryKey: ["zones", "managed-city"],
		queryFn: async () => {
			const res = await apiClient.get("/api/users/me");
			const user = res.data?.data?.user ?? res.data?.data;
			return Number(user?.managedCityId) || null;
		},
	});
	const inputs = ZonesInputs(Boolean(data?.cityId || managedCityId));
	const {
		control,
		formState: { errors },
		handleSubmit,
		setValue,
	} = useForm<ZonesType>({
		mode: "onSubmit",
		resolver: zodResolver(ZonesSchema(t)),
		defaultValues: {
			...extractFormDefaultInputs(inputs, data),
			cityId: data ? data.cityId ?? "" : selectedCityId ?? "",
			coordinates: data?.coordinates ?? []
		} as ZonesType,
	});
	useEffect(() => {
		if (!data?.cityId && managedCityId) {
			setValue("cityId", managedCityId, { shouldValidate: true });
		}
	}, [data?.cityId, managedCityId, setValue]);

	const onSubmit = async (formData: ZonesType) => {
		await formAction({
			data,
			formData: extractFormNameInputs({
				inputs,
				data: { ...formData, cityId: Number(data?.cityId || managedCityId || formData.cityId) }
			}),
			endpoint: ['zones'],
			t,
		});
	};

	const formSubmit = handleSubmit(onSubmit);
	const { lang } = useFormErrorLang({
		errors,
		name: ['name']
	})
	return {
		lang,
		control,
		inputs,
		formSubmit,
		t
	};
}

