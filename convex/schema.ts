import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/** A photo or handwriting image in file storage. */
export const vImage = v.object({ storageId: v.id('_storage'), width: v.number(), height: v.number() });

/**
 * A short video in file storage, with the still shown until it's played. The
 * size is the still's, which is upright however the phone was held.
 */
export const vVideo = v.object({ storageId: v.id('_storage'), poster: vImage, seconds: v.number() });

/** The back of the card is one scroll made of these blocks, in order. */
export const vBlock = v.union(
  v.object({ kind: v.literal('photo'), image: vImage }),
  v.object({ kind: v.literal('photoPair'), left: vImage, right: vImage }),
  v.object({ kind: v.literal('text'), text: v.string() }),
  v.object({ kind: v.literal('handwriting'), image: vImage }),
  v.object({ kind: v.literal('video'), video: vVideo }),
);

/** A line of pen, as src/hand/model.ts describes it. */
export const vLine = v.object({ c: v.number(), d: v.string(), hex: v.optional(v.string()) });

const vPlace = {
  x: v.number(),
  y: v.number(),
  w: v.number(),
  w0: v.number(),
  r: v.number(),
  z: v.number(),
  ink: v.optional(v.array(vLine)),
  lock: v.optional(v.boolean()),
};
const vHex = v.optional(v.string());

/** One thing on a handmade card. The same shapes as HandItem in src/hand/model.ts, with file ids for its files. */
export const vItem = v.union(
  v.object({ kind: v.literal('photo'), ...vPlace, image: vImage }),
  v.object({ kind: v.literal('drawing'), ...vPlace, image: vImage }),
  v.object({ kind: v.literal('video'), ...vPlace, video: vVideo }),
  v.object({ kind: v.literal('words'), ...vPlace, text: v.string(), size: v.number(), type: v.string(), crossed: v.array(v.number()), hex: vHex }),
  v.object({ kind: v.literal('writing'), ...vPlace, image: vImage, hex: vHex }),
  v.object({
    kind: v.literal('voice'),
    ...vPlace,
    audio: v.id('_storage'),
    seconds: v.number(),
    wave: v.array(v.number()),
    hex: vHex,
    wax: v.optional(v.object({ seal: v.string(), mark: v.string(), initial: v.string() })),
  }),
  v.object({ kind: v.literal('sign'), ...vPlace, paths: v.array(v.string()), box: v.array(v.number()), hex: vHex, by: v.optional(v.string()) }),
);

/** What's written on the envelope of a handmade card: pen, a stamp, the postmark and "open when...". */
export const vOutside = v.object({
  addr: v.array(vLine),
  ps: v.array(vLine),
  stamp: v.optional(vImage),
  place: v.optional(v.string()),
  weather: v.optional(v.string()),
  openWhen: v.optional(v.string()),
  reply: v.optional(v.boolean()),
});

/** A whole handmade card, as the app sends it. */
export const vHand = v.object({ h: v.number(), items: v.array(vItem), ink: v.array(vLine), ...vOutside.fields });

/** The sender's choices from the Ochre & rust sets (keys of src/theme/letterLook.ts). */
export const vLook = v.object({
  envelope: v.string(),
  pattern: v.optional(v.string()),
  sealMark: v.string(),
  seal: v.string(),
  paper: v.string(),
  storyType: v.string(),
  ink: v.string(),
});

export default defineSchema({
  /**
   * One per phone for now: the app keeps a random device key in secure
   * storage and we keep only its hash. Email sign-in can attach to this later.
   */
  users: defineTable({
    keyHash: v.string(),
    name: v.optional(v.string()),
    pushToken: v.optional(v.string()),
    /** Set by convex/moderation.ts when someone broke the terms: they can't send letters any more. */
    banned: v.optional(v.boolean()),
  }).index('by_keyHash', ['keyHash']),

  cards: defineTable({
    /** The short code in the link: postling.app/c/<code>. */
    code: v.string(),
    senderId: v.id('users'),
    senderName: v.string(),
    recipientLabel: v.string(),
    /** Set the first time someone other than the sender opens the link. Nobody else can after that. */
    recipientId: v.optional(v.id('users')),
    /** Secret in the recipient's private link, which opens the letter in another browser or in the app. */
    recipientPass: v.optional(v.string()),
    look: vLook,
    front: vImage,
    /** Cards from before handmade cards. A handmade one has an empty story, an `outside`, and its back in `backs`. */
    story: v.array(vBlock),
    outside: v.optional(vOutside),
    sentAt: v.number(),
    arrivesAt: v.number(),
    /** Flipped by the scheduled delivery at arrivesAt. Content is readable by the recipient only after this. */
    arrived: v.boolean(),
    /** The scheduled delivery, so it can be moved (test "land now"). */
    deliveryJob: v.optional(v.id('_scheduled_functions')),
    /** The sender passed the link on (share sheet completed). Until then nobody knows it's coming. */
    linkSharedAt: v.optional(v.number()),
    openedAt: v.optional(v.number()),
    heartedAt: v.optional(v.number()),
  })
    .index('by_code', ['code'])
    .index('by_sender', ['senderId'])
    .index('by_recipient', ['recipientId']),

  /** The back of a handmade card. Apart from `cards`, so a shelf of two hundred doesn't read all their ink. */
  backs: defineTable({
    cardId: v.id('cards'),
    h: v.number(),
    items: v.array(vItem),
    ink: v.array(vLine),
  }).index('by_card', ['cardId']),

  /** A card going round to be signed before it's sealed. Gone when it's sent, or after a week. */
  signRounds: defineTable({
    code: v.string(),
    ownerId: v.id('users'),
    from: v.string(),
    to: v.string(),
    paper: v.string(),
    expiresAt: v.number(),
  })
    .index('by_code', ['code'])
    .index('by_owner', ['ownerId']),
  signatures: defineTable({
    roundId: v.id('signRounds'),
    name: v.string(),
    lines: v.array(vLine),
  }).index('by_round', ['roundId']),

  /** A recipient flagged a letter. Read these in the Convex dashboard and act within a day. */
  reports: defineTable({
    cardId: v.id('cards'),
    code: v.string(),
    reporterId: v.id('users'),
    senderId: v.id('users'),
    reason: v.string(),
    at: v.number(),
  }).index('by_card', ['cardId']),

  /** Someone who never wants letters from this sender again. */
  blocks: defineTable({
    userId: v.id('users'),
    blockedId: v.id('users'),
  }).index('by_user', ['userId', 'blockedId']),

  /** Other browsers and phones the recipient opened their own letter on, with their private link. */
  cardAccess: defineTable({
    cardId: v.id('cards'),
    userId: v.id('users'),
  })
    .index('by_card', ['cardId', 'userId'])
    .index('by_user', ['userId']),

  /** Browsers that asked to be told when a letter lands. */
  webPush: defineTable({
    userId: v.id('users'),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
  })
    .index('by_user', ['userId'])
    .index('by_endpoint', ['endpoint']),

  /** The key pair that signs browser notifications. One row, made on first use. */
  vapid: defineTable({ publicKey: v.string(), privateKey: v.string() }),
});
