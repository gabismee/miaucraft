import { Check, Mic, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { StickerDialog, StickerImage, StickerPicker } from "@/components/stickers";
import { AudioPlayer, VoiceRecorder } from "@/components/voice-message";
import { useMyStickers } from "@/lib/stickers";

export type AudioTake = { blob: Blob; seconds: number };

/** Choose one of the member's saved stickers for a post or wiki; shows the chosen one with a way to take it out. */
export function StickerField({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const [details, setDetails] = useState<string | null>(null);
  const mine = useMyStickers(!!value);
  const picked = value ? mine.data?.find((s) => s.id === value) : undefined;
  return (
    <>
      {details && <StickerDialog stickerId={details} onClose={() => setDetails(null)} />}
      <StickerPicker onPick={onChange} onDetails={setDetails} />
      {value && (
        <span className="relative inline-block">
          {picked ? (
            <StickerImage path={picked.image_url} name={picked.name} className="w-14" />
          ) : (
            <span className="block size-14 animate-pulse rounded-md bg-muted" />
          )}
          <button
            type="button"
            aria-label="Remover sticker"
            onClick={() => onChange(null)}
            className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </span>
      )}
    </>
  );
}

/** A sticker shown in a post or wiki; touching it opens who created it and the button to save it. */
export function PostedSticker({ sticker, className }: { sticker: { id: string; image_url: string; name?: string | null }; className?: string | undefined }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && <StickerDialog stickerId={sticker.id} onClose={() => setOpen(false)} />}
      <button
        type="button"
        aria-label={`Sticker ${sticker.name ?? ""}: ver detalhes`.replace(" :", ":")}
        onClick={() => setOpen(true)}
        className="block rounded-md transition-transform hover:scale-105"
      >
        <StickerImage path={sticker.image_url} {...(sticker.name ? { name: sticker.name } : {})} className={className ?? "w-32"} />
      </button>
    </>
  );
}

/** Record an audio for a post: it is heard first and only attached when the member accepts it. */
export function AudioField({ value, onChange, chipClass }: { value: AudioTake | null; onChange: (take: AudioTake | null) => void; chipClass: string }) {
  const [recording, setRecording] = useState(false);
  const url = useMemo(() => (value ? URL.createObjectURL(value.blob) : null), [value]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  if (recording)
    return (
      <div className="w-full rounded-md border border-border bg-muted/40">
        <VoiceRecorder
          sending={false}
          sendLabel="Usar este áudio"
          sendIcon={<Check />}
          onClose={() => setRecording(false)}
          onSend={(take) => {
            onChange({ blob: take.blob, seconds: take.seconds });
            setRecording(false);
          }}
        />
      </div>
    );
  if (value)
    return (
      <div className="flex w-full items-center gap-2">
        <AudioPlayer src={url} seconds={value.seconds} label="áudio do post" />
        <button type="button" aria-label="Remover áudio" onClick={() => onChange(null)} className="text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
    );
  return (
    <button type="button" className={chipClass} onClick={() => setRecording(true)}>
      <Mic className="size-4" /> Áudio
    </button>
  );
}
