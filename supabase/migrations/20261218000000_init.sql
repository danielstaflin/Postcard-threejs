-- Postling v1 schema.
-- Rules this enforces on the server, not the phone:
--   * A card's content (photos, story) is readable by its sender, and by its
--     recipient only once arrives_at has passed.
--   * A card is bound to the first signed-in person who claims its link
--     (or only to recipient_contact, when the sender set one). Nobody else
--     can claim or read it, so a forwarded link opens for no one.
--   * Anyone holding the link sees only the sealed envelope: sender's name,
--     who it's for, the look and when it lands.

create extension if not exists pgcrypto;

-- People --------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "read own profile" on public.profiles
  for select using (id = auth.uid());
create policy "create own profile" on public.profiles
  for insert with check (id = auth.uid());
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create table public.push_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

alter table public.push_tokens enable row level security;

create policy "manage own push tokens" on public.push_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cards ---------------------------------------------------------------------

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  -- Short code in the link: postling.app/c/<code>. Unguessable, not secret on its own.
  code text not null unique default encode(gen_random_bytes(9), 'base64'),
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 60),
  -- What the sender calls the recipient ("Grandma"). Shown on the envelope.
  recipient_label text not null check (char_length(recipient_label) between 1 and 60),
  -- Optional lock: only this email or E.164 phone number may claim the card.
  recipient_contact text,
  look jsonb not null,
  sent_at timestamptz,
  arrives_at timestamptz not null,
  recipient_id uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  pushed_at timestamptz,
  hearted_at timestamptz,
  created_at timestamptz not null default now(),
  check (recipient_id is null or recipient_id <> sender_id)
);

-- Base64 can contain "/" and "+": keep codes URL-safe.
create or replace function public.url_safe_code() returns trigger
language plpgsql as $$
begin
  new.code := translate(new.code, '/+=', '_-');
  return new;
end $$;

create trigger cards_url_safe_code before insert on public.cards
  for each row execute function public.url_safe_code();

create index cards_sender_idx on public.cards (sender_id, created_at desc);
create index cards_recipient_idx on public.cards (recipient_id, arrives_at desc);
create index cards_due_idx on public.cards (arrives_at) where pushed_at is null and recipient_id is not null;

alter table public.cards enable row level security;

create policy "sender reads own cards" on public.cards
  for select using (sender_id = auth.uid());
create policy "recipient reads claimed cards" on public.cards
  for select using (recipient_id = auth.uid());
create policy "sender creates cards" on public.cards
  for insert with check (sender_id = auth.uid() and recipient_id is null);
-- Senders may edit a draft until it's sent. After that the card is sealed.
create policy "sender edits drafts" on public.cards
  for update using (sender_id = auth.uid() and sent_at is null)
  with check (sender_id = auth.uid() and recipient_id is null);

-- The story on the back, one row per block, in order. Block 0 is the front photo.
create table public.card_blocks (
  card_id uuid not null references public.cards (id) on delete cascade,
  position int not null check (position >= 0),
  kind text not null check (kind in ('front', 'photo', 'photo_pair', 'text', 'handwriting')),
  body text,
  -- Storage object paths in the "letters" bucket: <card_id>/<file>.
  images text[] not null default '{}',
  -- [width, height] per image, so layouts don't jump while photos load.
  sizes int[] not null default '{}',
  primary key (card_id, position)
);

alter table public.card_blocks enable row level security;

create or replace function public.can_read_card(p_card uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cards c
    where c.id = p_card
      and (c.sender_id = auth.uid()
           or (c.recipient_id = auth.uid() and c.arrives_at <= now()))
  );
$$;

create or replace function public.is_draft_of_mine(p_card uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cards c
    where c.id = p_card and c.sender_id = auth.uid() and c.sent_at is null
  );
$$;

create policy "read blocks once arrived" on public.card_blocks
  for select using (public.can_read_card(card_id));
create policy "write blocks of own drafts" on public.card_blocks
  for all using (public.is_draft_of_mine(card_id)) with check (public.is_draft_of_mine(card_id));

-- Sending, sealed view, claiming, hearts -------------------------------------

-- Seals a draft: from now on nothing in it can change.
create or replace function public.send_card(p_card uuid) returns public.cards
language plpgsql security definer set search_path = public as $$
declare
  c public.cards;
begin
  update public.cards set sent_at = now()
  where id = p_card and sender_id = auth.uid() and sent_at is null
  returning * into c;
  if c.id is null then
    raise exception 'not your draft' using errcode = '42501';
  end if;
  return c;
end $$;

-- What the link shows to anyone, signed in or not: never content.
create or replace function public.sealed_card(p_code text)
returns table (code text, sender_name text, recipient_label text, look jsonb, sent_at timestamptz, arrives_at timestamptz, claimed boolean)
language sql stable security definer set search_path = public as $$
  select c.code, c.sender_name, c.recipient_label, c.look, c.sent_at, c.arrives_at, c.recipient_id is not null
  from public.cards c
  where c.code = p_code and c.sent_at is not null;
$$;

-- Binds the card to the caller the first time. Returns one of:
-- claimed, already_yours, not_for_you, own_card, not_found.
create or replace function public.claim_card(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  c public.cards;
  me uuid := auth.uid();
  my_email text;
  my_phone text;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;

  select * into c from public.cards where code = p_code and sent_at is not null for update;
  if c.id is null then return 'not_found'; end if;
  if c.sender_id = me then return 'own_card'; end if;
  if c.recipient_id = me then return 'already_yours'; end if;
  if c.recipient_id is not null then return 'not_for_you'; end if;

  if c.recipient_contact is not null then
    select lower(email), phone into my_email, my_phone from auth.users where id = me;
    if lower(c.recipient_contact) is distinct from my_email
       and ltrim(c.recipient_contact, '+') is distinct from ltrim(my_phone, '+') then
      return 'not_for_you';
    end if;
  end if;

  update public.cards set recipient_id = me, claimed_at = now() where id = c.id;
  return 'claimed';
end $$;

create or replace function public.heart_card(p_card uuid) returns void
language sql security definer set search_path = public as $$
  update public.cards set hearted_at = coalesce(hearted_at, now())
  where id = p_card and recipient_id = auth.uid() and arrives_at <= now();
$$;

-- Delivery ------------------------------------------------------------------

-- Called every minute by the "deliver" Edge Function (service role only).
-- Marks due, claimed cards as pushed and returns who to notify.
create or replace function public.take_due_cards()
returns table (card_id uuid, code text, sender_name text, recipient_id uuid)
language sql security definer set search_path = public as $$
  update public.cards c set pushed_at = now()
  where c.pushed_at is null and c.recipient_id is not null and c.sent_at is not null and c.arrives_at <= now()
  returning c.id, c.code, c.sender_name, c.recipient_id;
$$;

revoke all on function public.take_due_cards() from public, anon, authenticated;
grant execute on function public.sealed_card(text) to anon, authenticated;
grant execute on function public.claim_card(text), public.send_card(uuid), public.heart_card(uuid) to authenticated;
revoke all on function public.can_read_card(uuid), public.is_draft_of_mine(uuid) from anon;

-- Photo storage -------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('letters', 'letters', false)
on conflict (id) do nothing;

create policy "senders upload to own drafts" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'letters' and public.is_draft_of_mine(((storage.foldername(name))[1])::uuid));

create policy "read letter photos once arrived" on storage.objects
  for select to authenticated
  using (bucket_id = 'letters' and public.can_read_card(((storage.foldername(name))[1])::uuid));
