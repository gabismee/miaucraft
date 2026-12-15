import greenFrame from "@/assets/moldura-verde.png.asset.json";
import redFrame from "@/assets/moldura-vermelha.png.asset.json";

/** Frames every member may choose for their own profile avatar. */
export const AVATAR_FRAMES = [
  { id: "vermelha", label: "Vermelha", image: redFrame.url },
  { id: "verde", label: "Verde", image: greenFrame.url },
] as const;

export type AvatarFrame = (typeof AVATAR_FRAMES)[number]["id"];

export function avatarFrame(id: string | null | undefined) {
  return AVATAR_FRAMES.find((frame) => frame.id === id) ?? null;
}
