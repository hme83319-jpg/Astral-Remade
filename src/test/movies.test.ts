import { describe, expect, it } from "vitest";
import { MOVIES, movieEmbed, movieWatchUrl } from "@/lib/movies";

describe("modern movie catalog", () => {
  it("contains only movies released from 2000 through 2026", () => {
    expect(MOVIES.length).toBeGreaterThanOrEqual(20);
    for (const movie of MOVIES) {
      expect(movie.year, movie.title).toBeGreaterThanOrEqual(2000);
      expect(movie.year, movie.title).toBeLessThanOrEqual(2026);
    }
  });

  it("keeps full movies free and gives other titles legal viewing links", () => {
    for (const movie of MOVIES) {
      expect(movieEmbed(movie)).toContain(`youtube-nocookie.com/embed/${movie.youtubeId}`);
      if (movie.availability === "free") {
        expect(movieWatchUrl(movie)).toContain("youtube.com/watch");
      } else {
        expect(movieWatchUrl(movie)).toContain("justwatch.com/us/search");
      }
    }
  });
});
