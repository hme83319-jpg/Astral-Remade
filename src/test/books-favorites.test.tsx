import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GamesView } from "@/components/GamesView";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [
    { id: -1, name: "Discord", cover: "", url: "" },
    { id: 1, name: "Alpha", cover: "", url: "https://example.com/alpha" },
    { id: 2, name: "Beta", cover: "", url: "https://example.com/beta" },
  ] }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Books favorites", () => {
  it("pins saved favorites first and restores them after reopening", async () => {
    const view = render(<GamesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Add Beta to favorites" }));
    expect(JSON.parse(localStorage.getItem("astral-books-favorites") ?? "[]")).toEqual([2]);
    expect(screen.getAllByRole("button", { name: /^Play / }).map((b) => b.getAttribute("aria-label"))).toEqual(["Play Beta", "Play Alpha"]);
    view.unmount();
    render(<GamesView />);
    expect(await screen.findByRole("button", { name: "Remove Beta from favorites" })).toHaveAttribute("aria-pressed", "true");
  });

  it("filters favorites and removes them without launching a game", async () => {
    render(<GamesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Add Beta to favorites" }));
    fireEvent.click(screen.getByRole("button", { name: "Favorites", exact: true }));
    expect(screen.queryByRole("button", { name: "Play Alpha" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play Beta" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Beta from favorites" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Play / })).not.toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem("astral-books-favorites") ?? "[]")).toEqual([]);
    expect(screen.queryByTitle("Beta")).not.toBeInTheDocument();
  });
});