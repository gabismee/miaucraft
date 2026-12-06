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
- Themes are token overrides under `[data-theme="…"]` in `src/styles.css`, listed in `src/lib/theme.ts` and stored per device in localStorage. Why: components stay on semantic tokens and never branch on the theme.
- Chat "typing" and "something changed" signals go over a Realtime broadcast channel that carries only member ids (`useChatSignals`); message rows still come from `postgres_changes`. Why: reactions and votes refresh for everyone without publishing more tables.
- Embeds of `profiles` from `posts` or `messages` must name the foreign key (`profiles!messages_author_id_fkey`). Why: likes and reactions make the relationship ambiguous and the query fails.
- A member's muted notification kinds live in `profiles.muted_notifications` and are honored inside the notification triggers; only the on-screen chat alert (`chat`) is checked in the browser. Why: muted kinds must never be stored at all.
- Role display goes through `src/components/role-badge.tsx` (`RoleBadge`, `AdminCrown`). Why: one place decides how each role looks.
- A member's profile colours are applied as token overrides on the profile wrapper (`accentStyle` in `src/lib/profile-colors.ts`) and the page background on `document.body` while the profile is open. Why: components stay on semantic tokens and other pages keep the site theme.
- Who may write on a profile wall is decided by the `can_write_wall` database function (used by the insert policy); `canWriteOnWall` in `src/lib/permissions.ts` only hides the form. Why: the browser is untrusted.
- Profile flags are stored as ids (`BR`, `pride:trans`) and drawn by `Flag` in `src/components/profile-flags.tsx` (country picture or CSS stripes), never as emoji. Why: flag emoji do not render on every device and most pride flags have none.
- The profile song comes from the public iTunes catalogue, called from the browser in `src/lib/music.ts`; the profile row stores the track id plus a preview address the database restricts to Apple hosts. Why: no key to manage, and visitors' browsers never load audio from arbitrary sites.
- Post drafts live in their own owner-only table (`post_drafts`), not as hidden `posts` rows. Why: feeds, likes and notification triggers never have to filter drafts out.
- Forum scores are computed in the browser from the vote rows embedded in each topic/reply query; ordering rules live in `src/lib/forum.ts`. Why: the community is small and it avoids counters that can drift.
