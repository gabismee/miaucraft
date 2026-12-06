import { type NameLook, nameStyle } from "@/lib/name-style";

/** A member's name painted with the colour, gradient and font they picked. */
export function MemberName({
  profile,
  className,
}: {
  profile: (NameLook & { display_name: string }) | null | undefined;
  className?: string;
}) {
  return (
    <span className={className} style={nameStyle(profile)}>
      {profile?.display_name ?? "Jogador"}
    </span>
  );
}
