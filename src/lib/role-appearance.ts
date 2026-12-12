export type RoleAppearance = { color: string; color_end?: string | null; shine?: boolean; glow?: boolean };

// Keep dynamic role colors as CSS tokens, never arbitrary CSS expressions.
export function roleColor(value: string | null | undefined) {
  return /^#[0-9a-f]{6}$/i.test(value ?? "") ? value : undefined;
}

export function resolveNameAppearance(role: RoleAppearance | undefined, owner: boolean, shopEffect?: string | null, ownerAppearance?: RoleAppearance) {
  if (owner && ownerAppearance) return { role: ownerAppearance, shopEffect: null };
  if (role) return { role, shopEffect: null };
  if (owner) return { role: { color: "var(--badge-admin)" }, shopEffect: null };
  return { role: undefined, shopEffect: shopEffect ?? null };
}