import { countryFlagUrl, flagLabel, isKnownFlag, prideBackground } from "@/lib/profile-extras";
import { cn } from "@/lib/utils";

/** One small flag (a country or a pride flag). */
export function Flag({ id, className }: { id: string; className?: string }) {
  const label = flagLabel(id);
  const box = cn("inline-block h-4 w-6 shrink-0 overflow-hidden rounded-[3px] border border-border align-middle", className);
  const url = countryFlagUrl(id);
  if (url) return <img src={url} alt={label} title={label} loading="lazy" className={cn(box, "object-cover")} />;
  const background = prideBackground(id);
  if (!background) return null;
  return <span role="img" aria-label={label} title={label} className={box} style={{ background }} />;
}

/** The flags a member chose for the profile. */
export function ProfileFlags({ flags }: { flags: readonly string[] }) {
  const known = flags.filter(isKnownFlag);
  if (known.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      {known.map((id) => (
        <Flag key={id} id={id} />
      ))}
    </span>
  );
}
