<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- All access control lives in database row-level security plus `SECURITY DEFINER` functions (`is_approved`, `is_staff`, `is_admin`, `admin_*`, `edit_message`, `delete_message`); UI checks in `src/lib/permissions.ts` only hide controls. Why: the browser is untrusted.
- Member status and roles are never client-writable; they change only through the `admin_*` functions. Why: prevents privilege escalation.
- Images live in the private `media` bucket; tables store the storage path and the UI resolves it with `useSignedUrl`. Why: public buckets are blocked in this workspace.
- Signed-in pages live under `src/routes/_authenticated/_app/` and read data in the browser with TanStack Query + the Supabase client. Why: the session is browser-only (`ssr: false`).
- Account deletion is the only service-role operation (`src/lib/admin.functions.ts`). Why: keep privileged code minimal.
- Accounts have no real e-mail: sign-in maps the login name to an internal address via `src/lib/username.ts`, with e-mail confirmation off. Why: the owner wants entry with no e-mail; e-mail password reset is therefore unavailable.
- Post text is stored as the small tag markup of `src/lib/rich-text.ts` and rendered with `RichText`, never as HTML. Why: member-written HTML would be an injection risk.
- A repost is a `posts` row with `repost_of` set; likes, comments and polls always attach to the original post. Why: one source of truth per publication.
- Notifications are created only by database triggers (`notify_from_activity`); the browser can only read, mark as read and delete its own. Why: members must not forge notifications.
- Quiz right answers are not readable from the browser (column grants); rounds are scored only by `play_quiz`, rankings computed in `src/lib/quiz.ts`. Why: members must not read answers or forge scores.
- Server-specific content carries a `server` column (`smiaup`, `cmiaup`, `ambos`); labels and `matchesServer` live in `src/lib/servers.ts`, picker/filter/badge in `src/components/server-tag.tsx`. Why: one place defines the servers.
- Embeds of `profiles` from `posts` or `messages` must name the foreign key (`profiles!messages_author_id_fkey`). Why: likes and reactions make the relationship ambiguous and the query fails.
- A member's muted notification kinds live in `profiles.muted_notifications` and are honored inside the notification triggers; only the on-screen chat alert (`chat`) is checked in the browser. Why: muted kinds must never be stored at all.
- Roles display via `src/components/role-badge.tsx`. Why: one place decides each role's look.
- Chat "typing" and "something changed" signals use a Realtime broadcast channel carrying only member ids (`useChatSignals`); message rows come from `postgres_changes`. Why: no extra published tables.
- Who may write on a profile wall is decided by the `can_write_wall` database function (used by the insert policy); `canWriteOnWall` in `src/lib/permissions.ts` only hides the form. Why: the browser is untrusted.
- Profile flags are stored as ids (`BR`, `pride:trans`) and drawn by `Flag` in `src/components/profile-flags.tsx` (country picture or CSS stripes), never as emoji. Why: flag emoji do not render on every device and most pride flags have none.
- The look is a mode (`escuro` default, `claro`) as `[data-theme]` token blocks in `src/styles.css`, plus an optional highlight colour as token overrides on `<html>` (`src/lib/theme.ts`), both per device in localStorage. Why: components stay on semantic tokens.
- Post drafts live in their own owner-only table (`post_drafts`), not as hidden `posts` rows. Why: feeds, likes and notification triggers never have to filter drafts out.
- Forum scores are computed in the browser from the vote rows embedded in each topic/reply query; ordering rules live in `src/lib/forum.ts`. Why: the community is small and it avoids counters that can drift.
- Per-community moderation and editing (pin, delete messages, rules, fields via `update_community`, remove members) is decided by `can_manage_community` in the database; community admins are `community_members.role`, set only by `set_community_admin`. `canManageCommunity` only hides controls. Why: separate from site roles; browser untrusted.
- The profile song is a YouTube video (`profiles.music_youtube_id`, played off screen in `src/components/profile-music.tsx`) or a legacy iTunes preview restricted to Apple hosts by the database; excerpt limits live in `clampExcerpt` (`src/lib/music.ts`). Why: whole song for free, no audio from arbitrary sites.
- Who is online comes from one site-wide Realtime presence channel joined once in the app shell (`OnlineProvider` in `src/lib/presence.tsx`), carrying only member ids. Why: no "last seen" writes.
- Saved posts are owner-only rows in `post_saves`, embedded in the post query so only the viewer's own save is ever returned. Why: nobody can see what others saved.
- A member's profile colours are token overrides on the profile wrapper (`accentStyle`, `src/lib/profile-colors.ts`); the page background goes on `document.body` while the profile is open. Why: other pages keep the site theme.
- Quizzes and wikis have no list routes: created, listed and filtered in `/feed` (`?tipo=`), merged among posts via `PostList`'s `extras`; their likes, saves, reposts and comments are the `content_*` tables. Why: one place to publish and browse.
- Announcements and events share `/avisos`; writing either is admin-only in the database. Why: members only read, like and attend.
- Silenced communities are `community_reads.muted`; `unread_counts` skips them. Why: private per member.
- `admin_log` is written only by database triggers/definer functions (and `removeMember`); staff read it, `src/lib/admin-log.ts` words it. Why: staff cannot forge or erase their trail.
- Gallery pictures use their own `gallery_*` tables, not `posts`. Why: they only take likes and comments and stay out of feeds.
- Chat favourites are owner-only `message_favorites` rows; `isShownInChat` (`src/lib/chat.ts`) hides deleted messages. Why: private; rows stay soft-deleted.
- Member names render via `MemberName` + `nameStyle` (`src/lib/name-style.ts`). Why: one look everywhere.
- New tables and columns start fully granted to `anon`/`authenticated`: a migration that relies on column privileges must `revoke` on the table first, then grant the column list. Why: column grants alone were void and let a pending account approve itself.
