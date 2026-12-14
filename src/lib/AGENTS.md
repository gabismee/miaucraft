# Lib

- Password recovery uses anonymous, rate-limited requests and admin-confirmed one-use codes; only hashes are stored, codes expire in one hour, and privileged Auth updates require an atomic service-only claim. Public recovery never changes approval or roles and invalidates outstanding codes on success. Why: synthetic e-mails cannot receive recovery links and nick-only resets would allow account theft.

- Support conversations are immutable `support_messages` rows; reads use `get_support_tickets`/`get_support_messages`, masking names and attachment paths for moderators, with raw reads owner/admin-only. Staff changes use `manage_support_ticket`; the database sets the staff flag and checks the ticket is open. Both screens share `SupportConversation`, polling expanded threads; legacy responses remain readable. Why: retain private history and moderator replies without forged staff messages or identity leaks.

- Community voice uses browser WebRTC audio with owner-checked RPCs for temporary sessions and recipient-only signals; each community has the fixed channels of `VOICE_CHANNELS`, and the one active call lives in `VoiceCallProvider` (app shell), so it survives page changes and ends on leaving, signing out or closing the site. Muting others is listener-only state (`hearsParticipant`). Why: no recording, membership is checked outside the browser, and nobody can silence someone for everyone.

- Post comment likes are separate owner-writable rows; post comment author embeds name their direct foreign key. Why: one like per member, and the new many-to-many relationship otherwise makes author reads ambiguous.

- Quiz editing uses owner-checked `get_quiz_edit` and atomic `save_quiz_edit`; public quiz queries omit correct answers. Why: only the creator sees the answer key, and failed saves leave existing questions intact.

- Errors shown to members go through `friendlyError` (`errors.ts`); the query and mutation caches in `src/router.tsx` toast anything a screen does not handle itself. Why: no raw English database errors, no silent failures.
- Still photos are shrunk to WebP in the browser before upload (`shrinkImage` in `media.ts`); animated files go up untouched, and size limits apply to what is stored. Why: pages stay light without breaking GIFs.
- The administration log is filtered in the database query (who, action group via `LOG_GROUPS` in `admin-log.ts`, dates), not in the browser. Why: the screen only loads the latest 200 rows.
- Stickers live in `stickers` + owner-only `sticker_saves`; the saved count is a trigger-kept column, and a chat message may only carry a sticker its author saved (database trigger); only the creator may delete one (`canDeleteSticker` mirrors the policy). Why: nobody sees who saved what, and counts cannot be forged.
- Community invitations are created only by `invite_to_community`; joining clears them. Why: the database checks membership, approval and blocks.
- What a signed-in person sees first (waiting, welcome notice, site) is decided by `entryScreen` (`me.ts`) from `profiles.status` and `welcomed_at`. Why: the welcome shows once per account, on any device.
- Chat audio is recorded in the browser, heard first and uploaded only on send (`VoiceRecorder`, `src/lib/audio.ts`); the message row stores the path and length, both checked by table constraints. Why: recorded files often carry no duration, and nothing leaves the device before the member sends.
- A post may carry a sticker, a recorded audio and a catalogue song; a wiki only a sticker. Post music is found by name with `MusicPicker searchOnly`, stores its chosen preview excerpt through `songColumns`, and renders with the profile's `LazyMusic` card; existing `music_spotify_id` rows still render in Spotify's player. `content_check_sticker` lets authors use only stickers they saved. Why: no link is required for a new post, playback stays consistent with profiles, and old posts remain readable.
