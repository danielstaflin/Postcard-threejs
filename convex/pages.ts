import { httpAction } from './_generated/server';

/**
 * The privacy policy and help page the App Store listing links to. Served from
 * the Convex site until Postling has its own domain. The contact address is the
 * deployment's SUPPORT_EMAIL setting (npx convex env set SUPPORT_EMAIL ...).
 */
const page = (title: string, body: string) =>
  new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Postling</title>
<style>
body{margin:0;background:#F3EEE6;color:#2A2623;font:17px/1.6 system-ui,-apple-system,sans-serif}
main{max-width:640px;margin:0 auto;padding:40px 22px 80px}
h1{font:400 34px/1.2 Georgia,serif;margin:0 0 8px}
h2{font:400 22px/1.3 Georgia,serif;margin:32px 0 8px}
p,li{color:#3d3631}
.muted{color:#6B6159;font-size:15px}
a{color:#B5532F}
</style></head><body><main>${body}</main></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } },
  );

const contact = () => {
  const email = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SUPPORT_EMAIL;
  return email ? `<a href="mailto:${email}">${email}</a>` : 'the contact address on our App Store page';
};

export const privacy = httpAction(async () =>
  page(
    'Privacy policy',
    `<h1>Privacy policy</h1>
<p class="muted">Last updated 27 December 2026</p>
<p>Postling sends slow letters between people. We keep only what is needed to deliver your letters, and we never sell it, show ads or track you across other apps or websites.</p>

<h2>What we keep</h2>
<ul>
<li><b>Your letters:</b> the photos, videos, words and handwriting you put on a card, how you dressed it, who it is from and who it is for (the names you type), and when it was sent and lands.</li>
<li><b>A device key:</b> Postling has no accounts. Your phone makes a random private key; we store only a scrambled (hashed) form of it, so we can tell which letters are yours.</li>
<li><b>A cookie</b>, if you open a letter in a browser. It holds that same kind of key, so the letter stays yours in that browser. It is not used for anything else.</li>
<li><b>A notification token</b>, if you allow notifications in the app or in a browser, so we can tell you when a letter lands.</li>
<li><b>Reports and blocks</b> you make about letters you received.</li>
</ul>
<p>We do not collect your contacts, location, email address or phone number, and Postling has no analytics or advertising tools.</p>

<h2>Who can see a letter</h2>
<p>Only you, and the first person who opens its link and says it is for them. Anyone else who opens a forwarded link is turned away. That person can use a private link of their own to read the letter on their other devices. Before a letter lands, only who it is from is shown, never what is inside. We look at a letter's content only if it is reported to us.</p>

<h2>Where it is stored</h2>
<p>Letters are stored with our hosting provider, Convex, on servers in the European Union (Ireland). Notifications are sent through Expo and Apple's push service, or through your browser maker's push service if you asked for them in a browser.</p>

<h2>How long we keep it</h2>
<p>Until you delete it. In the app, go to <b>About and privacy &rsaquo; Delete my data</b> to remove every letter you sent (with its photos and videos), your name and your blocks straight away. Letters you sent then disappear for the people who got them too.</p>

<h2>Children</h2>
<p>Postling is not meant for children under 13 on their own. Children can use it together with a parent.</p>

<h2>Your rights</h2>
<p>You can ask us what we hold about you, or to correct or delete it, by writing to ${contact()}. If you are in the EU or UK you can also complain to your data protection authority.</p>

<h2>Changes</h2>
<p>If this policy changes, we will update this page and the date at the top.</p>`,
  ),
);

export const support = httpAction(async () =>
  page(
    'Help',
    `<h1>Help</h1>
<h2>Sending a letter</h2>
<p>Tap <b>Write a card</b>, choose a front photo, fill the back with words, photos, short videos and handwriting, dress the envelope and pick when it lands. Then send the link through any messaging app. The first person who opens the link gets the letter, so send it only to them.</p>
<h2>Receiving a letter</h2>
<p>Open the link in any browser, or in Postling if you have it. Tap <b>It’s for me</b> and the letter is yours. You'll see who it is from and when it lands, and you can ask to be told. When it lands, a dove brings it in and you break the seal.</p>
<h2>The letter says it's for someone else</h2>
<p>A letter opens only where it was first opened. Go back to that phone or browser, or use the private link from there (<b>Open it somewhere else</b>). If that's gone, ask the sender to open the letter in Postling and tap <b>They can't open it?</b>, which lets the link work once more.</p>
<h2>A letter that bothers you</h2>
<p>At the bottom of a letter, tap <b>Report or block</b>. Reports reach us and we look at them within a day. Blocking hides that sender's letters and stops new ones.</p>
<h2>Deleting your data</h2>
<p>Go to <b>About and privacy &rsaquo; Delete my data</b>. See the <a href="/privacy">privacy policy</a> for what that removes.</p>
<h2>Contact</h2>
<p>Write to ${contact()}. We usually answer within two days.</p>`,
  ),
);
