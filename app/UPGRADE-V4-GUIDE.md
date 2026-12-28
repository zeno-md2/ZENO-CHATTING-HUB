# ZENO Chatting Hub v4 upgrade

This package keeps the existing Next.js/Supabase project and adds a first set of database-backed chat/profile interactions.

## Included in this package
- Long-press / right-click message action sheet.
- Emoji reactions stored in `public.message_reactions`.
- Multi-message selection, forward to a username, and delete own selected messages.
- Pin/unpin and star/unstar flags on messages.
- Edit and delete own messages (requires the additive SQL migration).
- Profile display-name, username, bio, font-style editor.
- Profile avatar upload using the `zeno-avatars` Supabase Storage bucket.
- Existing login, signup, admin routes, Supabase client and existing wallpaper/logo assets retained.

## Apply safely
1. Make a GitHub branch or download a backup of the current repository.
2. Replace the files from this ZIP in the matching paths. Do not replace `.env.local` (it is not included).
3. Keep your current Vercel environment variables unchanged.
4. In Supabase SQL Editor, run `supabase/UPGRADE_V4_FEATURES.sql` once. It is additive and does not drop existing tables or data.
5. Deploy to a preview first and test with two accounts before promoting to production.

## Important limitations
This is not a complete WhatsApp clone yet. Group chats, group polls, status/stories, voice/video calling, read receipts, typing indicators, media/voice-message sending, archive/block/report, disappearing messages and end-to-end encryption are not implemented in this release. Reply currently inserts a quoted text prefix, not a relational reply thread. Star and pin flags are currently message-level flags, not per-user/per-chat preferences. The font selector stores the selected style but the current release does not yet apply every font choice to the whole interface.

## Existing files to preserve
- `.env.example`: keep current keys; update only if a future feature adds a documented variable.
- `.env.local`: never overwrite or commit.
- `package.json`: preserved; no new dependencies required.
- `lib/supabase.ts`: preserved.
- `app/login/page.tsx`, `app/signup/page.tsx`, `app/admin/page.tsx`: preserved.
- `supabase/schema.sql`: preserved; do not rerun it for this upgrade.

## Storage
The migration creates the `zeno-avatars` public bucket if absent and applies owner-folder policies. Avatar upload requires Supabase Storage to be enabled.
