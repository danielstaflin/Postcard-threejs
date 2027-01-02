import type { Id } from './_generated/dataModel';
import { httpAction, internalMutation } from './_generated/server';
import { assetVersion, assets } from './letterAssets.generated';

/**
 * Postling's front page, <site>/: the film and the way to the App Store. The
 * page is built from web/home (npm run letter:build). Two settings on the
 * deployment fill it in, so neither needs a code change:
 *
 * - APP_STORE_URL: the app's page once Apple has released it. Until it's set
 *   the page says "Coming soon", and letters don't offer to write one back.
 * - HOME_FILM: the film in file storage, put there by npm run home:film.
 */
export function appStoreUrl(): string | null {
  const url = process.env.APP_STORE_URL ?? '';
  return /^https:\/\/apps\.apple\.com\/[\w\-./%?=&]+$/.test(url) ? url : null;
}

const FILM_STORY =
  'A short film with captions and no sound. You could just text it. Or make Grandma a card: write all over it. Someone called Ella tapes a photo of a jam jar to the back, types a few words, and circles the jar and draws a heart with a finger. Press the wax. Wait for the dove. It takes all night. Totally unnecessary. She’ll love it. For when you’re just thinking of someone.';

export const home = httpAction(async (ctx, req) => {
  const dir = `/w/${assetVersion}`;
  const id = process.env.HOME_FILM;
  // A mistyped setting should cost the film, not the page.
  const film = id ? await ctx.storage.getUrl(id as Id<'_storage'>).catch(() => null) : null;
  const store = appStoreUrl();
  const parts: Record<string, string> = {
    SITE: `https://${new URL(req.url).host}`,
    ASSETS: dir,
    FILM: film
      ? `<video muted loop playsinline preload="auto" poster="${dir}/film.jpg" src="${film.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" aria-label="The Postling film" aria-describedby="story"></video><button id="play" type="button" hidden>Play</button><p id="story" hidden>${FILM_STORY}</p>`
      : `<img src="${dir}/film.jpg" alt="You could just text it.">`,
    STORE: store ? `<a class="store" href="${store.replace(/&/g, '&amp;')}">Get it on the App Store</a>` : '<p class="store">Coming soon to the App Store</p>',
  };
  return new Response(
    (assets['home.html']?.body ?? '').replace(/\{\{(\w+)\}\}/g, (_, name: string) => parts[name] ?? ''),
    {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=300',
        'x-content-type-options': 'nosniff',
        'content-security-policy':
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self'; media-src 'self' https://*.convex.cloud; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      },
    },
  );
});

/** Where scripts/upload-home-film.mjs puts the film. File storage can send it piece by piece, which iPhones need. */
export const filmUpload = internalMutation({
  args: {},
  handler: async (ctx) => ctx.storage.generateUploadUrl(),
});
