import { Asset } from 'expo-asset';

import { defaultLook } from '@/theme/letterLook';
import { config } from '@/config';
import { nextMorning } from './journey';
import type { PostlingService } from './service';
import type { BoxEntry, ImageRef, OpenCard, SealedCard } from './types';

const img = (mod: number, width: number, height: number): ImageRef => ({
  uri: Asset.fromModule(mod).uri,
  width,
  height,
});

const front = img(require('@/assets/sample/front.jpg'), 800, 597);
const jam = img(require('@/assets/sample/jam.jpg'), 800, 597);
const boots = img(require('@/assets/sample/boots.jpg'), 600, 587);

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Fake people and cards so every screen can be built before the backend. */
function seed() {
  const sealed: OpenCard = {
    id: 'c-sealed',
    code: 'k7q2m',
    senderName: 'Daniel',
    recipientLabel: 'Grandma',
    look: defaultLook,
    sentAt: hoursAgo(5),
    arrivesAt: nextMorning().toISOString(),
    front,
    story: [{ kind: 'text', text: 'Found this in the drawer today. Remember the jam?' }, { kind: 'photo', image: jam }],
    heartedAt: null,
  };
  const arrived: OpenCard = {
    id: 'c-arrived',
    code: 'p3x8d',
    senderName: 'Maja',
    recipientLabel: 'Dad',
    look: { ...defaultLook, envelope: 'olive', seal: 'brass', sealMark: 'leaf' },
    sentAt: hoursAgo(30),
    arrivesAt: hoursAgo(2),
    front: boots,
    story: [{ kind: 'text', text: 'First walk in the new boots.' }, { kind: 'photoPair', left: jam, right: front }],
    heartedAt: null,
  };
  return new Map<string, OpenCard>([
    [sealed.code, sealed],
    [arrived.code, arrived],
  ]);
}

const sealedOf = ({ code, senderName, recipientLabel, look, sentAt, arrivesAt }: OpenCard): SealedCard => ({
  code,
  senderName,
  recipientLabel,
  look,
  sentAt,
  arrivesAt,
});

export function createMockService(): PostlingService {
  const cards = seed();
  const isArrived = (c: OpenCard) => Date.parse(c.arrivesAt) <= Date.now();

  return {
    async getSealed(code) {
      const c = cards.get(code);
      return c ? sealedOf(c) : null;
    },
    async claim(code) {
      return cards.has(code) ? 'already-yours' : 'not-found';
    },
    async open(code) {
      const c = cards.get(code);
      return c && isArrived(c) ? c : null;
    },
    async heart(cardId) {
      for (const c of cards.values()) if (c.id === cardId) c.heartedAt = new Date().toISOString();
    },
    async box() {
      return [...cards.values()].map<BoxEntry>((c) => ({
        ...sealedOf(c),
        id: c.id,
        direction: c.senderName === 'Daniel' ? 'sent' : 'received',
        arrived: isArrived(c),
      }));
    },
    async send(draft) {
      const code = Math.random().toString(36).slice(2, 7);
      const arrivesAt =
        draft.arrival.kind === 'now'
          ? new Date().toISOString()
          : draft.arrival.kind === 'tomorrowMorning'
            ? nextMorning().toISOString()
            : draft.arrival.iso;
      cards.set(code, {
        id: `c-${code}`,
        code,
        senderName: 'Daniel',
        recipientLabel: draft.recipientLabel,
        look: draft.look,
        sentAt: new Date().toISOString(),
        arrivesAt,
        front: draft.front,
        story: draft.story,
        heartedAt: null,
      });
      return { code, link: `${config.linkBase}/c/${code}`, arrivesAt };
    },
  };
}
