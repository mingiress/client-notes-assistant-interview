import { loadPermissions } from "../config";

let permissions: Record<string, string[]> | undefined;

export function isPermitted(adviserId: string, clientId: string): boolean {
  permissions ??= loadPermissions();
  return (permissions[adviserId] ?? []).includes(clientId);
}
