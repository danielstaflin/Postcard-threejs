// Runs every minute (see migrations/..._delivery_schedule.sql).
// Takes the cards whose arrival time has passed and pushes "a letter has
// arrived" to their recipients through the Expo push service.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

type Due = { card_id: string; code: string; sender_name: string; recipient_id: string };

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!serviceKey || auth !== `Bearer ${serviceKey}`) return new Response('forbidden', { status: 403 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey, { auth: { persistSession: false } });

  const { data: due, error } = await db.rpc('take_due_cards');
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const cards = (due ?? []) as Due[];
  if (cards.length === 0) return Response.json({ delivered: 0 });

  const { data: tokens, error: tokenError } = await db
    .from('push_tokens')
    .select('user_id, token')
    .in('user_id', [...new Set(cards.map((c) => c.recipient_id))]);
  if (tokenError) return Response.json({ error: tokenError.message }, { status: 500 });

  const messages = cards.flatMap((c) =>
    (tokens ?? [])
      .filter((t) => t.user_id === c.recipient_id)
      .map((t) => ({
        to: t.token,
        title: `A letter from ${c.sender_name}`,
        body: 'It just landed. Open it when you have a quiet moment.',
        data: { url: `/c/${c.code}` },
        sound: 'default',
      })),
  );

  // Expo accepts up to 100 messages per request.
  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    if (!res.ok) console.error('expo push failed', res.status, await res.text());
  }

  return Response.json({ delivered: cards.length, pushes: messages.length });
});
