# ZENO CHATTING HUB v3

Cyber Aurora chat interface built with Next.js App Router and Supabase.

## Included in this release

- Separate `/login` and `/signup` routes using Supabase email/password authentication.
- Password-reset email flow.
- Profiles created by a database trigger.
- Registered-user discovery.
- One-to-one private text messaging stored in Supabase.
- Realtime incoming-message updates through Supabase Realtime.
- Database Row Level Security for private messages and profile access.
- Owner/admin/moderator workspace at `/admin`.
- Owner/admin account restrictions and role management through database RPC functions.
- Responsive desktop and mobile layout.
- iOS emoji font CSS integration using the existing Supabase Storage object URL.

## 1. Supabase setup

1. Open your existing Supabase project.
2. Open **SQL Editor**.
3. Run the complete `supabase/schema.sql` file.
4. Check **Database → Publications** and confirm `messages` is included in `supabase_realtime` (the SQL attempts to add it safely).
5. In **Authentication → URL Configuration**, set your Site URL to your deployed Vercel URL. Add your local and deployed URLs to Redirect URLs, for example:
   - `http://localhost:3000/**`
   - `https://YOUR-VERCEL-DOMAIN.vercel.app/**`

The schema upgrades the original `profiles` and `messages` tables without intentionally deleting existing accounts or messages.

## 2. Local setup

1. Copy `.env.example` to `.env.local`.
2. Fill in your Supabase Project URL and publishable/anon key.
3. Do not use the service-role key.
4. Install dependencies and start:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## 3. First owner account

1. Open `/signup` and create your account.
2. Confirm your email if Supabase email confirmation is enabled.
3. Find your account UUID in Supabase **Authentication → Users**.
4. Follow `supabase/OWNER_SETUP.md` to assign the first owner role.
5. Sign out and sign back in, then open `/admin`.

## 4. GitHub update

1. Download and extract this ZIP.
2. Open your existing `ZENO-CHATTING-HUB` repository.
3. Upload the contents inside the `zeno-real` folder to the repository root, keeping the folder structure.
4. Allow GitHub to replace the existing files.
5. Confirm `app/login/page.tsx` and `app/signup/page.tsx` exist in the repository.

Do not upload `.env.local`.

## 5. Vercel deployment

1. Open your existing Vercel project.
2. Go to **Settings → Environment Variables**.
3. Add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Add them for Production and Preview (and Development if needed).
5. Redeploy the latest deployment.

## 6. iOS emoji font

The stylesheet points to the existing public Storage object:

`https://nqzkazldqocijqzribmu.supabase.co/storage/v1/object/public/zeno-assets/unofficial_iOS18_S.ttf`

The object must remain in a public bucket at that exact path. The browser downloads the font when it is used. Font rendering depends on browser and operating-system support; this cannot guarantee identical iOS emoji rendering on every device.

## Current scope and honest limitations

This release implements email/password auth, direct text messages, realtime inserts, profile discovery, and the account controls listed above.

It does not claim to implement group chats, file/media uploads, voice/video calls, message editing/deletion, typing indicators, read receipts, push notifications, or a full notification center. Those require additional schema and UI work.

Supabase email delivery, authentication redirect configuration, Realtime publication, Storage bucket visibility, and Vercel environment variables must be configured in the user's own Supabase/Vercel projects. The ZIP cannot verify those external settings.
