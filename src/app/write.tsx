import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BLOCKED_MESSAGE, hasBlockedWord } from '../../convex/wordFilter';

import { Button } from '@/components/Button';
import { FrontCaption } from '@/components/FrontCaption';
import { EnvelopeFront } from '@/components/hand/EnvelopeFront';
import { HandTable } from '@/components/hand/HandTable';
import { PenPad } from '@/components/hand/PenPad';
import { LookSheet, PaperSheet, PassSheet, PhotoSheet, PostmarkSheet, SignSheet, WhenSheet, whenWords, WordsSheet } from '@/components/write/sheets';
import { afterSheet } from '@/components/Sheet';
import { VoiceSheet } from '@/components/write/VoiceSheet';
import { config } from '@/config';
import { service, type CardItem, type Hand, type ImageRef } from '@/data';
import { envelopePen, fontSizeOf, heightOf, layoutWords, lineOf, penHex, photoSlot, resized, roomFor } from '@/hand/layout';
import { CARD_H, ENVELOPE_H, isBlank, LIMITS, PENS, SIGN_STRIP, signStripSpot, textsOf, UNFOLDED_H } from '@/hand/model';
import { pickPhotos } from '@/lib/photos';
import { prefs } from '@/lib/prefs';
import { MAX_VIDEOS, pickVideo, VideoProblem } from '@/lib/video';
import { signed, topOf, useDraft } from '@/state/draft';
import { inks, type LetterLook } from '@/theme/letterLook';
import { colors, fonts, minTap, radius } from '@/theme/tokens';

/** Set once the sender has agreed to the terms on this phone. */
const TERMS_KEY = 'postling.termsAgreed.v1';

type Step = 'front' | 'card' | 'envelope';
type Open = 'words' | 'photo' | 'paper' | 'voice' | 'sign' | 'postmark' | 'when' | 'look' | 'pass' | null;
type NewItem = CardItem extends infer T ? (T extends CardItem ? Omit<T, 'z' | 'w0'> : never) : never;

/** Make a card by hand: pick its front, turn it over and fill the back, then address the envelope. */
export default function Write() {
  const { draft, started, update, signature, sign } = useDraft();
  const { hand, look } = draft;
  const [step, setStep] = useState<Step>(draft.front || !isBlank(hand) ? 'card' : 'front');
  const [open, setOpen] = useState<Open>(null);
  const [past, setPast] = useState<Hand[]>([]);
  const [sel, setSel] = useState(-1);
  const [pen, setPen] = useState<number | null>(null);
  const [lastPen, setLastPen] = useState(hand.reply ? 2 : 0);
  const [busy, setBusy] = useState('');
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [today] = useState(Date.now);
  const close = () => setOpen(null);
  const to = draft.recipientLabel.trim();

  // Sign with the name used last time.
  useEffect(() => {
    if (!draft.senderName) service.myName().then((n) => n && update((d) => (d.senderName ? {} : { senderName: n })), () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Every change to the card goes through here, so each one can be taken back. */
  const change = (next: Hand | ((h: Hand) => Hand)) => {
    setPast((p) => [...p.slice(-59), hand]);
    update((d) => ({ hand: typeof next === 'function' ? next(d.hand) : next }));
  };
  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    setSel(-1);
    update({ hand: last });
  };
  const lay = (h: Hand, i: NewItem): Hand => ({ ...h, items: [...h.items, { ...i, w0: i.w, z: topOf(h) + 1 } as CardItem] });
  /** Puts things on the card and picks up the last of them, to be moved. */
  const put = (add: (h: Hand) => Hand) => {
    change(add);
    setSel(add(hand).items.length - 1);
    setPen(null);
    close();
  };
  const taped = (h: Hand) => h.items.filter((i) => i.kind === 'photo' || i.kind === 'drawing' || i.kind === 'video').length;
  const full = (n = 1) => {
    if (hand.items.length + n <= LIMITS.items) return false;
    Alert.alert('The card is full', 'Take something off to make room.');
    return true;
  };

  /* ---------- the front ---------- */

  const pickFront = async (from: 'library' | 'camera') => {
    try {
      const [p] = await pickPhotos({ from, onPicked: () => setBusy('front') });
      if (p) update({ front: p });
    } catch (e) {
      Alert.alert('Couldn’t get that photo', e instanceof Error ? e.message : 'Please try another one.');
    } finally {
      setBusy('');
    }
  };

  /* ---------- the back ---------- */

  const addPhotos = async (from: 'library' | 'camera') => {
    if (full()) return;
    try {
      const ps = await pickPhotos({ from, max: 4, onPicked: () => setBusy('Getting it ready…') });
      if (!ps.length || full(ps.length)) return;
      put((h) =>
        ps.reduce((n, image) => {
          const [x, y, r] = photoSlot(taped(n));
          return lay(n, { kind: 'photo', image, x, y, r, w: 60 });
        }, h),
      );
    } catch (e) {
      Alert.alert('Couldn’t add that', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy('');
    }
  };

  const addVideo = async () => {
    if (hand.items.filter((i) => i.kind === 'video' && !i.lock).length >= MAX_VIDEOS) return Alert.alert('That’s plenty of film', `A card holds up to ${MAX_VIDEOS} videos.`);
    if (full()) return;
    try {
      const video = await pickVideo(() => setBusy('Getting your video ready…'));
      if (!video) return;
      put((h) => {
        const [x, y, r] = photoSlot(taped(h));
        return lay(h, { kind: 'video', video, x, y, r, w: 60 });
      });
    } catch (e) {
      Alert.alert('Couldn’t add that video', e instanceof VideoProblem ? e.message : 'Please try again, or pick another one.');
    } finally {
      setBusy('');
    }
  };

  const addWords = (text: string) => {
    const at = hand.items[sel];
    if (at?.kind === 'words') {
      change({ ...hand, items: hand.items.map((i) => (i === at ? { ...at, text, crossed: [] } : i)) });
      return close();
    }
    if (full()) return;
    put((h) => {
      // As big as it can be and still leave room: a long note is set smaller.
      const size = text.length > 110 ? 5 : 6.4;
      const { h: high } = layoutWords(text, look.storyType, size, 80);
      const n = h.items.filter((i) => i.kind === 'words').length;
      return lay(h, { kind: 'words', text, size, type: look.storyType, crossed: [], ...roomFor(h, 80, high), w: 80, r: n % 2 ? 1.2 : -1.2 });
    });
  };

  const addPaper = (image: ImageRef, drawing: boolean) => {
    if (full()) return;
    put((h) => {
      const tall = Math.min(4, image.height / image.width);
      const w = Math.min(drawing ? 60 : 72, 70 / tall);
      return lay(h, { kind: drawing ? 'drawing' : 'writing', image, ...roomFor(h, w, w * tall), w, r: drawing ? 2 : -2 });
    });
  };

  const select = (i: number) => {
    setSel(i);
    if (i >= 0) setPen(null);
  };

  const item = hand.items[sel];
  const alter = (next: CardItem) => change({ ...hand, items: hand.items.map((i) => (i === item ? next : i)) });
  const nudge = isBlank(hand) && !hand.reply ? `What would you tell ${to || 'them'} if they were in the kitchen right now?` : null;

  const toEnvelope = () => {
    if (pen !== null || sel >= 0) {
      setPen(null);
      return setSel(-1);
    }
    if (!to) return Alert.alert('Who is it for?', 'Write their name at the top of the card.');
    if (!draft.senderName.trim()) return Alert.alert('Who is it from?', 'Write your name at the top, so they know.');
    if (!draft.front) return Alert.alert('It has no front yet', 'Pick the photo they see first.', [{ text: 'Pick the front', onPress: () => setStep('front') }]);
    if (isBlank(hand)) return Alert.alert('The back is still empty', hand.reply ? 'Write something on it first.' : 'Put something on the card first. A line with the pen is enough.');
    setStep('envelope');
  };

  const seal = () => {
    if ([draft.senderName, draft.recipientLabel, ...textsOf(hand)].some(hasBlockedWord)) return Alert.alert('Not this time', BLOCKED_MESSAGE);
    if (draft.signing)
      return Alert.alert('It’s still going round', 'The link you sent for signing is still open. Take the card back first, so nobody’s line is lost.', [
        { text: 'Take it back', onPress: () => setOpen('pass') },
        { text: 'Cancel', style: 'cancel' },
      ]);
    // Before the first letter, the sender agrees to the terms (App Review guideline 1.2).
    if (prefs.get(TERMS_KEY) !== '1') {
      return Alert.alert(
        'Before your first letter',
        'Postling is for kind letters to people you know. By sending, you agree to the terms: no harassment, hate, nudity, violence or anything you don’t have the right to share. Letters that break them are removed, and so are senders who keep breaking them.',
        [
          { text: 'Read the terms', onPress: () => Linking.openURL(`${config.linkBase}/terms`) },
          { text: 'Not now', style: 'cancel' },
          {
            text: 'I agree',
            onPress: () => {
              prefs.set(TERMS_KEY, '1');
              seal();
            },
          },
        ],
      );
    }
    router.push('/send');
  };

  const leave = () => router.dismissTo('/');
  const measure = (e: { nativeEvent: { layout: { width: number; height: number } } }) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const cardWidth = Math.max(0, Math.min(room.w, (room.h * 100) / hand.h));
  const envWidth = Math.max(0, Math.min(room.w, (room.h * 100) / ENVELOPE_H));

  const sheets = (
    <>
      {open === 'words' && <WordsSheet was={item?.kind === 'words' ? item.text : undefined} onClose={close} onDone={addWords} />}
      {open === 'photo' && (
        <PhotoSheet
          onClose={close}
          onPick={(from) => {
            close();
            afterSheet(() => addPhotos(from));
          }}
          onVideo={() => {
            close();
            afterSheet(addVideo);
          }}
        />
      )}
      {open === 'paper' && <PaperSheet look={look} onClose={close} onDone={addPaper} />}
      {open === 'voice' && (
        <VoiceSheet look={look} from={draft.senderName} onClose={close} onDone={(v) => put((h) => lay(h, { kind: 'voice', audio: v.uri, seconds: v.seconds, wave: v.wave, ...roomFor(h, 50, 17), w: 50, r: 0 }))} />
      )}
      {open === 'sign' && (
        <SignSheet
          onClose={close}
          onDone={(s) => {
            sign(s);
            change((h) => signed(h, s));
            close();
          }}
        />
      )}
      {open === 'postmark' && (
        <PostmarkSheet
          draft={draft}
          onClose={close}
          onDone={(place, weather) => {
            update((d) => ({ hand: { ...d.hand, place: place || undefined, weather: weather || undefined } }));
            close();
          }}
        />
      )}
      {open === 'when' && (
        <WhenSheet
          draft={draft}
          onClose={close}
          onPick={(when, openWhen) => {
            update((d) => ({ when, hand: { ...d.hand, openWhen } }));
            close();
          }}
        />
      )}
      {open === 'look' && (
        <LookSheet
          draft={draft}
          onClose={close}
          onLook={(k: keyof LetterLook, v) =>
            update((d) => ({
              look: { ...d.look, [k]: v },
              // New letters are for what's typed already, too.
              ...(k === 'storyType' ? { hand: { ...d.hand, items: d.hand.items.map((i) => (i.kind === 'words' && !i.lock ? { ...i, type: v, size: refit(i, v) } : i)) } } : {}),
            }))
          }
        />
      )}
      {open === 'pass' && (
        <PassSheet
          draft={draft}
          onClose={close}
          onStart={(signing) => update({ signing })}
          onBack={(lines) => {
            if (lines.length)
              change((h) =>
                lines.slice(0, SIGN_STRIP.max).reduce<Hand>(
                  (n, l, i) => lay(n, { kind: 'sign', paths: l.lines.map((x) => x.d), box: [0, 0, SIGN_STRIP.w, SIGN_STRIP.h], hex: penHex(l.lines[0]?.c ?? 0, look), by: l.name, ...signStripSpot(i) }),
                  { ...h, h: UNFOLDED_H },
                ),
              );
            update({ signing: undefined });
            close();
            if (lines.length) setStep('card');
          }}
        />
      )}
    </>
  );

  /* ---------- what's on the table ---------- */

  if (step === 'front')
    return (
      <Ground color={colors.desk} left={{ label: 'Not now', onPress: leave }}>
        <Text style={styles.h1} accessibilityRole="header">{draft.front ? 'The front' : 'Pick the front'}</Text>
        <View style={styles.middle} onLayout={measure}>
          <Pressable
            onPress={() => pickFront('library')}
            style={[styles.front, { width: Math.min(room.w, (room.h * 100) / CARD_H), aspectRatio: 100 / CARD_H }, !draft.front && styles.empty]}
            accessibilityRole="button"
            accessibilityLabel={draft.front ? 'The front of your card. Tap to choose another photo' : 'Choose the front photo'}>
            {busy ? (
              <ActivityIndicator color={colors.rust} size="large" accessibilityLabel="Getting the photo ready" />
            ) : draft.front ? (
              <>
                <Image source={{ uri: draft.front.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <FrontCaption from={draft.senderName} to={draft.recipientLabel} />
              </>
            ) : (
              <Text style={styles.hint}>One photo, the first thing they see.</Text>
            )}
          </Pressable>
        </View>
        <View style={styles.foot}>
          {draft.front ? (
            <>
              <Button label="Turn it over" tone="rust" onPress={() => setStep('card')} />
              <View style={styles.pair}>
                <Button label="Another photo" tone="ghost" style={styles.half} onPress={() => pickFront('library')} />
                <Button label="Take a photo" tone="ghost" style={styles.half} onPress={() => pickFront('camera')} />
              </View>
            </>
          ) : (
            <>
              <Button label="Choose a photo" tone="rust" onPress={() => pickFront('library')} />
              <Button label="Take a photo" tone="ghost" onPress={() => pickFront('camera')} />
            </>
          )}
        </View>
      </Ground>
    );

  if (step === 'envelope')
    return (
      <Ground
        color={colors.table}
        left={{ label: 'Back to the card', onPress: () => setStep('card') }}
        right={{ label: 'Undo', onPress: () => update((d) => ({ hand: { ...d.hand, addr: d.hand.addr.slice(0, -1) } })), disabled: !hand.addr.length }}>
        <Text style={styles.h1} accessibilityRole="header">Address it to {to}</Text>
        <View style={styles.middle} onLayout={measure}>
          {envWidth > 0 && (
            <EnvelopeFront look={look} to={to} sentAt={today} outside={hand} stamp={draft.front ?? undefined} width={envWidth}>
              <PenPad
                w={100}
                h={ENVELOPE_H}
                u={envWidth / 100}
                hex={envelopePen(look)}
                label="The envelope, to write on"
                onLine={(p) => update((d) => ({ hand: { ...d.hand, addr: [...d.hand.addr, { c: 0, d: lineOf(p) }] } }))}
              />
            </EnvelopeFront>
          )}
        </View>
        <Text style={[styles.tip, { paddingBottom: 12 }]}>Write on it with your finger: a name, a doodle.</Text>
        <View style={styles.foot}>
          <View style={styles.grid}>
            <Tile
              label="Stamp"
              detail={hand.stamp ? 'Your own' : 'From your photos'}
              onPress={async () => {
                const [stamp] = await pickPhotos().catch(() => []);
                if (stamp) update((d) => ({ hand: { ...d.hand, stamp } }));
              }}
            />
            <Tile label={hand.place || 'Postmark'} detail={hand.place ? 'Postmark' : 'Where you wrote it'} onPress={() => setOpen('postmark')} />
            <Tile label={whenWords(draft)} detail="When to open it" onPress={() => setOpen('when')} />
            <Tile label="Make it yours" detail="Envelope, wax, paper" onPress={() => setOpen('look')} />
          </View>
          {!hand.reply && <Button label={draft.signing ? 'Who has signed it?' : 'Let others sign it first'} tone="ghost" onPress={() => setOpen('pass')} />}
          <Button label="Put the card in and seal it" tone="rust" onPress={seal} />
        </View>
        {sheets}
      </Ground>
    );

  return (
    <Ground
      color={colors.desk}
      left={{ label: started ? 'Save for later' : 'Not now', onPress: leave }}
      right={{ label: 'Undo', onPress: undo, disabled: !past.length }}>
      {hand.reply ? (
        <Text style={[styles.h1, { paddingBottom: 10 }]} accessibilityRole="header">Write back to {to}</Text>
      ) : (
        <View style={styles.names}>
          {draft.front && (
            <Pressable onPress={() => setStep('front')} style={({ pressed }) => [styles.frontThumb, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Back to the front of the card">
              <Image source={{ uri: draft.front.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            </Pressable>
          )}
          <Name label="To" value={draft.recipientLabel} onChange={(t) => update({ recipientLabel: t })} placeholder="who is it for?" grow={3} />
          <Name label="From" value={draft.senderName} onChange={(t) => update({ senderName: t })} placeholder="you" grow={2} />
        </View>
      )}
      <View style={styles.middle} onLayout={measure}>
        {cardWidth > 0 && (
          <HandTable hand={hand} look={look} from={draft.senderName} width={cardWidth} sel={sel} onSelect={select} pen={pen} onChange={change} onSign={() => (signature ? change((h) => signed(h, signature)) : setOpen('sign'))} nudge={nudge} />
        )}
      </View>
      {busy && busy !== 'front' ? (
        <View style={styles.busy} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.tip}>{busy}</Text>
        </View>
      ) : pen !== null ? (
        <View style={styles.tools}>
          <View style={styles.pens} accessibilityRole="radiogroup">
            {PENS.map((p, c) => (
              <Pressable
                key={p}
                onPress={() => {
                  setPen(c);
                  setLastPen(c);
                }}
                style={styles.penHit}
                accessibilityRole="radio"
                accessibilityState={{ selected: pen === c }}
                accessibilityLabel={`${inks[p].label} ink`}>
                <View style={[styles.penDot, { backgroundColor: penHex(c, look) }, pen === c && styles.penOn]} />
              </Pressable>
            ))}
          </View>
          {hand.reply && hand.h < UNFOLDED_H ? (
            <Button label="Fold out more paper" tone="ghost" onPress={() => change((h) => ({ ...h, h: UNFOLDED_H }))} />
          ) : (
            <Text style={styles.tip}>Write anywhere, also across a photo.</Text>
          )}
        </View>
      ) : item ? (
        <View style={styles.tools}>
          <View style={styles.chips}>
            {item.kind === 'words' && <Chip label="Edit" onPress={() => setOpen('words')} />}
            <Chip label="−" say="Smaller" onPress={() => alter(resized(item, item.w * 0.87))} />
            <Chip label="+" say="Bigger" onPress={() => alter(resized(item, item.w * 1.15))} />
            <Chip label="Tilt" onPress={() => alter({ ...item, r: +(item.r + (item.r >= 9 ? -18 : 3)).toFixed(1) })} />
            <Chip
              label="Remove"
              onPress={() => {
                change({ ...hand, items: hand.items.filter((i) => i !== item) });
                setSel(-1);
              }}
            />
          </View>
          <Text style={styles.tip}>{item.kind === 'words' ? 'Tap a word to cross it out.' : 'Drag the corner to turn it and change its size.'}</Text>
        </View>
      ) : (
        <View style={[styles.tools, styles.bar]}>
          <Tool icon="pen" label="Pen" onPress={() => setPen(lastPen)} />
          <Tool icon="words" label="Words" onPress={() => setOpen('words')} />
          <Tool icon="photo" label="Photo" onPress={() => setOpen('photo')} />
          <Tool icon="paper" label="Paper" onPress={() => setOpen('paper')} />
          <Tool
            icon="voice"
            label="Voice"
            onPress={() =>
              hand.items.filter((i) => i.kind === 'voice' && !i.lock).length >= LIMITS.voices ? Alert.alert('That’s plenty of talking', `A card holds up to ${LIMITS.voices} voices. Take one off to add another.`) : setOpen('voice')
            }
          />
        </View>
      )}
      <View style={styles.foot}>
        <Button label={pen !== null ? 'Put the pen down' : item ? 'Done' : 'Now the envelope'} tone={pen !== null || item ? 'ink' : 'rust'} onPress={toEnvelope} />
      </View>
      {sheets}
    </Ground>
  );
}

/** Words in other letters, kept about as high as they were: a wide typewriter would otherwise run off the card. */
function refit(i: Extract<CardItem, { kind: 'words' }>, type: string): number {
  const was = heightOf(i);
  let size = (i.size * fontSizeOf(i.type, 1)) / fontSizeOf(type, 1);
  while (size > 2 && layoutWords(i.text, type, size, i.w).h > was * 1.25) size *= 0.95;
  return size;
}

type Corner = { label: string; onPress: () => void; disabled?: boolean };
function Ground({ color, left, right, children }: { color: string; left: Corner; right?: Corner; children: ReactNode }) {
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: color }]}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          {[left, right].map((c, i) =>
            c ? (
              <Pressable key={i} onPress={c.onPress} disabled={c.disabled} style={[styles.corner, c.disabled && { opacity: 0.4 }]} accessibilityRole="button" accessibilityState={{ disabled: !!c.disabled }}>
                <Text style={styles.cornerText}>{c.label}</Text>
              </Pressable>
            ) : null,
          )}
        </View>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Name({ label, value, onChange, placeholder, grow }: { label: string; value: string; onChange: (t: string) => void; placeholder: string; grow: number }) {
  return (
    <View style={[styles.name, { flexGrow: grow, flexBasis: grow * 20 }]}>
      <Text style={styles.nameLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#6B5A43" maxLength={40} returnKeyType="done" style={styles.nameInput} accessibilityLabel={label === 'To' ? 'Who it’s for' : 'Your name'} />
    </View>
  );
}

const Tile = ({ label, detail, onPress }: { label: string; detail: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && styles.pressed]} accessibilityRole="button">
    <Text style={styles.tileLabel} numberOfLines={2}>{label}</Text>
    <Text style={styles.tileDetail}>{detail}</Text>
  </Pressable>
);

const Chip = ({ label, say, onPress }: { label: string; say?: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={say ?? label}>
    <Text style={styles.chipText}>{label}</Text>
  </Pressable>
);

const icons = {
  pen: 'M4 20l1-4.5L16 4.5 19.5 8 8.5 19zM13.5 7l3.5 3.5',
  words: 'M5 6h14M12 6v13M9 19h6',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  paper: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13c1.5-2 3 2 4.5 0s1.5 0 1.5 0M9 17h4',
  voice: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4',
};
const Tool = ({ icon, label, onPress }: { icon: keyof typeof icons; label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={({ pressed }) => [styles.tool, pressed && styles.pressed]} accessibilityRole="button">
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d={icons[icon]} />
    </Svg>
    <Text style={styles.toolText} maxFontSizeMultiplier={1.3}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  corner: { minHeight: minTap, paddingHorizontal: 10, justifyContent: 'center' },
  cornerText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  h1: { fontFamily: fonts.serif, fontSize: 27, lineHeight: 34, color: colors.ink, paddingHorizontal: 22, paddingBottom: 4 },
  middle: { flex: 1, minHeight: 120, marginHorizontal: 20, marginVertical: 10, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: 20, paddingBottom: 10, gap: 10 },
  tip: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, color: colors.ink, textAlign: 'center', paddingHorizontal: 20 },
  hint: { fontFamily: fonts.ui, fontSize: 18, lineHeight: 25, color: colors.ink, textAlign: 'center' },
  front: { borderRadius: 4, overflow: 'hidden', backgroundColor: '#F5E9D3', alignItems: 'center', justifyContent: 'center' },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#A88C63', padding: 32 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, paddingHorizontal: 10 },

  frontThumb: { width: 44, height: 50, borderWidth: 2, borderColor: '#FFFFFF', transform: [{ rotate: '-3deg' }] },
  names: { flexDirection: 'row', gap: 14, paddingHorizontal: 20 },
  name: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, borderBottomWidth: 1.5, borderBottomColor: '#A88C63' },
  nameLabel: { fontFamily: fonts.uiMedium, fontSize: 16, color: '#5B4B36' },
  nameInput: { flex: 1, minWidth: 0, minHeight: minTap, fontFamily: fonts.serif, fontSize: 21, color: colors.ink, paddingVertical: 4 },

  tools: { minHeight: 88, justifyContent: 'center', gap: 8, paddingBottom: 10 },
  bar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 16 },
  tool: { flex: 1, maxWidth: 84, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radius.md, backgroundColor: '#F7EBD6' },
  toolText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.ink },
  pens: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  penHit: { width: 54, height: 48, alignItems: 'center', justifyContent: 'center' },
  penDot: { width: 34, height: 34, borderRadius: 17 },
  penOn: { borderWidth: 4, borderColor: colors.card, transform: [{ scale: 1.2 }] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  chip: { minHeight: minTap, minWidth: 54, paddingHorizontal: 15, borderRadius: 24, backgroundColor: '#F7EBD6', alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  busy: { minHeight: 88, alignItems: 'center', justifyContent: 'center', gap: 8 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 62, borderRadius: radius.md, backgroundColor: '#F3E3CC', paddingHorizontal: 15, paddingVertical: 9, justifyContent: 'center' },
  tileLabel: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  tileDetail: { fontFamily: fonts.ui, fontSize: 15, color: '#5B4B36' },
});
