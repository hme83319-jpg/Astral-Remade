import { useState } from "react";
import { RoleAppearanceEditor } from "@/components/RoleAppearanceEditor";
import { supabase } from "@/integrations/supabase/client";
import type { RoleAppearance } from "@/lib/role-appearance";

export type OwnerAppearance = RoleAppearance & { name: string };
export function OwnerRoleEditor({ role, reload }: { role: OwnerAppearance; reload: () => void }) {
  const [name, setName] = useState(role.name);
  const [error, setError] = useState<string | null>(null);
  return <div className="space-y-2 rounded-lg border border-glass-border p-3">
    <label className="flex items-center gap-3 text-sm font-semibold">Owner role<input aria-label="Owner role name" value={name} maxLength={32} onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" /></label>
    <RoleAppearanceEditor role={{ ...role, name: name.trim() || role.name }} save={async (appearance) => {
      if (!name.trim()) { setError("Enter a role name."); return false; }
      const { data, error: problem } = await supabase.from("owner_role_settings").update({ ...appearance, name: name.trim() }).eq("id", true).select("id").single();
      if (problem || !data) { setError(problem?.message ?? "Your changes could not be saved."); return false; }
      setError(null); reload(); return true;
    }} />
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}