# Lib

- Errors shown to members go through `friendlyError` (`errors.ts`); the query and mutation caches in `src/router.tsx` toast anything a screen does not handle itself. Why: no raw English database errors, no silent failures.
- Still photos are shrunk to WebP in the browser before upload (`shrinkImage` in `media.ts`); animated files go up untouched, and size limits apply to what is stored. Why: pages stay light without breaking GIFs.
- The administration log is filtered in the database query (who, action group via `LOG_GROUPS` in `admin-log.ts`, dates), not in the browser. Why: the screen only loads the latest 200 rows.
