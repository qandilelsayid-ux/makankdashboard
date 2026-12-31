import { describe, expect, it } from "vitest";
import { links } from "@/components/layouts/sidebar/sidebar-data";
import { UsersSchema } from "@/components/pages/_users/users.schema";
import { userRoleFields } from "@/components/pages/_users/userRoles";

describe("dashboard staff roles", () => {
  it("keeps the kiosk role while adding mart, without repeating the primary role", () => {
    const user = UsersSchema((k => k) as TFunction, true).parse({
      name: "Staff", email: "staff@example.org", phone: "+201000000000",
      roleId: "49", extraRoleIds: [54, "53", "54", "49"]
    });
    expect(userRoleFields(user.roleId, user.extraRoleIds)).toEqual({ roleId: 49, extraRoleIds: [54, 53] });
    expect(userRoleFields("49", [])).toEqual({ roleId: 49, extraRoleIds: [] });
  });

  it("shows each catalog only when its own read permission is present", () => {
    const menu = (...keys: string[]) => links({
      permissions: Object.fromEntries(keys.map(key => [key, { get: true }])) as unknown as Permission
    }).map(item => item.url).filter(url => url === "/mart" || url === "/kiosk");
    expect(menu("stores")).toEqual([]);
    expect(menu("kiosk")).toEqual(["/kiosk"]);
    expect(menu("mart")).toEqual(["/mart"]);
    expect(menu("kiosk", "mart")).toEqual(["/kiosk", "/mart"]);
  });
});
