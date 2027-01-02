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
a{color:#A34725}
</style></head><body><main>${body}</main></body></html>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } },
  );

const env = (k: string) => (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env[k]?.trim();

const contact = () => {
  const email = env('SUPPORT_EMAIL');
  return email ? `<a href="mailto:${email}">${email}</a>` : 'the contact address on our App Store page';
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Who runs Postling, from the deployment's OPERATOR_NAME and OPERATOR_ADDRESS
 * settings (the address may use " | " for line breaks). Until they are set,
 * the pages give only the contact address.
 */
const operator = () => {
  const name = env('OPERATOR_NAME');
  const address = env('OPERATOR_ADDRESS');
  if (!name) return `<p>Postling is run from Denmark. You can reach the person responsible at ${contact()}.</p>`;
  const lines = [name, ...(address ? address.split('|').map((l) => l.trim()) : [])].map(esc).join('<br>');
  return `<p>${lines}<br>${contact()}</p>`;
};

export const privacy = httpAction(async () =>
  page(
    'Privacy policy',
    `<h1>Privacy policy</h1>
<p class="muted">Last updated 2 January 2027</p>
<p>Postling sends slow letters between people. We keep only what is needed to deliver your letters, and we never sell it, show ads or track you across other apps or websites.</p>

<h2>What we keep</h2>
<ul>
<li><b>Your letters:</b> what you put on a card (photos, videos, words, drawings, handwriting, your signature and any recordings of your voice), what you write on its envelope, such as the town and weather in the postmark or when to open it, how you dressed it, who it is from and who it is for (the names you type), and when it was sent and lands.</li>
<li><b>Lines from people who sign your card first</b>, if you pass it round: the name they type and what they draw. They stay on our server until you take the card back, or for a week at most. After that they are only on the card.</li>
<li><b>A device key:</b> Postling has no accounts. Your phone makes a random private key; we store only a scrambled (hashed) form of it, so we can tell which letters are yours.</li>
<li><b>A cookie</b>, if you open a letter in a browser. It holds that same kind of key, so the letter stays yours in that browser. It is not used for anything else.</li>
<li><b>A notification token</b>, if you allow notifications in the app or in a browser, so we can tell you when a letter lands.</li>
<li><b>Reports and blocks</b> you make about letters you received.</li>
</ul>
<p>We do not collect your contacts, email address, location or phone number, and Postling has no analytics or advertising tools.</p>

<p>The microphone records only while you hold the seal to speak. The town in a postmark is what you type; Postling never looks up where you are. A card you haven’t finished, and your saved signature, stay on your phone until you send a card or delete the app.</p>

<h2>Why we may use it</h2>
<ul>
<li><b>To deliver your letters</b>, keep them yours and tell you when one lands. We need this to give you the service you asked for (GDPR article 6(1)(b)).</li>
<li><b>The name of the person a letter is for</b>, which you type in. We keep it so the letter can show who it is for; that is in your and their legitimate interest (article 6(1)(f)).</li>
<li><b>To keep Postling safe:</b> to check letters for words we don't allow, to look at letters that are reported, and to remove letters and stop senders who break the <a href="/terms">terms</a>. That is our legitimate interest in a safe service (article 6(1)(f)).</li>
</ul>
<p>We don't ask for your consent for any of this, and we don't use your letters for anything else.</p>

<h2>Who can see a letter</h2>
<p>Only you, and the first person who opens its link and says it is for them. Anyone else who opens a forwarded link is turned away. That person can use a private link of their own to read the letter on their other devices. Before a letter lands, only who it is from and for is shown, never what is inside. People you ask to sign a card see who it is for and what the others wrote, not the card itself. We look at a letter's content only if it is reported to us.</p>

<h2>Where it is stored</h2>
<p>Letters are stored with our hosting provider, Convex, on servers in the European Union (Ireland). Notifications are sent through Expo and Apple's push service, or through your browser maker's push service if you asked for them in a browser.</p>

<h2>How long we keep it</h2>
<p>Until you delete it. In the app, go to <b>About &rsaquo; Delete my data</b> to remove every letter you sent (with its photos, videos and voices), your name, your signature and your blocks straight away. Letters you sent then disappear for the people who got them too.</p>

<h2>Children</h2>
<p>You need to be 13 or older to use Postling. If you are under 15, ask a parent first. Younger children can write letters together with a parent, on the parent's phone.</p>

<h2>Your rights</h2>
<p>You can ask us what we hold about you, or to correct or delete it, by writing to ${contact()}. If you are in the EU or UK you can also complain to your data protection authority.</p>

<h2>Who is responsible</h2>
${operator()}

<h2>Changes</h2>
<p>If this policy changes, we will update this page and the date at the top.</p>`,
  ),
);

export const support = httpAction(async () =>
  page(
    'Help',
    `<h1>Help</h1>
<h2>Sending a letter</h2>
<p>Tap <b>Write a card</b>, choose a front photo, then turn the card over. Write on it with your finger, type words, tape on photos and short videos, or lift a drawing or handwriting off real paper. Hold the seal under <b>Voice</b> to record up to 20 seconds. Then address the envelope, pick when it lands, and press the wax. Then send the link through any messaging app. The first person who opens the link gets the letter, so send it only to them.</p>
<h2>Letting others sign it</h2>
<p>On the envelope, tap <b>Let others sign it first</b> and send the link round. Everyone gets a strip of paper in their browser to write on. Put their lines on the card before you seal it; the link then stops working.</p>
<h2>“Open when…”</h2>
<p>Under <b>When to open it</b> you can write a day of its own on the envelope, such as “when you miss home”. The letter lands right away and waits. Whoever gets it decides when that day is.</p>
<h2>Receiving a letter</h2>
<p>Open the link in any browser, or in Postling if you have it. Tap <b>It’s for me</b> and the letter is yours. You'll see who it is from and when it lands, and you can ask to be told. When it lands, a dove brings it in and you break the seal.</p>
<h2>The letter says it's for someone else</h2>
<p>A letter opens only where it was first opened. Go back to that phone or browser, or use the private link from there (<b>Open it somewhere else</b>). If that's gone, ask the sender to open the letter in Postling, tap <b>More</b> and then <b>They can't open it?</b>, which lets the link work once more.</p>
<h2>A letter that bothers you</h2>
<p>In the app, open the letter, tap <b>More</b> and then <b>Report or block</b>. In a browser, tap <b>Report this letter</b> at the bottom. Reports reach us and we look at them within a day. Blocking hides that sender's letters and stops new ones.</p>
<h2>Deleting your data</h2>
<p>Go to <b>About &rsaquo; Delete my data</b>. See the <a href="/privacy">privacy policy</a> for what that removes.</p>
<h2>Contact</h2>
<p>Write to ${contact()}. We usually answer within two days.</p>
<p class="muted"><a href="/terms">Terms</a> · <a href="/privacy">Privacy policy</a></p>`,
  ),
);

export const terms = httpAction(async () =>
  page(
    'Terms',
    `<h1>Terms</h1>
<p class="muted">Last updated 2 January 2027</p>
<p>Postling is for sending kind, personal letters to people you know. By sending a letter you agree to these terms. They are short, so please read them.</p>

<h2>Who can use Postling</h2>
<p>You need to be 13 or older. If you are under 15, ask a parent first. Postling is free.</p>

<h2>What you may send</h2>
<p>Send only what you would be glad for the person to keep. Don't send letters that:</p>
<ul>
<li>harass, threaten, bully or frighten someone, or that the person has asked you not to send</li>
<li>attack people for who they are, such as their race, religion, sexuality, gender or disability</li>
<li>contain nudity or sexual content, or any sexual content involving a child</li>
<li>show or encourage violence, self-harm or anything illegal</li>
<li>use photos, videos, voices or words you don't have the right to share, or that show someone who would not want to be in them</li>
<li>are spam, ads, scams or links meant to trick someone</li>
</ul>
<p>We don't tolerate any of this. Postling checks the words in every letter and holds back letters with words we don't allow.</p>

<h2>Blocking and reporting</h2>
<p>In the app, <b>Report or block</b> is under <b>More</b> on every letter you get. It lets you report it to us, block its sender, or both. Blocking hides every letter from that sender and stops new ones from opening for you. The sender isn't told. In a browser, <b>Report this letter</b> is at the bottom.</p>

<h2>What we remove</h2>
<p>We look at every report within a day. If a letter breaks these terms, we delete it for everyone. If someone breaks them on purpose or more than once, we delete all their letters and stop them sending more. We may also remove letters we find in other ways that break these terms, and we report illegal content to the police where the law asks us to.</p>

<h2>Your letters</h2>
<p>What you put in a letter stays yours. You let us store it and show it to the person it is for, only so Postling can deliver it. You can delete everything you sent under <b>About &rsaquo; Delete my data</b>.</p>

<h2>The service</h2>
<p>We work hard to deliver every letter on time, but Postling is offered as it is, and we can't promise it will never be down or late. We may change or stop Postling; if we stop it, we will tell you first so you can save your letters. Nothing in these terms takes away rights you have by law as a consumer.</p>

<h2>Changes and contact</h2>
<p>If these terms change, we update this page and the date at the top. Questions go to ${contact()}.</p>
${operator()}
<p class="muted"><a href="/privacy">Privacy policy</a> · <a href="/support">Help</a></p>`,
  ),
);
