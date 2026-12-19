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

The app runs on mock data until Supabase is configured (`.env.example`).
Native modules (WebView, haptics, SQLite) need a development build rather
than Expo Go: `npx eas-cli@latest build --profile development`.

Checks: `npm run typecheck` and `npm run lint`.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Screens (Expo Router). `c/[code]` is where a card link lands, in the app and on the web. `dev/scene` is the frame-rate check for the 3D scene. |
| `src/data/` | The one seam between screens and the backend (`service.ts`), its mock, and the card types. |
| `src/scene/` | The seal / send / open scene: a WebView on phones, an iframe on the web, and the message protocol between app and scene. |
| `src/theme/` | Ochre & rust tokens, and the curated sets a sender can pick for their letter. |
| `public/scene/` | The Three.js scene from the prototype. The web card serves it as a page; the app packs it into one file with `npm run scene:build` (run that after editing the scene). |
| `supabase/` | Schema, access rules, the delivery job and its Edge Function. See `supabase/README.md`. |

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
