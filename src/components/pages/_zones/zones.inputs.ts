
import type { FormInput } from "@/components/common/Form/CustomFormTypes.types";

export const ZonesInputs = (cityLocked = false) => {
  const inputs: FormInput[] = [
    { name: "name", type: "text", multiLang: true, cardId: 'lang', required: true },
    { name: "cityId", label: "City", type: "selectPaginated", apiUrl: ["cities"], searchFilters: [{ key: "limit", value: 1000 }], cardId: 'lang', width: 3, required: true, disabled: cityLocked },
    { name: "deliveryPrice", type: "number", cardId: 'lang', width: 3, min: 0 },
    { name: "coordinates", label: "Zone coverage on the map", type: "map-zone", cardId: 'coverage', width: 6 }
  ];
  return inputs;
};
