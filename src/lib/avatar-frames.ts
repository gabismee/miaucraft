import christmasFrame from "@/assets/guirlanda-primeiro-natal.png.asset.json";
import celebrationFrame from "@/assets/moldura-celebracao-2027.png.asset.json";

/** Frames every member may choose for their own profile avatar. */
export const AVATAR_FRAMES = [
  { id: "guirlanda-natal-1", label: "Guirlanda 1°Natal", image: christmasFrame.url,
    creator: { name: "Creft", profileId: "be70ad73-e927-4131-986f-dbee083d9b61" } },
  { id: "celebracao-2027", label: "Ano novo", image: celebrationFrame.url,
    creator: { name: "Creft", profileId: "be70ad73-e927-4131-986f-dbee083d9b61" } },
] as const;

export type AvatarFrame = (typeof AVATAR_FRAMES)[number]["id"];

export function avatarFrame(id: string | null | undefined) {
  return AVATAR_FRAMES.find((frame) => frame.id === id) ?? null;
}
