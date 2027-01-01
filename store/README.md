# Postling on the App Store

Texts are in `store.config.json`, pictures in `store/apple/screenshot/`, the notes for Apple's reviewer in `store/review-notes.txt`.
Nothing here is submitted.

## Before it is sent

1. **Letters for the reviewer.** Four real letters were sent on 1 January 2027, and their links are in the notes. Don't open them on a phone or in a browser, because each link belongs to the first one that opens it. If they get used up, `node scripts/store/review-cards.mjs make <convex url>` sends new ones. `delete` in place of `make` removes them after the review. It needs the sender's key, which is in the project Library, `app-store/postling/review-letters-delete-key.txt`; save it as `.env.review-cards.local` first.
2. **The phone it was tried on** goes where the notes say `DEVICE_AND_IOS`.
3. **The sample photos.** `assets/sample/` (boots, jam, front) came with the first prototype, without a source. They show in screenshots 1 and 5 to 8. Daniel has to say where they come from, or they are replaced with pictures we know the rights to.

## The new look

On 1 January 2027 Daniel chose the "All night" website and app design A, "The shelf". Both are test designs so far. Apple asks for
screenshots of the app as it is (guideline 2.3.3), so the screenshots here stay as they are, from today's app, until the shelf is built.
Drafts in the new look are in the project Library, `app-store/drafts-new-look/postling`. They show order, words and layout and are not for upload.

| | Line | Screen in the new look |
| --- | --- | --- |
| 1 | Send a real letter. | the front page, with a dove in the air |
| 2 | Write on the back. | the words |
| 3 | Dress the envelope. | colours, wax and seal |
| 4 | Seal it with wax. | the seal being pressed |
| 5 | A dove carries it. | the letter on its way |
| 6 | It opens when it lands. | the sealed letter that has arrived |
| 7 | Keep every one. | the shelf |

One picture with a real photo on the front of a card is still missing. It waits for a photo we know the rights to.

Large, sharp stills come from the app's own 3D scene (`scripts/store/capture-scene.mjs`), never from enlarged film frames.
