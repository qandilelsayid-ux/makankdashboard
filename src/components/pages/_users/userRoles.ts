type RoleId = number | string;

export function userRoleFields(roleId: RoleId, selected?: RoleId[] | null) {
  const main = Number(roleId);
  const ids = (selected ?? []).map(Number);
  return {
    roleId: main,
    extraRoleIds: [...new Set(ids.filter(id => Number.isInteger(id) && id > 0 && id !== main))]
  };
}
