import { Asset } from 'expo-asset';

import { config } from '@/config';
import { defaultLook } from '@/theme/letterLook';
import { nextMorning, resolveArrival } from './journey';
import type { PostlingService } from './service';
import type { BoxEntry, ImageRef, OpenCard, SealedCard } from './types';

const ME = 'Daniel';

const img = (mod: number, width: number, height: number): ImageRef => ({
  uri: Asset.fromModule(mod).uri,
  width,
  height,
});

const front = img(require('@/assets/sample/front.jpg'), 800, 597);
const jam = img(require('@/assets/sample/jam.jpg'), 800, 597);
const boots = img(require('@/assets/sample/boots.jpg'), 600, 587);

const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

/** A landed letter with a full story, for the dev scene check. */
export function sampleLetter(): OpenCard {
  return { ...seed().get('m4j2a')!, arrivesAt: new Date().toISOString() };
}

/** Fake cards covering every moment: in the air both ways, landed but sealed, and a keepsake. */
function seed() {
  const list: OpenCard[] = [
    {
      id: 'c-to-grandma',
      code: 'k7q2m',
      senderName: ME,
      mine: true,
      linkShared: true,
      claimed: true,
      recipientLabel: 'Grandma',
      look: defaultLook,
      sentAt: minutesFromNow(-300),
      arrivesAt: nextMorning().toISOString(),
      front,
      story: [
        { kind: 'text', text: 'Found this in the drawer today. Remember the jam?' },
        { kind: 'photo', image: jam },
      ],
      heartedAt: null,
      openedAt: null,
    },
    {
      id: 'c-from-maja-soon',
      code: 'm4j2a',
      senderName: 'Maja',
      mine: false,
      linkShared: true,
      claimed: true,
      recipientLabel: 'Dad',
      look: { ...defaultLook, envelope: 'inkBlue', seal: 'brass', sealMark: 'star' },
      sentAt: minutesFromNow(-10),
      arrivesAt: minutesFromNow(3),
      front: jam,
      story: [
        { kind: 'text', text: 'We made the jam again. It came out better than last year!' },
        { kind: 'photoPair', left: front, right: boots },
        { kind: 'text', text: 'Saving you a jar.' },
      ],
      heartedAt: null,
      openedAt: null,
    },
    {
      id: 'c-from-maja-landed',
      code: 'p3x8d',
      senderName: 'Maja',
      mine: false,
      linkShared: true,
      claimed: true,
      recipientLabel: 'Dad',
      look: { ...defaultLook, envelope: 'olive', seal: 'brass', sealMark: 'leaf' },
      sentAt: minutesFromNow(-30 * 60),
      arrivesAt: minutesFromNow(-120),
      front: boots,
      story: [
        { kind: 'text', text: 'First walk in the new boots.' },
        { kind: 'photoPair', left: jam, right: front },
        { kind: 'photo', image: front },
        { kind: 'text', text: 'They’re already muddy. Love you.' },
      ],
      heartedAt: null,
      openedAt: null,
    },
    {
      id: 'c-from-jonas',
      code: 'j0n4s',
      senderName: 'Jonas',
      mine: false,
      linkShared: true,
      claimed: true,
      recipientLabel: 'Daniel',
      look: { ...defaultLook, envelope: 'tobacco', seal: 'ochre', sealMark: 'sun' },
      sentAt: minutesFromNow(-9 * 24 * 60),
      arrivesAt: minutesFromNow(-8 * 24 * 60),
      front,
      story: [{ kind: 'text', text: 'Look what I found from 2009. We were so young.' }],
      heartedAt: minutesFromNow(-8 * 24 * 60 + 5),
      openedAt: minutesFromNow(-8 * 24 * 60 + 2),
    },
  ];
  return new Map(list.map((c) => [c.code, c]));
}

const sealedOf = ({ code, senderName, recipientLabel, look, sentAt, arrivesAt, mine, linkShared, claimed }: OpenCard): SealedCard => ({
  code,
  senderName,
  recipientLabel,
  look,
  sentAt,
  arrivesAt,
  mine,
  linkShared,
  claimed,
});

export function createMockService(): PostlingService {
  const cards = seed();
  const isArrived = (c: OpenCard) => Date.parse(c.arrivesAt) <= Date.now();
  const mine = (c: SealedCard) => c.mine;

  return {
    async getSealed(code) {
      const c = cards.get(code);
      return c ? sealedOf(c) : null;
    },
    async claim(code) {
      const c = cards.get(code);
      if (!c) return 'not-found';
      return mine(c) ? 'own-card' : 'already-yours';
    },
    async redeem() {
      return 'already-yours';
    },
    async release(code) {
      const c = cards.get(code);
      if (c) Object.assign(c, { claimed: false, openedAt: null });
    },
    async open(code) {
      const c = cards.get(code);
      return c && (mine(c) || isArrived(c)) ? c : null;
    },
    async markOpened(code) {
      const c = cards.get(code);
      if (c && !c.openedAt) c.openedAt = new Date().toISOString();
    },
    async heart(code) {
      const c = cards.get(code);
      if (c) c.heartedAt ??= new Date().toISOString();
    },
    async markShared(code) {
      const c = cards.get(code);
      // Sample cards: pretend they open the link as soon as it's sent.
      if (c) c.linkShared = c.claimed = true;
    },
    async myName() {
      return ME;
    },
    async setPushToken() {},
    async box() {
      return [...cards.values()]
        .sort((a, b) => Date.parse(b.arrivesAt) - Date.parse(a.arrivesAt))
        .map<BoxEntry>((c) => ({
          ...sealedOf(c),
          id: c.id,
          direction: mine(c) ? 'sent' : 'received',
          arrived: isArrived(c),
          opened: !!c.openedAt,
          front: mine(c) || isArrived(c) ? c.front : undefined,
        }));
    },
    isMine: mine,
    async send(draft) {
      const code = Math.random().toString(36).slice(2, 7);
      const arrivesAt = resolveArrival(draft.arrival);
      cards.set(code, {
        id: `c-${code}`,
        code,
        senderName: draft.senderName || ME,
        mine: true,
        linkShared: false,
        claimed: false,
        recipientLabel: draft.recipientLabel,
        look: draft.look,
        sentAt: new Date().toISOString(),
        arrivesAt,
        front: draft.front,
        story: draft.story,
        heartedAt: null,
        openedAt: null,
      });
      return { code, link: `${config.linkBase}/c/${code}`, arrivesAt };
    },
    async report() {},
    async blockSender(code) {
      const from = cards.get(code)?.senderName;
      for (const [k, c] of cards) if (!c.mine && c.senderName === from) cards.delete(k);
    },
    async deleteMyData() {
      for (const [k, c] of cards) if (c.mine) cards.delete(k);
    },
    async landNow(code) {
      const c = cards.get(code);
      if (c && !isArrived(c)) c.arrivesAt = new Date().toISOString();
    },
  };
}
