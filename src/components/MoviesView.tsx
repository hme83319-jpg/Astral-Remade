import { useEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, ExternalLink, Maximize, Minimize, Play, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MOVIES, movieArtwork, movieEmbed, movieWatchUrl, type Movie } from "@/lib/movies";

const ROWS = [
  { title: "Trending now", pick: (movie: Movie) => MOVIES.slice(0, 6).includes(movie) },
  { title: "New releases", pick: (movie: Movie) => movie.year >= 2021 && movie.availability === "trailer" },
  { title: "2000s & 2010s favorites", pick: (movie: Movie) => movie.year < 2021 && movie.availability === "trailer" },
  { title: "Free full movies", pick: (movie: Movie) => movie.availability === "free" },
];

function MovieArtwork({ movie, className }: { movie: Movie; className: string }) {
  return (
    <img
      src={movieArtwork(movie)}
      alt=""
      loading="lazy"
      onError={(event) => {
        if (!event.currentTarget.src.includes("hqdefault")) {
          event.currentTarget.src = movieArtwork(movie, "hqdefault");
        }
      }}
      className={className}
    />
  );
}

function MovieCard({ movie, onPlay }: { movie: Movie; onPlay: (movie: Movie) => void }) {
  const action = movie.availability === "free" ? "full movie" : "trailer";
  return (
    <button
      type="button"
      onClick={() => onPlay(movie)}
      aria-label={`Watch ${movie.title} ${action}`}
      className="glass-strong hover-glow group w-52 shrink-0 snap-start overflow-hidden rounded-xl text-left transition-transform duration-200 hover:scale-[1.03] sm:w-64"
    >
      <div className="relative aspect-video overflow-hidden bg-muted">
        <MovieArtwork
          movie={movie}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute left-2 top-2 rounded-full bg-background/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-foreground backdrop-blur-sm">
          {movie.availability === "free" ? "Full movie" : "Trailer"}
        </span>
        <div className="absolute inset-0 flex items-end bg-gradient-to-t from-background/95 via-transparent to-transparent p-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
        </div>
      </div>
      <div className="p-3">
        <h3 className="truncate text-sm font-semibold">{movie.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">{movie.year} · {movie.genres[0]}</p>
      </div>
    </button>
  );
}

export function MoviesView() {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("All");
  const [selected, setSelected] = useState<Movie | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const featured = MOVIES[0]!;
  const genres = useMemo(() => ["All", ...new Set(MOVIES.flatMap((movie) => movie.genres))], []);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return MOVIES.filter((movie) =>
      (genre === "All" || movie.genres.includes(genre)) &&
      (!search || `${movie.title} ${movie.year} ${movie.genres.join(" ")}`.toLowerCase().includes(search)),
    );
  }, [genre, query]);
  const browsing = query.trim().length > 0 || genre !== "All";

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setSelected(null); };
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [selected]);

  function closePlayer() {
    if (document.fullscreenElement) void document.exitFullscreen();
    setFullscreen(false);
    setSelected(null);
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    const element = playerRef.current;
    if (element?.requestFullscreen) {
      try { await element.requestFullscreen(); }
      catch { setFullscreen(true); }
    } else {
      setFullscreen(true);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-6 pb-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold"><Clapperboard className="h-6 w-6" />Movies</h2>
          <p className="mt-1 text-sm text-muted-foreground">Modern favorites from 2000–2026, official trailers, and free open movies.</p>
        </div>
        <label className="glass-strong flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 sm:w-72">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search movies"
            aria-label="Search movies"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Movie genres">
        {genres.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setGenre(item)}
            aria-pressed={genre === item}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${genre === item ? "bg-primary text-primary-foreground" : "glass text-muted-foreground hover:text-foreground"}`}
          >
            {item}
          </button>
        ))}
      </div>

      {!browsing && (
        <section className="glass-strong relative min-h-[22rem] overflow-hidden rounded-2xl sm:min-h-[26rem]">
          <MovieArtwork movie={featured} className="absolute inset-0 h-full w-full object-cover object-center opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
          <div className="relative flex min-h-[22rem] max-w-xl flex-col justify-end p-6 sm:min-h-[26rem] sm:p-10">
            <span className="mb-3 w-fit rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Featured · {featured.year}</span>
            <h3 className="text-3xl font-bold tracking-tight sm:text-5xl">{featured.title}</h3>
            <p className="mt-3 text-sm text-muted-foreground">{featured.year} · {featured.duration} · {featured.genres.join(" / ")}</p>
            <p className="mt-3 line-clamp-3 max-w-lg text-sm leading-6 text-muted-foreground">{featured.description}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={() => setSelected(featured)} size="lg" className="w-fit gap-2">
                <Play className="h-5 w-5 fill-current" />Watch trailer
              </Button>
              <Button asChild variant="secondary" size="lg" className="w-fit gap-2">
                <a href={movieWatchUrl(featured)} target="_blank" rel="noopener noreferrer">Where to watch<ExternalLink className="h-4 w-4" /></a>
              </Button>
            </div>
          </div>
        </section>
      )}

      {browsing ? (
        <section>
          <p className="mb-3 text-sm text-muted-foreground">{filtered.length} {filtered.length === 1 ? "movie" : "movies"} found</p>
          {filtered.length ? (
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filtered.map((movie) => <MovieCard key={movie.id} movie={movie} onPlay={setSelected} />)}
            </div>
          ) : (
            <div className="glass-strong rounded-2xl p-10 text-center">
              <p className="font-medium">No movies found</p>
              <p className="mt-1 text-sm text-muted-foreground">Try another title or genre.</p>
            </div>
          )}
        </section>
      ) : (
        ROWS.map((row) => {
          const movies = MOVIES.filter(row.pick);
          return (
            <section key={row.title} className="min-w-0">
              <h3 className="mb-3 text-lg font-semibold">{row.title}</h3>
              <div className="flex snap-x gap-3 overflow-x-auto pb-3">
                {movies.map((movie) => <MovieCard key={movie.id} movie={movie} onPlay={setSelected} />)}
              </div>
            </section>
          );
        })
      )}

      <p className="text-center text-xs text-muted-foreground">Official studio trailers with legal viewing links. Full movies are free open releases from Blender Studio.</p>

      {selected && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-background/90 p-0 backdrop-blur-md sm:p-6" role="dialog" aria-modal="true" aria-label={`${selected.title} player`}>
          <div ref={playerRef} className={`flex w-full flex-col overflow-hidden bg-background sm:max-h-full sm:max-w-6xl sm:rounded-2xl sm:border sm:border-glass-border ${fullscreen && !document.fullscreenElement ? "fixed inset-0" : "h-full"}`}>
            <div className="flex min-w-0 items-center gap-3 border-b border-glass-border px-3 py-2 sm:px-4">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-semibold sm:text-base">{selected.title}</h3>
                <p className="text-xs text-muted-foreground">{selected.year} · {selected.availability === "free" ? "Full movie" : "Official trailer"}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
                {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </Button>
              <Button variant="ghost" size="icon" onClick={closePlayer} aria-label="Close player"><X className="h-5 w-5" /></Button>
            </div>
            <div className="relative min-h-0 flex-1 bg-background">
              <iframe
                key={selected.id}
                title={`${selected.title} ${selected.availability === "free" ? "movie" : "trailer"} player`}
                src={movieEmbed(selected)}
                className="h-full min-h-[50vh] w-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
              {fullscreen && !document.fullscreenElement && (
                <Button onClick={toggleFullscreen} variant="secondary" className="absolute right-3 top-3 z-10"><Minimize className="h-4 w-4" />Exit fullscreen</Button>
              )}
            </div>
            <div className="flex flex-col gap-3 border-t border-glass-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="line-clamp-2 max-w-3xl text-xs leading-5 text-muted-foreground">{selected.description}</p>
              <a href={movieWatchUrl(selected)} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
                {selected.availability === "free" ? "Watch on YouTube" : "Find where to watch"}<ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
