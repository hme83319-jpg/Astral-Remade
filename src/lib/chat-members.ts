import type { RoleAppearance } from "./role-appearance";

type ListRole = RoleAppearance & { id: string; name: string };
export function groupChatMembers(names: Record<string, string>, bans: string[], owners: string[], roles: ListRole[], assignments: Record<string, string[]>, online: string[], ownerAppearance?: RoleAppearance & { name: string }) {
  const groups: { id: string; name: string; appearance?: RoleAppearance; members: string[] }[] = [
    { id: "owner", name: ownerAppearance?.name ?? "Owner", appearance: ownerAppearance ?? { color: "var(--badge-admin)" }, members: [] },
    ...roles.map((role) => ({ id: role.id, name: role.name, appearance: role, members: [] as string[] })),
    { id: "members", name: "Members", members: [] },
  ];
  const visible = Object.keys(names).filter((id) => !bans.includes(id)).sort((a, b) => Number(online.includes(b)) - Number(online.includes(a)) || (names[a] ?? "").localeCompare(names[b] ?? ""));
  for (const id of visible) {
    const groupId = owners.includes(id) ? "owner" : roles.find((role) => assignments[id]?.includes(role.id))?.id ?? "members";
    groups.find((group) => group.id === groupId)?.members.push(id);
  }
  return groups.filter((group) => group.members.length > 0);
}