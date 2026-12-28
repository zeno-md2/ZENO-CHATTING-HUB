# ZENO first-owner setup

1. Deploy the project and create your own account through `/signup`.
2. In Supabase Dashboard, open **Authentication → Users**.
3. Copy the UUID for your account.
4. Open **SQL Editor** and run this command, replacing the placeholder with your UUID:

```sql
update public.profiles
set role = 'owner'
where id = 'PASTE-YOUR-AUTH-USER-UUID-HERE';
```

5. Sign out of ZENO and sign back in, then open `/admin`.

## Role rules

- `owner`: can grant user, moderator, and admin roles; can restrict/unrestrict non-owner accounts.
- `admin`: can grant user or moderator roles; can restrict/unrestrict non-owner accounts.
- `moderator`: can access the admin workspace and inspect account records, but cannot change roles or restrict accounts.
- `user`: regular account.

The owner role cannot be assigned through the browser or the admin RPC. Assign the first owner manually in the Supabase SQL Editor.

## Security notes

- Never place the Supabase `service_role` key in frontend code, GitHub, or any `NEXT_PUBLIC_` variable.
- The app uses the Supabase publishable/anon key in the browser. Row Level Security protects private data.
- The admin UI is not the security boundary. Database RLS and the security-definer RPC functions enforce permissions.
