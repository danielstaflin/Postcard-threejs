# Postling

Slow, private postcards. One photo on the front, a story on the back, sealed
and carried by a dove, arriving when the sender chose.

The build plan is the [Postling v1 build plan](https://claude.ai/artifact/BUkkFxrKUa97HHVqtoMGkk).
This repository is v1, built from scratch (nothing is carried over from the
old Postcard app).

## Run it

```sh
npm install
npx expo start          # then press i, a or w
```

The app runs on sample data unless `EXPO_PUBLIC_CONVEX_URL` is set (see `.env.example`); EAS builds set it in `eas.json`. Deploy the backend with `npx convex deploy` (or `npx convex dev` while working on it).
Native modules (WebView, haptics, SQLite) need a development build rather
than Expo Go: `npx eas-cli@latest build --profile development`.

Checks: `npm run typecheck` and `npm run lint`.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Screens (Expo Router). `c/[code]` is where a card link lands, in the app and on the web. `dev/scene` is the frame-rate check for the 3D scene. |
| `src/data/` | The one seam between screens and the backend (`service.ts`), its mock, and the card types. |
| `src/hand/` | The handmade card: what it can hold, where everything goes, and how it's drawn. Plain TypeScript, shared by the app, the 3D scene, the browser letter and the server. |
| `src/scene/` | The seal / send / open scene: a WebView on phones, an iframe on the web, and the message protocol between app and scene. |
| `src/theme/` | Ochre & rust tokens, and the curated sets a sender can pick for their letter. |
| `public/scene/` | The Three.js scene from the prototype. The web card serves it as a page; the app packs it into one file with `npm run scene:build` (run that after editing the scene or `src/hand`). |
| `convex/` | The backend on Convex: cards, photos in file storage, the claim that locks a link to one phone, delivery scheduled at the arrival time, push through Expo, and the page a card link opens (`http.ts`). Each phone is identified by a random device key kept in secure storage until email sign-in exists. |

## Milestones

1. **Foundations** (this): app shell, look, logo and icon, backend schema, scene in the app. Gate: the scene runs smoothly on a cheap Android phone.
2. Make a card: front photo, story scroll, handwriting lift, customisation.
3. Send: upload, arrival time, seal and dove, share link.
4. Receive in the app: claim, waiting route with the dove, delivery push, open, full-screen photos.
5. Web card for people without the app.
6. Box and test builds for 10 to 15 testers.

## The week 1 gate

Install a development build on a cheap Android phone and an iPhone, open
**Test the dove scene** on the home screen, and play both moments. The meter
shows frames per second and the slowest frame. Aim for about 60 fps, with no
frame slower than about 50 ms during the seal press and the flight. If the
Android phone can't hold that, the scene moves to a native renderer before
milestone 2.

## Not decided yet

- The domain and store name wait on the Postling trademark and domain check.
  The link base is a setting (`EXPO_PUBLIC_LINK_BASE`), and the bundle id
  `app.postling` is a placeholder until then.

## Letters in the browser

A card's link opens the whole letter in any browser: `web/letter` (the page), served by `convex/letterPage.ts` with the dove scene from `public/scene`. After editing either, run `npm run letter:build` and deploy Convex.

- Tapping "It's for me" locks the letter to that browser with an HttpOnly cookie. Looking at the link locks nothing.
- The recipient's private link (`/c/<code>#<pass>`) opens it on their other devices or in the app. The sender can let the plain link work once more (`cards.release`).
- When it lands they get a browser notification where that works, and a calendar alert everywhere else (iPhones).
- `npm test` covers who may read what.

## Handmade cards

A card's back is a list of things on paper (`src/hand/model.ts`), measured in hundredths of the card's width. The app draws it with its own views (`src/components/hand`), the 3D scene and the browser with a canvas (`src/hand/paint.ts`): change both together. Apps from before handmade cards get the same card as a plain story.

- "Let others sign it first" gives out a link, `/sign/<code>` (`web/sign`, `convex/signing.ts`). It works until the sender takes the card back, or for a week.
- Voices need the microphone, and `expo-audio` is native: both need a new app build.
- `npm run metrics:build` measures the fonts again after one is added.

## The front page

`<site>/` is a small page with the film and the way to the App Store: `web/home`, served by `convex/home.ts`. After editing it, run `npm run letter:build` and deploy Convex. Two deployment settings fill it in:

- `npm run home:film` puts `web/home/film.mp4` in file storage and sets `HOME_FILM`. The photos in it are from Pexels. It's silent until the licence for its music is settled; a version with that music must also show "Created in collaboration with ElevenLabs" there.
- On release day: `npx convex env set APP_STORE_URL https://apps.apple.com/app/id6852479477`. Until then the page says "Coming soon to the App Store". Setting it also turns on the "Write one back" link at the end of a letter in the browser.
