export type Movie = {
  id: string;
  title: string;
  year: number;
  duration: string;
  genres: string[];
  description: string;
};

// Public-domain films hosted by the Internet Archive. The identifier is used
// for both the artwork and Archive's embeddable player.
export const MOVIES: Movie[] = [
  {
    id: "night-of-the-living-dead-1968-720p",
    title: "Night of the Living Dead",
    year: 1968,
    duration: "1h 36m",
    genres: ["Horror", "Sci-Fi"],
    description: "A group of strangers shelter in a farmhouse as the dead begin to rise in George A. Romero's landmark horror film.",
  },
  {
    id: "Detour",
    title: "Detour",
    year: 1945,
    duration: "1h 8m",
    genres: ["Noir", "Thriller"],
    description: "A hitchhiking pianist takes a detour into crime, blackmail and one of cinema's most unforgettable femme fatales.",
  },
  {
    id: "charade-1963-cary-grant-audrey-hepburn-walter-matthau-1080p-reup",
    title: "Charade",
    year: 1963,
    duration: "1h 53m",
    genres: ["Thriller", "Romance"],
    description: "Audrey Hepburn and Cary Grant star in a stylish Paris mystery filled with missing money, false identities and twists.",
  },
  {
    id: "TheGeneral1926",
    title: "The General",
    year: 1926,
    duration: "1h 19m",
    genres: ["Comedy", "Silent"],
    description: "Buster Keaton's railway engineer chases his stolen locomotive across enemy lines in a silent comedy packed with stunts.",
  },
  {
    id: "his_girl_friday",
    title: "His Girl Friday",
    year: 1940,
    duration: "1h 32m",
    genres: ["Comedy", "Romance"],
    description: "A newspaper editor tries every trick to stop his star reporter and ex-wife from leaving for a quieter life.",
  },
  {
    id: "turner_video_634520",
    title: "Plan 9 from Outer Space",
    year: 1959,
    duration: "1h 19m",
    genres: ["Sci-Fi", "Horror"],
    description: "Extraterrestrials unleash a scheme to resurrect the dead in Ed Wood's wonderfully strange cult science-fiction classic.",
  },
  {
    id: "the-cabinet-of-dr.-caligari-1920.",
    title: "The Cabinet of Dr. Caligari",
    year: 1920,
    duration: "1h 16m",
    genres: ["Horror", "Silent"],
    description: "A hypnotist and his sleepwalking servant haunt a distorted nightmare world in this influential German expressionist film.",
  },
  {
    id: "nosferatu.-1922",
    title: "Nosferatu",
    year: 1922,
    duration: "1h 34m",
    genres: ["Horror", "Silent"],
    description: "Count Orlok brings terror from his Transylvanian castle to a quiet town in F. W. Murnau's silent vampire masterpiece.",
  },
  {
    id: "D.O.A.",
    title: "D.O.A.",
    year: 1949,
    duration: "1h 23m",
    genres: ["Noir", "Thriller"],
    description: "A man who has been fatally poisoned races through San Francisco to solve his own murder before time runs out.",
  },
  {
    id: "TheStranger_0",
    title: "The Stranger",
    year: 1946,
    duration: "1h 35m",
    genres: ["Noir", "Thriller"],
    description: "A war-crimes investigator follows a fugitive to a small Connecticut town in Orson Welles' tense postwar thriller.",
  },
  {
    id: "suddenly",
    title: "Suddenly",
    year: 1954,
    duration: "1h 15m",
    genres: ["Noir", "Thriller"],
    description: "Frank Sinatra plays a hired gun whose assassination plot traps a family in their home overlooking a quiet railway station.",
  },
];

export function movieArtwork(movie: Movie) {
  return `https://archive.org/services/img/${movie.id}`;
}

export function movieEmbed(movie: Movie) {
  return `https://archive.org/embed/${movie.id}`;
}

export function movieSource(movie: Movie) {
  return `https://archive.org/details/${movie.id}`;
}
