# ZENO CHATTING HUB

A Next.js starter for the ZENO Chat UI. Includes a responsive chat interface, an admin dashboard visual preview, and the supplied iOS emoji font.

## Run locally

1. Install Node.js 20.9+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and add your Supabase project URL and anon key.
4. Run `npm run dev` and open `http://localhost:3000`.

## Deploy to Vercel

Push this folder to a GitHub repository, import the repository in Vercel, and add the same environment variables in Project Settings → Environment Variables.

## Important current status

This is the first UI scaffold, not a production chat service yet. The conversations are demo content held in browser state. Authentication, database tables, realtime messaging, file uploads, role-protected admin actions, moderation, and server-side owner bootstrap still need to be connected to Supabase before launch.

The supplied emoji font is stored at `public/fonts/ios-emoji.ttf`. Browser/Android support for this color emoji font must be tested on target devices; CSS font declarations do not guarantee every browser will render embedded color glyphs identically.
