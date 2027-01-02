import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { BLOCKED_MESSAGE, hasBlockedWord } from '../../../convex/wordFilter';

import { Button } from '@/components/Button';
import { EnvelopePreview } from '@/components/EnvelopePreview';
import { EnvelopeFront } from '@/components/hand/EnvelopeFront';
import { Strokes } from '@/components/hand/HandCard';
import { PenPad } from '@/components/hand/PenPad';
import { InkLifter } from '@/components/InkLifter';
import { LookSwatch } from '@/components/LookSwatch';
import { Sheet, SheetRow, useProblem } from '@/components/Sheet';
import { service, type ImageRef, type Signature as Signer } from '@/data';
import { inkHex, lineOf, signatureFrom } from '@/hand/layout';
import { LIMITS, SIGN_STRIP } from '@/hand/model';
import type { Signature } from '@/lib/keep';
import { pickPaperPhoto } from '@/lib/photos';
import type { Draft, When } from '@/state/draft';
import { envelopePatterns, envelopes, inks, papers, sealMarks, seals, storyTypes, type LetterLook } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

/* ---------- on the card ---------- */

export function WordsSheet({ was, onClose, onDone }: { was?: string; onClose: () => void; onDone: (text: string) => void }) {
  const [text, setText] = useState(was ?? '');
  const [note, say] = useProblem();
  return (
    <Sheet
      title={was === undefined ? 'Type some words' : 'Change the words'}
      text="They’re typed onto the card. Once they’re there, tap a word to cross it out."
      onClose={onClose}
      footer={<Button label="Put it on the card" tone="rust" disabled={!text.trim()} onPress={() => (hasBlockedWord(text) ? say(BLOCKED_MESSAGE) : onDone(text.trim()))} />}>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
        maxLength={LIMITS.words}
        placeholder="A few words are plenty"
        placeholderTextColor={colors.mute}
        style={styles.area}
        accessibilityLabel="Your words"
      />
      {note}
    </Sheet>
  );
}

export function PhotoSheet({ onClose, onPick, onVideo }: { onClose: () => void; onPick: (from: 'library' | 'camera') => void; onVideo: () => void }) {
  return (
    <Sheet title="Tape something on" onClose={onClose}>
      <View style={styles.rows}>
        <SheetRow label="From your photos" detail="Pick up to four at once" onPress={() => onPick('library')} />
        <SheetRow label="Take a photo" onPress={() => onPick('camera')} />
        <SheetRow label="A video" detail="Up to 30 seconds" onPress={onVideo} />
      </View>
    </Sheet>
  );
}

type Paper = { step: 'what' } | { step: 'how' | 'busy' | 'failed'; drawing: boolean; src?: string } | { step: 'done'; drawing: boolean; image: ImageRef };

/** Lifts handwriting or a drawing off a photo of paper. */
export function PaperSheet({ look, onClose, onDone }: { look: LetterLook; onClose: () => void; onDone: (image: ImageRef, drawing: boolean) => void }) {
  const [at, setAt] = useState<Paper>({ step: 'what' });
  const [note, say] = useProblem();
  const take = async (from: 'camera' | 'library', drawing: boolean) => {
    say('');
    try {
      const src = await pickPaperPhoto(from);
      if (src) setAt({ step: 'busy', drawing, src });
    } catch (e) {
      say(e instanceof Error ? e.message : 'That didn’t work. Please try again.');
    }
  };
  const done = useCallback((image: ImageRef) => setAt((a) => (a.step === 'busy' ? { step: 'done', drawing: a.drawing, image } : a)), []);
  const failed = useCallback((why: string) => {
    setAt((a) => (a.step === 'busy' ? { step: 'failed', drawing: a.drawing } : a));
    say(/no writing/i.test(why) ? 'Nothing showed up on the paper. Try a darker pen, and let the paper fill the photo.' : 'The photo couldn’t be read. Please try another one.');
  }, [say]);

  if (at.step === 'what')
    return (
      <Sheet title="Lift something off paper" text="Take a photo of it. The paper disappears and what you made stays." onClose={onClose}>
        <View style={styles.rows}>
          <SheetRow label="Something you wrote by hand" detail="A line, a note, a recipe" onPress={() => setAt({ step: 'how', drawing: false })} />
          <SheetRow label="A drawing" detail="A child’s drawing keeps its colours" onPress={() => setAt({ step: 'how', drawing: true })} />
        </View>
      </Sheet>
    );
  if (at.step === 'done') {
    const { image, drawing } = at;
    return (
      <Sheet
        title={drawing ? 'Your drawing' : 'Your handwriting'}
        onClose={onClose}
        footer={
          <>
            <Button label="Put it on the card" tone="rust" onPress={() => onDone(image, drawing)} />
            <Button label="Try another photo" tone="ghost" onPress={() => setAt({ step: 'how', drawing })} />
          </>
        }>
        <View style={[styles.paper, { backgroundColor: papers[look.paper].color }]}>
          <Image source={{ uri: image.uri }} tintColor={drawing ? undefined : inkHex(look)} style={{ width: '100%', aspectRatio: Math.max(0.8, image.width / image.height) }} contentFit="contain" accessible accessibilityRole="image" accessibilityLabel={drawing ? 'Your drawing' : 'Your handwriting'} />
        </View>
      </Sheet>
    );
  }
  const { drawing } = at;
  return (
    <Sheet
      title={drawing ? 'Photograph the drawing' : 'Photograph your writing'}
      text="Lay it flat in good light and take the photo from straight above, close enough that the paper fills it. Plain, light paper works best."
      onClose={onClose}
      footer={
        at.step === 'busy' ? null : (
          <>
            <Button label="Take a photo" tone="rust" onPress={() => take('camera', drawing)} />
            <Button label="Choose a photo" tone="ghost" onPress={() => take('library', drawing)} />
          </>
        )
      }>
      {note}
      {at.step === 'busy' && at.src && (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.rust} size="large" />
          <Text style={styles.text} accessibilityLiveRegion="polite">Taking the paper away…</Text>
          <InkLifter src={at.src} colour={drawing} onDone={done} onError={failed} />
        </View>
      )}
    </Sheet>
  );
}

export function SignSheet({ onClose, onDone }: { onClose: () => void; onDone: (s: Signature) => void }) {
  const [strokes, setStrokes] = useState<number[][][]>([]);
  const width = useWindowDimensions().width - 48;
  const u = width / 100;
  const hex = inks.blueBlack.color;
  return (
    <Sheet
      still
      title="Your signature"
      text="Sign once with your finger. It goes on every card after this."
      onClose={onClose}
      footer={
        <>
          <Button label="Sign the card" tone="rust" disabled={!strokes.length} onPress={() => onDone(signatureFrom(strokes))} />
          <Button label="Start over" tone="ghost" disabled={!strokes.length} onPress={() => setStrokes([])} />
        </>
      }>
      <View style={[styles.signPad, { width, height: 56 * u }]}>
        <Strokes lines={strokes.map((s) => ({ c: 0, d: lineOf(s) }))} look={{ paper: 'bone' }} u={u} width={1.3} hex={hex} box={[0, 0, 100, 56]} />
        <PenPad w={100} h={56} u={u} hex={hex} pen={1.3} label="Sign here with your finger" onLine={(p) => setStrokes((s) => [...s, p])} />
      </View>
    </Sheet>
  );
}

/* ---------- on the envelope ---------- */

const useEnvelopeWidth = () => useWindowDimensions().width - 96;
const today = () => Date.now();

export function PostmarkSheet({ draft, onClose, onDone }: { draft: Draft; onClose: () => void; onDone: (place: string, weather: string) => void }) {
  const [place, setPlace] = useState(draft.hand.place ?? '');
  const [weather, setWeather] = useState(draft.hand.weather ?? '');
  const [note, say] = useProblem();
  const width = useEnvelopeWidth();
  return (
    <Sheet
      title="The postmark"
      text="Where you were when you wrote it. Leave a line empty to skip it."
      onClose={onClose}
      footer={<Button label="Stamp it" tone="rust" onPress={() => ([place, weather].some(hasBlockedWord) ? say(BLOCKED_MESSAGE) : onDone(place.trim(), weather.trim()))} />}>
      <View style={styles.env}>
        <EnvelopeFront look={draft.look} to={draft.recipientLabel} sentAt={today()} stamp={draft.front ?? undefined} outside={{ ...draft.hand, place: place.trim(), weather: weather.trim() }} width={width} />
      </View>
      <Field label="Where" value={place} onChange={setPlace} max={LIMITS.place} placeholder="A town, a kitchen, a train" />
      <Field label="And what it was like" value={weather} onChange={setWeather} max={LIMITS.weather} placeholder="2° and windy" />
      {note}
    </Sheet>
  );
}

const whens: { key: When; label: string; detail: string }[] = [
  { key: 'morning', label: 'Tomorrow at 08:00', detail: 'Waiting when they wake up.' },
  { key: 'soon', label: 'In 2 minutes', detail: 'Long enough to make tea.' },
  { key: 'now', label: 'Right away', detail: 'For when it can’t wait.' },
];
export const whenWords = (d: Draft) => (d.hand.openWhen ? `Open ${d.hand.openWhen}` : whens.find((w) => w.key === d.when)!.label);

const ideas = ['when you miss home', 'the night before it starts', 'when it’s been a really bad day', 'when you can’t sleep', 'when you turn 18'];

export function WhenSheet({ draft, onClose, onPick }: { draft: Draft; onClose: () => void; onPick: (when: When, openWhen?: string) => void }) {
  const [choosing, setChoosing] = useState(false);
  const [text, setText] = useState(draft.hand.openWhen ?? '');
  const [note, say] = useProblem();
  const width = useEnvelopeWidth();
  const ow = draft.hand.openWhen;
  if (choosing)
    return (
      <Sheet
        title="Open…"
        text="Finish the sentence. It’s written on the envelope."
        onClose={onClose}
        footer={<Button label="Write it on the envelope" tone="rust" disabled={!text.trim()} onPress={() => (hasBlockedWord(text) ? say(BLOCKED_MESSAGE) : onPick('now', text.trim()))} />}>
        <View style={styles.env}>
          <EnvelopeFront look={draft.look} to={draft.recipientLabel} sentAt={today()} stamp={draft.front ?? undefined} outside={{ ...draft.hand, openWhen: text.trim() || '…' }} width={width} />
        </View>
        <Field label="Open" value={text} onChange={setText} max={LIMITS.openWhen} placeholder="when you miss home" />
        <View style={styles.ideas}>
          {ideas.map((t) => (
            <Pressable key={t} onPress={() => setText(t)} style={styles.idea} accessibilityRole="button">
              <Text style={styles.ideaText}>{t}</Text>
            </Pressable>
          ))}
        </View>
        {note}
      </Sheet>
    );
  return (
    <Sheet title="When should they open it?" text="Nobody can open it before then." onClose={onClose}>
      <View style={styles.rows}>
        {whens.map((w) => (
          <SheetRow key={w.key} label={w.label} detail={w.detail} value={!ow && draft.when === w.key ? 'Chosen' : undefined} onPress={() => onPick(w.key)} />
        ))}
      </View>
      <Text style={styles.label}>Or let them choose the day</Text>
      <SheetRow label={ow ? `Open ${ow}` : 'Open when…'} detail="It stays sealed on their shelf until they need it." value={ow ? 'Chosen' : undefined} onPress={() => setChoosing(true)} />
    </Sheet>
  );
}

/** What you can dress. Paper, ink and letters dress the card; the rest the envelope. */
const parts = [
  { key: 'envelope', label: 'Envelope', focus: 'envelope', of: envelopes },
  { key: 'pattern', label: 'Pattern', focus: 'envelope', of: envelopePatterns },
  { key: 'seal', label: 'Wax', focus: 'envelope', of: seals },
  { key: 'sealMark', label: 'Seal mark', focus: 'envelope', of: sealMarks },
  { key: 'paper', label: 'Paper', focus: 'letter', of: papers },
  { key: 'ink', label: 'Ink', focus: 'letter', of: inks },
  { key: 'storyType', label: 'Letters', focus: 'letter', of: storyTypes },
] as const;

export function LookSheet({ draft, onClose, onLook }: { draft: Draft; onClose: () => void; onLook: (key: keyof LetterLook, value: string) => void }) {
  const [part, setPart] = useState<(typeof parts)[number]>(parts[0]);
  // With larger text, fewer and wider choices per row, so their names still fit.
  const { fontScale } = useWindowDimensions();
  const width = 76 * Math.min(2, Math.max(1, fontScale));
  const choices = Object.entries(part.of as Record<string, string | { label: string }>).map(([key, v]) => ({ key, label: typeof v === 'string' ? v : v.label }));
  return (
    <Sheet title="Make it yours" onClose={onClose} footer={<Button label="Done" tone="ink" onPress={onClose} />}>
      <EnvelopePreview look={draft.look} senderName={draft.senderName} recipientLabel={draft.recipientLabel} focus={part.focus} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabStrip} accessibilityRole="tablist">
        {parts.map((p) => (
          <Pressable key={p.key} onPress={() => setPart(p)} style={[styles.tab, part === p && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: part === p }}>
            <Text style={[styles.tabText, part === p && styles.tabTextOn]}>{p.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.choices} accessibilityRole="radiogroup">
        {choices.map((c) => {
          const on = (draft.look[part.key] ?? 'plain') === c.key;
          return (
            <Pressable
              key={c.key}
              onPress={() => {
                if (!on) Haptics.selectionAsync().catch(() => {});
                onLook(part.key, c.key);
              }}
              style={[styles.choice, { width }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={c.label}>
              <View style={[styles.dot, on && styles.dotOn]}>
                <LookSwatch part={part.key} value={c.key} look={draft.look} initial={(draft.senderName.trim()[0] ?? 'P').toUpperCase()} />
              </View>
              <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

/** Passing the card round: a link everyone signs on, and their lines as they come in. */
export function PassSheet({ draft, onClose, onStart, onBack }: {
  draft: Draft;
  onClose: () => void;
  onStart: (s: { code: string; link: string }) => void;
  /** It's home again, with what they wrote. */
  onBack: (lines: Signer[]) => void;
}) {
  const round = draft.signing;
  const code = round?.code;
  const [lines, setLines] = useState<Signer[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, say] = useProblem();
  const live = useRef(true);
  const offline = 'That didn’t go through. Check your connection and try again.';

  useEffect(() => {
    live.current = true;
    if (!code) return;
    const look = () => service.signatures(code).then((l) => live.current && l && setLines(l), () => {});
    look();
    const id = setInterval(look, 4000);
    return () => {
      live.current = false;
      clearInterval(id);
    };
  }, [code]);

  const share = (link: string) => Share.share({ message: `I’m making a card for ${draft.recipientLabel}. Add a line before I seal it: ${link}` }).catch(() => {});
  const pass = async () => {
    say('');
    setBusy(true);
    try {
      const s = await service.startSigning(draft.senderName, draft.recipientLabel, draft.look.paper);
      onStart(s);
      await share(s.link);
    } catch {
      say(offline);
    } finally {
      setBusy(false);
    }
  };
  const takeBack = async () => {
    if (!code) return;
    setBusy(true);
    try {
      const last = (await service.signatures(code)) ?? lines;
      await service.endSigning(code);
      onBack(last);
    } catch {
      say(offline);
      setBusy(false);
    }
  };

  if (!round)
    return (
      <Sheet
        title="Let others sign it first"
        text="Send a link to whoever should be on it. Each of them adds a line or a drawing, then the card comes back to you to seal."
        onClose={onClose}
        footer={<Button label="Pass it round" tone="rust" disabled={busy} onPress={pass} />}>
        <Text style={styles.text}>They see who it’s for, and not what you wrote. There’s room for {SIGN_STRIP.max}.</Text>
        {note}
      </Sheet>
    );
  return (
    <Sheet
      title={lines.length ? `${lines.length} ${lines.length === 1 ? 'person has' : 'people have'} signed` : 'It’s going round'}
      text={lines.length ? undefined : 'Nobody has signed yet. You can close this and come back later.'}
      onClose={onClose}
      footer={
        <>
          <Button label={lines.length ? 'Put them on the card' : 'Stop waiting'} tone={lines.length ? 'rust' : 'ghost'} disabled={busy} onPress={takeBack} />
          <Button label="Send the link to someone else" tone="ghost" onPress={() => share(round.link)} />
        </>
      }>
      {lines.map((l) => (
        <View key={l.id} style={[styles.strip, { backgroundColor: papers[draft.look.paper].color }]} accessible accessibilityLabel={`Signed by ${l.name}`}>
          <Strokes lines={l.lines} look={draft.look} u={2.6} box={[0, 0, SIGN_STRIP.w, SIGN_STRIP.h]} />
          <Text style={[styles.by, { color: inkHex(draft.look) }]}>{l.name}</Text>
        </View>
      ))}
      {note}
    </Sheet>
  );
}

function Field({ label, value, onChange, max, placeholder }: { label: string; value: string; onChange: (t: string) => void; max: number; placeholder: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} maxLength={max} placeholder={placeholder} placeholderTextColor={colors.mute} style={styles.input} returnKeyType="done" accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 10 },
  text: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.mute },
  label: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.ink },
  area: { minHeight: 150, maxHeight: 260, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 16, fontFamily: fonts.ui, fontSize: 19, lineHeight: 27, color: colors.ink, textAlignVertical: 'top' },
  input: { minHeight: 54, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.ui, fontSize: 18, color: colors.ink },
  paper: { borderRadius: 6, padding: 18 },
  busy: { alignItems: 'center', gap: 14, paddingVertical: 24 },
  signPad: { borderRadius: 6, overflow: 'hidden', backgroundColor: papers.bone.color, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  env: { alignItems: 'center', paddingVertical: 4 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, justifyContent: 'center' },
  ideaText: { fontFamily: fonts.uiMedium, fontSize: 16, color: colors.ink },
  tabStrip: { marginHorizontal: -24, flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 24 },
  tab: { minHeight: 46, paddingHorizontal: 16, borderRadius: 23, justifyContent: 'center', backgroundColor: colors.bg2 },
  tabOn: { backgroundColor: colors.ink },
  tabText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.ink },
  tabTextOn: { color: colors.bg },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
  choice: { alignItems: 'center', gap: 6 },
  dot: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 2.5, borderColor: 'transparent', backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  dotOn: { borderColor: colors.ink },
  choiceLabel: { fontFamily: fonts.uiMedium, fontSize: 14, color: colors.mute, textAlign: 'center' },
  choiceLabelOn: { color: colors.ink, fontFamily: fonts.uiSemiBold },
  strip: { height: SIGN_STRIP.h * 2.6 + 22, borderRadius: 6, overflow: 'hidden' },
  by: { position: 'absolute', left: 12, bottom: 4, fontFamily: fonts.uiMedium, fontSize: 14 },
});
