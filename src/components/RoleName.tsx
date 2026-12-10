import type { CSSProperties, ReactNode } from "react";
import { roleColor, type RoleAppearance } from "@/lib/role-appearance";

export function RoleName({ appearance, children, className = "", title }: { appearance?: RoleAppearance | undefined; children: ReactNode; className?: string; title?: string | undefined }) {
  const color = appearance?.color === "var(--badge-admin)" ? appearance.color : roleColor(appearance?.color);
  const end = roleColor(appearance?.color_end);
  const tokens = color ? { "--role-color": color, "--role-end": end ?? color } as CSSProperties : undefined;
  return <span title={title} style={tokens} className={`${color ? "role-name" : ""} ${end ? "role-gradient" : ""} ${appearance?.shine ? "role-shine" : ""} ${appearance?.glow ? "role-glow" : ""} ${className}`}><span className="role-name-ink">{children}</span></span>;
}