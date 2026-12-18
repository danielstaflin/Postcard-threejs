# Postling backend (Supabase)

Not deployed yet. The app runs on mock data until `EXPO_PUBLIC_SUPABASE_URL` is set.

## What's here

- `migrations/20261218000000_init.sql`: profiles, push tokens, cards, card blocks, the `letters` storage bucket and every access rule.
- `migrations/20261218000100_delivery_schedule.sql`: a pg_cron job that calls the `deliver` function every minute.
- `functions/deliver/`: takes due cards and sends the "a letter has arrived" push through Expo.

## Rules the database enforces

- Anyone with a link sees only the sealed envelope (`sealed_card`): sender name, who it's for, the look, when it lands.
- The first signed-in person to claim a link owns it (`claim_card`). If the sender set `recipient_contact`, only that email or phone can claim it. A forwarded link opens for no one else.
- Photos and the story (`card_blocks`, storage) are readable by the sender, and by the recipient only once `arrives_at` has passed. The cron job only sends the push; it doesn't unlock anything.
- A card can't change after `send_card`.

## Setting up a project

1. Create a Supabase project, then link it: `npx supabase link --project-ref <ref>`.
2. `npx supabase db push` to apply the migrations.
3. In the SQL editor, store the two secrets the schedule reads:
   ```sql
   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
   select vault.create_secret('<service role key>', 'service_role_key');
   ```
4. `npx supabase functions deploy deliver --no-verify-jwt` (the function checks the service key itself).
5. In Auth, turn on email OTP and phone OTP (phone needs an SMS provider such as Twilio).
6. Put the project URL and anon key in the app's `.env.local`.
