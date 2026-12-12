import { describe, expect, it } from "vitest";
import { groupChatMembers } from "@/lib/chat-members";

const roles = [{ id: "helpers", name: "Helpers", color: "#00a1d8" }, { id: "artists", name: "Artists", color: "#e292fe" }];
describe("Chat member groups", () => {
  it("excludes banned users even if online or assigned a role", () => {
    expect(groupChatMembers({ banned: "Banned", active: "Active" }, ["banned"], [], roles, { banned: ["helpers"] }, ["banned"]).flatMap((g) => g.members)).toEqual(["active"]);
  });
  it("places owners, role members and unassigned members in separate lists", () => {
    expect(groupChatMembers({ a: "Owner", b: "Helper", c: "Member" }, [], ["a"], roles, { a: ["helpers"], b: ["helpers"] }, []).map((g) => [g.name, g.members])).toEqual([["Owner", ["a"]], ["Helpers", ["b"]], ["Members", ["c"]]]);
  });
  it("lists each person once under their first assigned role", () => {
    expect(groupChatMembers({ a: "Artist helper" }, [], [], roles, { a: ["artists", "helpers"] }, []).map((g) => [g.name, g.members])).toEqual([["Helpers", ["a"]]]);
  });
  it("sorts online members first inside each role group", () => {
    expect(groupChatMembers({ a: "Amy", z: "Zoe" }, [], [], roles, { a: ["helpers"], z: ["helpers"] }, ["z"])[0]?.members).toEqual(["z", "a"]);
  });
  it("uses the saved owner name and appearance in the owner member group", () => {
    const owner = { name: "Creator", color: "#12ab34", shine: true, glow: true };
    expect(groupChatMembers({ a: "Alice" }, [], ["a"], [], {}, [], owner)[0]).toEqual({ id: "owner", name: "Creator", appearance: owner, members: ["a"] });
  });
});