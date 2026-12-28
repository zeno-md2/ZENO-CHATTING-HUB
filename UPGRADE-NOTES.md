# ZENO Chatting Hub UI upgrade

This upgrade preserves the existing Next.js routes, Supabase client, authentication flows, profile queries, message queries, and admin RPC calls.

## Included
- New Midnight Black / Neon Blue / Soft Violet glassmorphism theme across the existing app, auth pages, and admin page.
- Responsive desktop and mobile wallpaper backgrounds with no text or watermark.
- Transparent ZENO emblem used on login, signup, app loading/branding, and browser icon.
- Existing login, signup, password reset, private text messaging, realtime message subscription, and admin role actions are retained.

## Added assets
- `public/zeno-logo.png`
- `public/zeno-desktop.jpg`
- `public/zeno-mobile.jpg`

## Important
This is the visual/theme upgrade only. Message hold actions (pin/star/delete/forward/reactions), profile editing/upload, font/theme preferences, and WebRTC voice/video calling are not implemented by this package yet. Those require database/storage policy changes and feature-specific UI/code. No Supabase schema or credentials were changed.

Keep your existing Vercel environment variables. Do not replace `.env` with `.env.example`.
