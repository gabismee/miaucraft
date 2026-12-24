import natalina from "@/assets/medalha-valeu-natalina.png.asset.json";

export const CHRISTMAS_MEDAL = {
  id: "valeu-natalina-2026",
  name: "Valeu Natalina ☃️",
  image: natalina.url,
  creatorId: "be70ad73-e927-4131-986f-dbee083d9b61",
  creatorName: "Creft",
  special: "Especial de natal 2026 Miaucraft",
  deadlineLabel: "31/12/2026",
  deadline: "2027-01-01T03:00:00.000Z",
  requirement: "Postar uma foto no site vestindo uma skin de Natal, junto com um boneco de neve. A foto precisa ser tirada no nosso servidor.",
} as const;

/** New awards close at midnight after 31/12/2026 in Brasília; existing medals stay. */
export function isChristmasMedalAvailable(now = new Date()) {
  return now.getTime() < Date.parse(CHRISTMAS_MEDAL.deadline);
}
