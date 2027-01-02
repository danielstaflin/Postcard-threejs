import { ConvexHttpClient } from 'convex/browser';

import { config } from '@/config';
import { deviceKey } from '@/lib/deviceKey';
import { mapFiles } from '@/hand/model';
import { uploadAudio, uploadImage, uploadVideo } from '@/lib/upload';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { resolveArrival } from './journey';
import type { PostlingService } from './service';
import type { BoxEntry, Hand, ImageRef, OpenCard, SealedCard, StoryBlock, VideoRef } from './types';
import { resolveLook, type LetterLook } from '@/theme/letterLook';

type Sealed = {
  code: string;
  senderName: string;
  recipientLabel: string;
  look: Partial<Record<keyof LetterLook, string>>;
  sentAt: number;
  arrivesAt: number;
  arrived: boolean;
  mine: boolean;
  linkShared: boolean;
  claimed: boolean;
  openWhen?: string | null;
};

/** Server times are milliseconds; the app passes ISO strings around. */
const toSealed = (s: Sealed): SealedCard => ({
  code: s.code,
  senderName: s.senderName,
  recipientLabel: s.recipientLabel,
  look: resolveLook(s.look),
  sentAt: new Date(s.sentAt).toISOString(),
  // A card the server has delivered counts as landed even if this phone's clock is behind.
  arrivesAt: new Date(s.arrived ? Math.min(s.arrivesAt, Date.now()) : s.arrivesAt).toISOString(),
  mine: s.mine,
  linkShared: s.linkShared,
  claimed: s.claimed,
  ...(s.openWhen ? { openWhen: s.openWhen } : {}),
});

const iso = (ms: number | null) => (ms == null ? null : new Date(ms).toISOString());

/** The real backend: Convex (deployment in EXPO_PUBLIC_CONVEX_URL). */
export function createConvexService(url: string): PostlingService {
  const client = new ConvexHttpClient(url);

  async function upload(img: ImageRef) {
    const key = await deviceKey();
    const target = await client.mutation(api.users.uploadUrl, { key });
    const storageId = (await uploadImage(img.uri, target)) as Id<'_storage'>;
    return { storageId, width: Math.round(img.width), height: Math.round(img.height) };
  }

  async function uploadClip(video: VideoRef, onProgress: (p: number) => void) {
    const poster = await upload(video.poster);
    const target = await client.mutation(api.users.uploadUrl, { key: await deviceKey() });
    const storageId = (await uploadVideo(video.uri, target, onProgress)) as Id<'_storage'>;
    return { storageId, poster, seconds: video.seconds };
  }

  async function uploadVoice(uri: string) {
    const target = await client.mutation(api.users.uploadUrl, { key: await deviceKey() });
    return (await uploadAudio(uri, target)) as Id<'_storage'>;
  }

  return {
    async getSealed(code) {
      const s = await client.query(api.cards.sealed, { code, key: await deviceKey() });
      return s ? toSealed(s) : null;
    },
    async claim(code) {
      return client.mutation(api.cards.claim, { key: await deviceKey(), code });
    },
    async redeem(code, pass) {
      return client.mutation(api.cards.redeem, { key: await deviceKey(), code, pass });
    },
    async release(code) {
      await client.mutation(api.cards.release, { key: await deviceKey(), code });
    },
    async open(code) {
      const c = await client.query(api.cards.open, { key: await deviceKey(), code, videos: true, hand: true });
      if (!c) return null;
      return {
        ...toSealed(c),
        id: c.id,
        front: c.front,
        hand: c.hand as Hand | undefined,
        story: c.story as StoryBlock[],
        openedAt: iso(c.openedAt),
        heartedAt: iso(c.heartedAt),
      } satisfies OpenCard;
    },
    async markOpened(code) {
      await client.mutation(api.cards.markOpened, { key: await deviceKey(), code });
    },
    async markShared(code) {
      await client.mutation(api.cards.markShared, { key: await deviceKey(), code });
    },
    async heart(code) {
      await client.mutation(api.cards.heart, { key: await deviceKey(), code });
    },
    async box() {
      const list = await client.query(api.cards.box, { key: await deviceKey() });
      return list.map<BoxEntry>((e) => ({
        ...toSealed(e),
        id: e.id,
        direction: e.direction,
        arrived: e.arrived,
        opened: e.opened,
        front: e.front,
        outside: e.outside,
      }));
    },
    async send(draft, onVideo) {
      const arrivesAt = resolveArrival(draft.arrival);
      // Photos go up one at a time to keep memory low on older phones.
      const front = await upload(draft.front);
      const videos = draft.hand.items.filter((i) => i.kind === 'video').length;
      let up = 0;
      const hand = await mapFiles(draft.hand, {
        image: upload,
        video: async (v) => {
          const clip = await uploadClip(v, (p) => onVideo?.((up + p) / videos));
          up++;
          return clip;
        },
        audio: uploadVoice,
      });
      const sent = await client.mutation(api.cards.send, {
        key: await deviceKey(),
        senderName: draft.senderName,
        recipientLabel: draft.recipientLabel,
        look: draft.look,
        front,
        story: [],
        hand,
        arrivesAt: Date.parse(arrivesAt),
      });
      return { code: sent.code, link: `${config.linkBase}/c/${sent.code}`, arrivesAt: new Date(sent.arrivesAt).toISOString() };
    },
    async startSigning(from, to, paper) {
      const code = await client.mutation(api.signing.start, { key: await deviceKey(), from, to, paper });
      return { code, link: `${config.linkBase}/sign/${code}` };
    },
    async signatures(code) {
      return client.query(api.signing.lines, { key: await deviceKey(), code });
    },
    async endSigning(code) {
      await client.mutation(api.signing.end, { key: await deviceKey(), code });
    },
    isMine: (card) => card.mine,
    async myName() {
      const me = await client.query(api.users.me, { key: await deviceKey() });
      return me?.name ?? null;
    },
    async setPushToken(token) {
      await client.mutation(api.users.setPushToken, { key: await deviceKey(), token });
    },
    async report(code, reason) {
      await client.mutation(api.safety.report, { key: await deviceKey(), code, reason });
    },
    async blockSender(code) {
      await client.mutation(api.safety.blockSender, { key: await deviceKey(), code });
    },
    async deleteMyData() {
      await client.mutation(api.safety.deleteMe, { key: await deviceKey() });
    },
    async landNow(code) {
      await client.mutation(api.cards.landNow, { key: await deviceKey(), code });
    },
  };
}
