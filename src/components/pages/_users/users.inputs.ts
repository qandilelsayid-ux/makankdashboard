
import type { FormInput } from "@/components/common/Form/CustomFormTypes.types";

export const UsersInputs = ({ isEdit, isCityAdmin = false }: { isEdit: boolean; isCityAdmin?: boolean }) => {
  const inputs: FormInput[] = [
    { name: "name", type: "text", required: true },
    { name: "email", type: "email", required: true },
    { name: "phone", type: "tel", required: true },
    { name: "password", type: "password", required: true , isHidden: isEdit},
    { name: "roleId", type: "selectPaginated", apiUrl: ['allRoles'], required: true },
    // More roles on top of the main one: the user gets all their permissions.
    { name: "extraRoleIds", type: "selectPaginated", apiUrl: ['allRoles'], isMulti: true, required: false, toolTip: "extraRoleIdsTooltip" },
    // City admin: manages this one city only (empty = every city).
    { name: "managedCityId", type: "selectPaginated", apiUrl: ['cities'], required: false, toolTip: "managedCityIdTooltip", isHidden: isCityAdmin }
  ];
  return inputs;
};
