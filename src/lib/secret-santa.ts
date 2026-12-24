/** Where the Amigo Secreto stands: sign-ups open, closed and waiting for the draw, or drawn. */
export type SecretSantaPhase = "inscricoes" | "aguardando" | "sorteado";

/** Mirrors the database rule (`secret_santa_guard_list`, `secret_santa_draw`); it only decides what to show. */
export function secretSantaPhase(
  settings: { closes_at: string; drawn_at: string | null },
  now: number,
): SecretSantaPhase {
  if (settings.drawn_at) return "sorteado";
  return now <= new Date(settings.closes_at).getTime() ? "inscricoes" : "aguardando";
}

/** Each participant reveals their own result after sign-ups close; the hidden circle is shared. */
export function canDrawSecretSanta(phase: SecretSantaPhase, joined: boolean, hasReceiver: boolean): boolean {
  return joined && !hasReceiver && phase !== "inscricoes";
}

/** "23/12 às 23:59", always in Brasília time, whatever the device's clock zone. */
export function secretSantaDeadline(closesAt: string): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(closesAt));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("day")}/${get("month")} às ${get("hour")}:${get("minute")}`;
}
