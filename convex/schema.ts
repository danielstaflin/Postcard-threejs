import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/** A photo or handwriting image in file storage. */
export const vImage = v.object({ storageId: v.id('_storage'), width: v.number(), height: v.number() });

/** The back of the card is one scroll made of these blocks, in order. */
export const vBlock = v.union(
  v.object({ kind: v.literal('photo'), image: vImage }),
  v.object({ kind: v.literal('photoPair'), left: vImage, right: vImage }),
  v.object({ kind: v.literal('text'), text: v.string() }),
  v.object({ kind: v.literal('handwriting'), image: vImage }),
);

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
  }).index('by_keyHash', ['keyHash']),

  cards: defineTable({
    /** The short code in the link: postling.app/c/<code>. */
    code: v.string(),
    senderId: v.id('users'),
    senderName: v.string(),
    recipientLabel: v.string(),
    /** Set the first time someone other than the sender opens the link. Nobody else can after that. */
    recipientId: v.optional(v.id('users')),
    look: vLook,
    front: vImage,
    story: v.array(vBlock),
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
});
