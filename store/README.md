# Postling on the App Store

Texts are in `store.config.json`, pictures in `store/apple/screenshot/`, the notes for Apple's reviewer in `store/review-notes.txt`.
Nothing here is submitted.

## Before it is sent

1. **Letters for the reviewer.** Four real letters are ready. Their links are kept out of this repository, because it is public and a link belongs to the first phone or browser that opens it. The notes with the links filled in are in the project Library, `app-store/postling/review-notes-with-links.txt`; paste that version into App Store Connect. If the links get used up, `node scripts/store/review-cards.mjs make <convex url>` sends new ones, and `delete` in place of `make` removes them after the review. Never commit the links.
2. **The phone it was tried on** goes where the notes say `DEVICE_AND_IOS`.
3. **A video from a real iPhone** goes where the notes say `VIDEO_LINK`. Apple asks for one when something needs a microphone, a camera or a second phone.
4. **The build.** The screenshots and the notes describe the handmade cards, so they belong with a build that has them, and with the backend deployed first.

The sample photos are from Pexels, under the [Pexels License](https://www.pexels.com/license/): boots and front by Yan Krukau ([5792942](https://www.pexels.com/photo/person-in-red-jacket-and-blue-denim-jeans-wearing-red-boots-standing-on-water-5792942/)), jam ([16115339](https://www.pexels.com/photo/jar-of-strawberry-jam-on-yellowed-pages-torn-from-a-book-16115339/)), and the family drawing, lifted off its paper by the app's own code ([8524997](https://www.pexels.com/photo/close-up-of-a-child-s-drawing-of-a-family-on-paper-8524997/)).

## App Privacy answers

Linked to the person, used only to make the app work, never for tracking: **Photos or Videos**, **Audio Data** (voices on cards), **Name** (what people type), **Other User Content** (words, drawings, signatures), **User ID** (the hashed device key) and **Device ID** (the notification token). Location: no; the town in a postmark is typed.

## The pictures

`node scripts/store/screenshots.mjs store/apple/screenshot/en-US/APP_IPHONE_67` takes all seven from the app itself on sample data, and from its 3D scene. Screens are the web version of the app, which draws the same things; check them against a real iPhone before sending.

| | Line | Screen |
| --- | --- | --- |
| 1 | Send a real letter. | the front page, with a dove in the air |
| 2 | Write on the back. | a card being made |
| 3 | Seal it with wax. | the seal being pressed |
| 4 | A dove carries it. | the letter on its way |
| 5 | It opens when it lands. | the card coming out of its envelope |
| 6 | Dress the envelope. | colours, wax and seal |
| 7 | Keep every one. | the shelf |

Large, sharp stills come from the app's own 3D scene (`scripts/store/capture-scene.mjs`), never from enlarged film frames.
