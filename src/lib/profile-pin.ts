/** Profile highlights are original content written by the profile owner. RLS enforces this too. */
export function canPinContent(viewerId: string | undefined, content: { author_id: string; repost_of?: string | null }) {
  return !!viewerId && viewerId === content.author_id && !content.repost_of;
}