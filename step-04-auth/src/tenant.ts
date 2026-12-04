export type Role = string;

export interface Identity {
  userId: string;
  orgId: string;
  role: Role;
}

export function isAdminRole(role: Role): boolean {
  return role === "admin" || role === "owner";
}

export function canListCompanyMembers(role: Role): boolean {
  return isAdminRole(role);
}

export const companyMembersForbiddenMessage =
  "Forbidden (403): only company admins can list company members.";

export function readStringClaim(
  claims: Record<string, unknown>,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const value = claims[name];
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }
  return undefined;
}
