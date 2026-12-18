-- Runs the "deliver" Edge Function every minute.
-- Needs two Vault secrets, set once per project (see supabase/README.md):
--   project_url       https://<project-ref>.supabase.co
--   service_role_key  the project's service role key
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'deliver-due-cards',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/deliver',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    ),
    body := '{}'::jsonb
  );
  $$
);
