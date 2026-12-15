# Components

- Anything that cannot be undone asks first through `confirmAction` (`confirm.tsx`, host mounted in the root route), never `window.confirm`. Why: one look and wording for every confirmation.
- "Loading" is always the `Loading` component (`loading.tsx`). Why: one look everywhere.
- Post, quiz and wiki audio comments use `CommentAudio` with `VoiceRecorder` and `saveCommentAudio`; audio is uploaded only on send, and failed inserts remove the file. Why: one preview-before-send flow with no orphaned uploads.

- User avatars use `UserAvatar`: round image/fallback independently of the frame overlay; author queries include `avatar_frame` and pass it through. Why: frames must not expose square photos or disappear outside profiles.
