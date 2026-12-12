import { describe, expect, it } from "vitest";
import { resolveNameAppearance, roleColor } from "@/lib/role-appearance";

describe("Role name appearance", () => {
  it("applies assigned role color instead of purchased name effects", () => {
    const role = { color: "#e292fe" };
    expect(resolveNameAppearance(role, false, "rainbow")).toEqual({ role, shopEffect: null });
  });
  it("keeps gradient and both animations together", () => {
    const role = { color: "#e292fe", color_end: "#00a1d8", shine: true, glow: true };
    expect(resolveNameAppearance(role, false).role).toEqual(role);
  });
  it("allows shine without glow", () => {
    expect(resolveNameAppearance({ color: "#e292fe", shine: true, glow: false }, false).role?.glow).toBe(false);
  });
  it("allows glow without shine", () => {
    expect(resolveNameAppearance({ color: "#e292fe", shine: false, glow: true }, false).role?.shine).toBe(false);
  });
  it("preserves shop effects for members without a role", () => {
    expect(resolveNameAppearance(undefined, false, "rainbow").shopEffect).toBe("rainbow");
  });
  it("uses the owner color when no custom role is assigned", () => {
    expect(resolveNameAppearance(undefined, true).role?.color).toBe("var(--badge-admin)");
  });
  it("rejects CSS expressions in stored color values", () => {
    expect(roleColor("url(https://example.com)")).toBeUndefined();
    expect(roleColor("#e292fe")).toBe("#e292fe");
  });
  it("applies editable owner appearance ahead of assigned roles and shop effects", () => {
    const owner = { color: "#12ab34", color_end: "#abcdef", shine: true, glow: true };
    expect(resolveNameAppearance({ color: "#123456" }, true, "rainbow", owner)).toEqual({ role: owner, shopEffect: null });
  });
});