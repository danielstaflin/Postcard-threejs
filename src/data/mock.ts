import { Asset } from 'expo-asset';

import { config } from '@/config';
import { outsideOf, signStripSpot, UNFOLDED_H, type Line } from '@/hand/model';
import { defaultLook } from '@/theme/letterLook';
import { nextMorning, resolveArrival } from './journey';
import type { PostlingService } from './service';
import type { BoxEntry, CardItem, Hand, ImageRef, OpenCard, SealedCard, Signature } from './types';

const ME = 'Daniel';

const img = (mod: number, width: number, height: number): ImageRef => ({
  uri: Asset.fromModule(mod).uri,
  width,
  height,
});

const front = img(require('@/assets/sample/front.jpg'), 800, 597);
const jam = img(require('@/assets/sample/jam.jpg'), 800, 597);
const boots = img(require('@/assets/sample/boots.jpg'), 600, 587);
const family = img(require('@/assets/sample/family.png'), 422, 321);

const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const DAY = 24 * 60;

/** A landed letter with a full back, for the dev scene check. */
export function sampleLetter(): OpenCard {
  return { ...seed().get('m4j2a')!, arrivesAt: new Date().toISOString() };
}

/* ---------- a shorthand for laying things on a sample card: where, how wide, how far turned ---------- */

const at = (x: number, y: number, w: number, r: number) => ({ x, y, w, w0: w, r, z: 0 });
const photo = (image: ImageRef, x: number, y: number, w: number, r: number, ink?: Line[]): CardItem => ({ kind: 'photo', image, ...at(x, y, w, r), ...(ink ? { ink } : {}) });
const words = (text: string, x: number, y: number, w: number, size: number, r = -1, more: { crossed?: number[]; type?: string; hex?: string } = {}): CardItem => ({
  kind: 'words',
  text,
  // The hand-lettered font is set larger than the others.
  size: more.type ? size : size * 0.72,
  type: 'hand',
  crossed: [],
  ...more,
  ...at(x, y, w, r),
});
const heart: Line[] = [{ c: 2, d: 'M10,17Q3,10 7,5Q11,2 13,8Q16,2 20,5Q23,10 13,18' }];
const sign = (paths: string[], x: number, y: number, w: number, r: number, more: object = {}): CardItem => ({ kind: 'sign', paths, box: [0, 0, 60, 22], ...at(x, y, w, r), ...more });
const names = {
  maja: ['M3,18Q5,4 9,4Q12,8 13,15Q16,5 20,4Q22,10 22,18', 'M33,12Q27,9 26,14Q27,19 33,14Q33,11 34,17', 'M40,11Q40,18 38,21Q35,22 36,19', 'M40.5,6l.1 0', 'M52,12Q46,9 45,14Q46,19 52,14Q52,11 54,17'],
  daniel: ['M5,3Q4,12 4,18Q17,18 16,10Q14,3 3,4', 'M26,12Q20,9 19,14Q20,19 26,14Q26,11 27,17', 'M31,11Q31,15 31,17Q34,9 37,12Q37,15 38,17', 'M43,11Q42,15 43,17', 'M43.5,6l.1 0', 'M47,14Q53,13 51,10Q47,10 47,14Q48,18 54,16', 'M59,3Q57,10 58,17'],
};
const hand = (items: CardItem[], more: Partial<Hand> = {}): Hand => ({ h: 114, ink: [], addr: [], ps: [], ...more, items: items.map((i, n) => ({ ...i, z: n + 1 })) });

type Seed = Pick<OpenCard, 'code' | 'senderName' | 'recipientLabel' | 'look' | 'sentAt' | 'arrivesAt' | 'front'> & { hand: Hand; opened?: boolean; hearted?: boolean };
const card = ({ hand: h, opened, hearted, ...c }: Seed): OpenCard => ({
  ...c,
  id: `c-${c.code}`,
  mine: c.senderName === ME,
  linkShared: true,
  claimed: true,
  ...(h.openWhen ? { openWhen: h.openWhen } : {}),
  hand: h,
  story: [],
  openedAt: opened ? c.arrivesAt : null,
  heartedAt: hearted ? c.arrivesAt : null,
});

/** Sample cards covering every moment: in the air both ways, landed but sealed, waiting for its day, and kept. */
function seed() {
  const list = [
    card({
      code: 'k7q2m',
      senderName: ME,
      recipientLabel: 'Grandma',
      look: { ...defaultLook, envelope: 'sand', seal: 'forest', sealMark: 'initial' },
      sentAt: minutesFromNow(-300),
      arrivesAt: nextMorning().toISOString(),
      front: jam,
      hand: hand(
        [
          photo(jam, 6, 6, 66, -2.5),
          words('Opened the last jar today. It still tastes like August in your kitchen.', 8, 60, 82, 6.2, -1),
          words('Will you teach me how you make it?', 8, 84, 60, 6.2, 1),
          sign(names.daniel, 58, 98, 34, -4),
        ],
        { place: 'Copenhagen', weather: 'rain all day', stamp: front },
      ),
    }),
    card({
      code: 'm4j2a',
      senderName: 'Maja',
      recipientLabel: 'Dad',
      look: { ...defaultLook, envelope: 'inkBlue', seal: 'brass', sealMark: 'star' },
      sentAt: minutesFromNow(-10),
      arrivesAt: minutesFromNow(3),
      front: jam,
      hand: hand(
        [
          photo(jam, 5, 7, 60, -3, [{ c: 2, d: 'M38,8Q30,10 29,22Q31,35 42,36Q55,34 55,20Q52,8 38,8' }]),
          words('gran’s spoon!', 68, 12, 29, 7.6, 3),
          words('We made the jam again. It came out better than last year!', 6, 57, 60, 6.8, -1.5),
          { kind: 'drawing', image: family, ...at(60, 62, 38, 3) },
          words('Ella drew us', 66, 90, 32, 5.6, -3),
          { kind: 'voice', audio: '', seconds: 9, wave: [], ...at(5, 92, 50, 0) },
          sign(names.maja, 62, 99, 32, -5),
        ],
        { place: 'Viborg', weather: 'sticky kitchen', stamp: jam, ps: [{ c: 0, d: 'M20,50Q23,44 26,50Q29,56 32,50' }] },
      ),
    }),
    card({
      code: 'p3x8d',
      senderName: 'Maja',
      recipientLabel: 'Dad',
      look: { ...defaultLook, envelope: 'olive', seal: 'brass', sealMark: 'leaf' },
      sentAt: minutesFromNow(-30 * 60),
      arrivesAt: minutesFromNow(-120),
      front: boots,
      hand: hand(
        [
          photo(boots, 26, 6, 62, 3.5),
          words('First walk in the new boots.', 7, 72, 74, 7.2, -2),
          words('Already muddy. Love you.', 8, 88, 52, 6.4, -1),
          sign(names.maja, 60, 97, 34, -5),
        ],
        { place: 'Viborg', weather: 'mud everywhere', stamp: boots },
      ),
    }),
    card({
      code: 'e8w5n',
      senderName: 'Grandma',
      recipientLabel: ME,
      look: { ...defaultLook, envelope: 'rust', seal: 'ochre', sealMark: 'home', paper: 'oat', storyType: 'serif' },
      sentAt: minutesFromNow(-12 * DAY),
      arrivesAt: minutesFromNow(-12 * DAY),
      front,
      hand: hand([photo(front, 8, 8, 74, -3), words('Puddles aren’t the same without you. Come home soon.', 7, 68, 87, 5.2, -1, { type: 'serif' }), words('Grandma', 60, 98, 36, 5.4, -3, { type: 'serif' })], {
        place: 'Skagen',
        weather: 'quiet house',
        openWhen: 'when you miss home',
      }),
    }),
    card({
      code: 'j0n4s',
      senderName: 'Jonas',
      recipientLabel: ME,
      look: { ...defaultLook, envelope: 'tobacco', seal: 'ochre', sealMark: 'sun', paper: 'white' },
      sentAt: minutesFromNow(-9 * DAY),
      arrivesAt: minutesFromNow(-8 * DAY),
      front,
      opened: true,
      hearted: true,
      hand: hand(
        [
          words('This turned up in a box. I was six, and you were taller than Dad.', 7, 8, 84, 7, -1.5),
          { kind: 'drawing', image: family, ...at(6, 38, 84, -1) },
          words('See you at Easter. Jonas', 54, 92, 42, 6, -4),
        ],
        { place: 'Aarhus', weather: 'found in a box', stamp: family },
      ),
    }),
    card({
      code: 'g2r7a',
      senderName: 'Grandma',
      recipientLabel: ME,
      look: { ...defaultLook, envelope: 'sand', seal: 'forest', sealMark: 'leaf', storyType: 'serif' },
      sentAt: minutesFromNow(-40 * DAY),
      arrivesAt: minutesFromNow(-39 * DAY),
      front: jam,
      opened: true,
      hand: hand(
        [
          photo(jam, 36, 7, 56, 2.5, heart),
          words('One jar left. It has your name on it.', 7, 56, 84, 5.4, -1, { type: 'serif' }),
          words('Grandma', 60, 78, 36, 5.4, -3, { type: 'serif' }),
          words('Save me a slice. Ella', 0, 0, 46, 6, 0, { hex: '#3E5A2E' }),
          words('Coming on the 14th! Jonas', 0, 0, 46, 6, 0, { hex: '#9A4526' }),
        ].map((i, n) => (n > 2 ? { ...i, ...signStripSpot(n - 3), y: 118 + (n - 3) * 4 } : i)),
        { h: UNFOLDED_H, place: 'Skagen', weather: 'wind from the west', stamp: jam },
      ),
    }),
    card({
      code: 'f6t1b',
      senderName: ME,
      recipientLabel: 'Maja',
      look: { ...defaultLook, envelope: 'plum', seal: 'bone', sealMark: 'initial' },
      sentAt: minutesFromNow(-70 * DAY),
      arrivesAt: minutesFromNow(-69 * DAY),
      front,
      opened: true,
      hearted: true,
      hand: hand([photo(front, 7, 8, 80, -2), words('We didn’t go around a single puddle.', 9, 74, 80, 6.6, 1), sign(names.daniel, 58, 97, 34, -4)], { place: 'Copenhagen', weather: 'rain, no umbrella', stamp: front }),
    }),
    card({
      code: 'h4s9v',
      senderName: 'Maja',
      recipientLabel: ME,
      look: { ...defaultLook, envelope: 'sage', seal: 'brass', sealMark: 'star' },
      sentAt: minutesFromNow(-90 * DAY),
      arrivesAt: minutesFromNow(-89 * DAY),
      front: boots,
      opened: true,
      hand: hand([photo(boots, 24, 7, 66, 2), words('Found the puddle you told us about.', 8, 76, 70, 6.6, -1.5), sign(names.maja, 60, 97, 34, -5)], { place: 'Viborg', weather: 'rain, then sun', stamp: boots }),
    }),
    card({
      code: 'b5n1c',
      senderName: ME,
      recipientLabel: 'Grandma',
      look: { ...defaultLook, envelope: 'rust', seal: 'ochre', sealMark: 'initial' },
      sentAt: minutesFromNow(-120 * DAY),
      arrivesAt: minutesFromNow(-119 * DAY),
      front: jam,
      opened: true,
      hearted: true,
      hand: hand([photo(jam, 8, 7, 60, -2.5, heart), words('Two jars made it home. One didn’t.', 8, 62, 76, 6.6, 1), sign(names.daniel, 58, 97, 34, -4)], { place: 'Skagen', weather: 'last warm day', stamp: jam }),
    }),
  ];
  return new Map(list.map((c) => [c.code, c]));
}

const sealedOf = ({ code, senderName, recipientLabel, look, sentAt, arrivesAt, mine, linkShared, claimed, openWhen }: OpenCard): SealedCard => ({
  code,
  senderName,
  recipientLabel,
  look,
  sentAt,
  arrivesAt,
  mine,
  linkShared,
  claimed,
  ...(openWhen ? { openWhen } : {}),
});

export function createMockService(): PostlingService {
  const cards = seed();
  const isArrived = (c: OpenCard) => Date.parse(c.arrivesAt) <= Date.now();
  const mine = (c: SealedCard) => c.mine;
  // Two others sign at once here, so the whole round can be tried without them.
  const others: Signature[] = [
    { id: 's1', name: 'Ella', lines: [{ c: 3, d: 'M8,6Q5,12 8,18Q12,19 15,17M7,12L14,11M20,4Q18,12 21,19M26,4Q24,12 27,19M38,12Q31,9 30,15Q32,20 38,15Q38,12 40,19' }, { c: 3, d: 'M58,17Q50,10 54,5Q58,2 60,8Q63,2 67,5Q70,10 60,18' }] },
    { id: 's2', name: 'Jonas', lines: [{ c: 2, d: 'M14,4Q15,14 12,19Q7,21 6,16M24,10Q18,10 18,15Q20,20 25,16Q27,11 24,10M32,11L33,19Q36,9 40,12L41,19M52,12Q46,10 45,15Q47,20 52,15L54,19M66,10Q60,10 61,13Q67,15 65,18Q61,20 58,18' }] },
  ];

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
          ...(mine(c) || isArrived(c) ? { front: c.front, outside: c.hand && outsideOf(c.hand) } : {}),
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
        ...(draft.hand.openWhen ? { openWhen: draft.hand.openWhen } : {}),
        hand: draft.hand,
        story: [],
        heartedAt: null,
        openedAt: null,
      });
      return { code, link: `${config.linkBase}/c/${code}`, arrivesAt };
    },
    async startSigning() {
      return { code: 'sample', link: `${config.linkBase}/sign/sample` };
    },
    async signatures() {
      return others;
    },
    async endSigning() {},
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
