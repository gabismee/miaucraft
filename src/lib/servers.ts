/** The two game servers of MiauCraft; content can belong to one of them or to both. */
export const SERVERS = {
  smiaup: { label: "SMiauP", hint: "Survival" },
  cmiaup: { label: "CMiauP", hint: "Creative" },
  ambos: { label: "Os dois", hint: "SMiauP e CMiauP" },
} as const;

export type ServerId = keyof typeof SERVERS;
export type ServerFilter = "todos" | "smiaup" | "cmiaup";

export const isServer = (value: string): value is ServerId => value in SERVERS;

/** Something marked for both servers shows up in the filter of each one. */
export const matchesServer = (server: string, filter: ServerFilter) =>
  filter === "todos" || server === filter || server === "ambos";
