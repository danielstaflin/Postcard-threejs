import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BLOCKED_MESSAGE, hasBlockedWord } from '../../convex/wordFilter';

import { Button } from '@/components/Button';
import { CardBackEditor } from '@/components/CardBackEditor';
import { EnvelopePreview } from '@/components/EnvelopePreview';
import { FrontCaption } from '@/components/FrontCaption';
import { LookSwatch } from '@/components/LookSwatch';
import { TopBar } from '@/components/TopBar';
import { VideoViewer } from '@/components/VideoViewer';
import { arrivalWords, nextMorning, service, type ArrivalChoice, type StoryBlock, type VideoRef } from '@/data';
import { pickPhotos } from '@/lib/photos';
import { prefs } from '@/lib/prefs';
import { config } from '@/config';
import { MAX_VIDEOS, pickVideo, videoCount, VideoProblem } from '@/lib/video';
import { useDraft } from '@/state/draft';
import { envelopePatterns, envelopes, inks, papers, sealMarks, seals, storyTypes, type LetterLook } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

const arrivalOptions: { key: string; label: string; choice: () => ArrivalChoice }[] = [
  { key: 'morning', label: 'Tomorrow 08:00', choice: () => ({ kind: 'tomorrowMorning' }) },
  // For trying the whole journey in a couple of minutes while testing.
  { key: 'soon', label: 'In 2 minutes', choice: () => ({ kind: 'at', iso: new Date(Date.now() + 120_000).toISOString() }) },
  { key: 'now', label: 'Right away', choice: () => ({ kind: 'now' }) },
];

type Step = 'card' | 'look' | 'send';
const steps: { key: Step; label: string }[] = [
  { key: 'card', label: 'The card' },
  { key: 'look', label: 'Make it yours' },
  { key: 'send', label: 'Send' },
];

/** What you can dress, in the order of the tabs. Paper, ink and words dress the letter; the rest the envelope. */
const parts = [
  { key: 'envelope', label: 'Envelope', focus: 'envelope' },
  { key: 'pattern', label: 'Pattern', focus: 'envelope' },
  { key: 'seal', label: 'Wax', focus: 'envelope' },
  { key: 'sealMark', label: 'Seal mark', focus: 'envelope' },
  { key: 'paper', label: 'Paper', focus: 'letter' },
  { key: 'ink', label: 'Ink', focus: 'letter' },
  { key: 'storyType', label: 'Letters', focus: 'letter' },
] as const;
type Part = (typeof parts)[number]['key'];

type Choice = { key: string; label: string };
const choicesFor = (part: Part): Choice[] => {
  const set: Record<string, string | { label: string }> = {
    envelope: envelopes,
    pattern: envelopePatterns,
    seal: seals,
    sealMark: sealMarks,
    paper: papers,
    ink: inks,
    storyType: storyTypes,
  }[part] as never;
  return Object.entries(set).map(([key, v]) => ({ key, label: typeof v === 'string' ? v : v.label }));
};

/** Write a card in three steps: the card itself, dressing the letter, and when it lands. */
/** Set once the sender has agreed to the terms on this phone. */
const TERMS_KEY = 'postling.termsAgreed.v1';

export default function Write() {
  const { draft, update } = useDraft();
  const [step, setStep] = useState<Step>('card');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [part, setPart] = useState<Part>('envelope');
  const [arrivalKey, setArrivalKey] = useState('morning');
  // Photos or a video picked but still being prepared, shown as placeholders right where they'll go.
  const [pending, setPending] = useState<{ at: number; count: number; video?: boolean } | null>(null);
  const [playing, setPlaying] = useState<VideoRef | null>(null);
  const [frontLoading, setFrontLoading] = useState(false);

  // Sign with the name used last time.
  useEffect(() => {
    if (!draft.senderName) service.myName().then((n) => n && update((d) => (d.senderName ? {} : { senderName: n })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickFront = async () => {
    try {
      const [p] = await pickPhotos({ onPicked: () => setFrontLoading(true) });
      if (p) update({ front: p });
    } finally {
      setFrontLoading(false);
    }
  };

  const addPhotos = async (at: number) => {
    try {
      const ps = await pickPhotos({ multiple: true, onPicked: (count) => setPending({ at, count }) });
      if (!ps.length) return;
      // Each photo starts full width; the person pairs them up on the card if they like.
      const blocks: StoryBlock[] = ps.map((image) => ({ kind: 'photo', image }));
      update((d) => ({ story: [...d.story.slice(0, at), ...blocks, ...d.story.slice(at)] }));
    } catch {
      Alert.alert('Couldn’t add those photos', 'Please try again.');
    } finally {
      setPending(null);
    }
  };

  const addVideo = async (at: number) => {
    if (videoCount(draft.story) >= MAX_VIDEOS) {
      Alert.alert('That’s plenty of film', `A card holds up to ${MAX_VIDEOS} videos. Remove one to add another.`);
      return;
    }
    try {
      const video = await pickVideo(() => setPending({ at, count: 1, video: true }));
      if (video) update((d) => ({ story: [...d.story.slice(0, at), { kind: 'video', video }, ...d.story.slice(at)] }));
    } catch (e) {
      Alert.alert('Couldn’t add that video', e instanceof VideoProblem ? e.message : 'Please try again, or pick another one.');
    } finally {
      setPending(null);
    }
  };

  // With larger text, fewer and wider choices per row, so their names still fit.
  const { fontScale } = useWindowDimensions();
  const choiceWidth = 76 * Math.min(2, Math.max(1, fontScale));

  const setLook = (k: keyof LetterLook, v: string) => {
    if (draft.look[k] === v) return;
    Haptics.selectionAsync().catch(() => {});
    update((d) => ({ look: { ...d.look, [k]: v } }));
  };

  const cardReady = draft.senderName.trim().length > 0 && draft.recipientLabel.trim().length > 0 && !!draft.front;
  const missing = !draft.recipientLabel.trim()
    ? 'who it’s for'
    : !draft.senderName.trim()
      ? 'your name'
      : !draft.front
        ? 'a front photo'
        : null;

  // Each step starts at the top, so the envelope is in view when you dress it.
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const next = () => {
    if (step === 'card') {
      if (!cardReady) {
        Alert.alert('Almost there', `Add ${missing} first.`);
        return;
      }
      setStep('look');
    } else if (step === 'look') setStep('send');
  };

  const seal = () => {
    const words = [draft.senderName, draft.recipientLabel, ...draft.story.flatMap((b) => (b.kind === 'text' ? [b.text] : []))];
    if (words.some(hasBlockedWord)) {
      Alert.alert('Not this time', BLOCKED_MESSAGE);
      return;
    }
    // Before the first letter, the sender agrees to the terms (App Review guideline 1.2).
    if (prefs.get(TERMS_KEY) !== '1') {
      Alert.alert(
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
      return;
    }
    const chosen = arrivalOptions.find((o) => o.key === arrivalKey)!.choice();
    update({ arrival: chosen, story: draft.story.filter((b) => b.kind !== 'text' || b.text.trim()) });
    router.push('/send');
  };

  const landsAt = arrivalKey === 'morning' ? arrivalWords(nextMorning().toISOString()) : arrivalKey === 'soon' ? 'in 2 minutes' : 'right away';
  const focus = parts.find((p) => p.key === part)!.focus;
  const env = envelopes[draft.look.envelope];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <TopBar title="Write a card" close={step === 'card'} onBack={step === 'card' ? undefined : () => setStep(step === 'send' ? 'look' : 'card')} />
      <Steps current={step} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroller} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          {step === 'card' && (
            <>
              {/* The address, written on a strip of the envelope */}
              <View style={[styles.address, { backgroundColor: env.base }]}>
                <View style={styles.addrRow}>
                  <Text style={[styles.addrLabel, { color: env.onColor }]}>To</Text>
                  <TextInput
                    value={draft.recipientLabel}
                    onChangeText={(t) => update({ recipientLabel: t })}
                    placeholder="Grandma, Jonas, an old friend"
                    placeholderTextColor={env.onColor + 'D9'}
                    style={[styles.addrInput, styles.addrTo, { color: env.onColor }]}
                    maxLength={40}
                    returnKeyType="done"
                    accessibilityLabel="Who it’s for"
                  />
                </View>
                <View style={[styles.addrRule, { backgroundColor: env.onColor }]} />
                <View style={styles.addrRow}>
                  <Text style={[styles.addrLabel, { color: env.onColor }]}>From</Text>
                  <TextInput
                    value={draft.senderName}
                    onChangeText={(t) => update({ senderName: t })}
                    placeholder="Your name"
                    placeholderTextColor={env.onColor + 'D9'}
                    style={[styles.addrInput, { color: env.onColor }]}
                    maxLength={40}
                    autoComplete="given-name"
                    returnKeyType="done"
                    accessibilityLabel="Your name"
                  />
                </View>
              </View>

              <View style={styles.sides} accessibilityRole="tablist">
                {(['front', 'back'] as const).map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setSide(s)}
                    style={[styles.sideTab, side === s && styles.sideOn]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: side === s }}>
                    <Text style={[styles.sideText, side === s && styles.sideTextOn]}>{s === 'front' ? 'Front' : 'Back'}</Text>
                  </Pressable>
                ))}
              </View>

              {side === 'front' ? (
                <>
                  <Pressable onPress={pickFront} style={[styles.front, !draft.front && styles.frontEmpty]} accessibilityRole="button" accessibilityLabel={draft.front ? 'Change the front photo' : 'Choose the front photo'}>
                    {frontLoading ? (
                      <ActivityIndicator color={colors.rust} size="large" accessibilityLabel="Getting the photo ready" />
                    ) : draft.front ? (
                      <>
                        <Image source={{ uri: draft.front.uri }} style={styles.frontImg} contentFit="cover" />
                        <FrontCaption from={draft.senderName} to={draft.recipientLabel} />
                        <View style={styles.change}>
                          <Text style={styles.changeText}>Change</Text>
                        </View>
                      </>
                    ) : (
                      <>
                        <Text style={styles.frontTitle}>The front</Text>
                        <Text style={styles.frontHint}>One photo, the first thing they see. Tap to choose it.</Text>
                      </>
                    )}
                  </Pressable>
                  {draft.front && (
                    <Button label="Turn it over" tone="ghost" onPress={() => setSide('back')} accessibilityLabel="Turn the card over to write the back" />
                  )}
                </>
              ) : (
                <CardBackEditor
                  story={draft.story}
                  pending={pending}
                  look={draft.look}
                  senderName={draft.senderName}
                  onChange={(story) => update({ story })}
                  onPlay={setPlaying}
                  onAdd={(kind, at) =>
                    kind === 'photos' ? addPhotos(at) : kind === 'video' ? addVideo(at) : router.push({ pathname: '/handwriting', params: { at: String(at) } })
                  }
                />
              )}
            </>
          )}

          {step === 'look' && (
            <>
              <EnvelopePreview look={draft.look} senderName={draft.senderName} recipientLabel={draft.recipientLabel} focus={focus} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.partTabs} accessibilityRole="tablist">
                {parts.map((p) => (
                  <Pressable
                    key={p.key}
                    onPress={() => setPart(p.key)}
                    style={[styles.partTab, part === p.key && styles.partOn]}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: part === p.key }}>
                    <Text style={[styles.partText, part === p.key && styles.partTextOn]}>
                      {p.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.choices} accessibilityRole="radiogroup">
                {choicesFor(part).map((c) => {
                  const on = (draft.look[part] ?? 'plain') === c.key;
                  return (
                    <Pressable
                      key={c.key}
                      onPress={() => setLook(part, c.key)}
                      style={[styles.choice, { width: choiceWidth }]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={c.label}>
                      <View style={[styles.dot, on && styles.dotOn]}>
                        <LookSwatch part={part} value={c.key} look={draft.look} initial={(draft.senderName.trim()[0] ?? 'D').toUpperCase()} />
                      </View>
                      <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>
                        {c.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 'send' && (
            <>
              <EnvelopePreview look={draft.look} senderName={draft.senderName} recipientLabel={draft.recipientLabel} focus="envelope" />
              <Text style={styles.h2} accessibilityRole="header">
                When does it land with {draft.recipientLabel.trim()}?
              </Text>
              <View style={styles.whenList} accessibilityRole="radiogroup">
                {arrivalOptions.map((o) => {
                  const on = o.key === arrivalKey;
                  return (
                    <Pressable key={o.key} onPress={() => setArrivalKey(o.key)} style={[styles.when, on && styles.whenOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                      <Text style={[styles.whenText, on && styles.whenTextOn]}>{o.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.note}>It lands {landsAt}. They can see it’s coming, but it stays sealed until then.</Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={styles.footer}>
        {step === 'send' ? (
          <Button label="Seal it" tone="rust" onPress={seal} />
        ) : (
          <Button label={step === 'card' ? 'Next: make it yours' : 'Next: when it lands'} tone="ink" onPress={next} />
        )}
      </View>
      <VideoViewer video={playing} onClose={() => setPlaying(null)} canSave={false} />
    </SafeAreaView>
  );
}

function Steps({ current }: { current: Step }) {
  const at = steps.findIndex((s) => s.key === current);
  // Three names side by side don't fit with larger text; then only the current one shows.
  const big = useWindowDimensions().fontScale > 1.3;
  return (
    <View style={styles.stepsWrap} accessible accessibilityLabel={`Step ${at + 1} of 3: ${steps[at].label}`}>
      <View style={styles.steps}>
      {steps.map((s, i) => (
        <View key={s.key} style={styles.stepItem}>
          <View style={[styles.stepBar, i <= at && styles.stepBarOn]} />
          {!big && (
            <Text style={[styles.stepText, i === at && styles.stepTextOn]} numberOfLines={1}>
              {s.label}
            </Text>
          )}
        </View>
      ))}
      </View>
      {big && <Text style={[styles.stepText, styles.stepTextOn]}>{`${at + 1} of 3: ${steps[at].label}`}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 18, paddingBottom: 40 },
  stepsWrap: { gap: 6, paddingHorizontal: 20, paddingBottom: 4 },
  steps: { flexDirection: 'row', gap: 8 },
  stepItem: { flex: 1, gap: 6 },
  stepBar: { height: 4, borderRadius: 2, backgroundColor: colors.line },
  stepBarOn: { backgroundColor: colors.rust },
  stepText: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.mute },
  stepTextOn: { color: colors.ink, fontFamily: fonts.uiSemiBold },

  address: { borderRadius: radius.lg, paddingHorizontal: 18, paddingVertical: 10 },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  addrLabel: { fontFamily: fonts.uiSemiBold, fontSize: 15, minWidth: 44, flexShrink: 0 },
  addrInput: { flex: 1, fontFamily: fonts.ui, fontSize: 18, paddingVertical: 8 },
  addrTo: { fontFamily: fonts.serif, fontSize: 22 },
  addrRule: { height: 1, opacity: 0.25 },

  sides: { flexDirection: 'row', backgroundColor: colors.bg2, borderRadius: radius.md, padding: 4, alignSelf: 'center' },
  sideTab: { minHeight: 44, minWidth: 110, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sideOn: { backgroundColor: colors.card, shadowColor: '#2A2623', shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  sideText: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.mute },
  sideTextOn: { color: colors.ink },

  front: {
    aspectRatio: 4 / 5,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.bg2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2A2623',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  frontEmpty: { borderWidth: 1.5, borderColor: colors.line, borderStyle: 'dashed', padding: 32, gap: 8 },
  frontTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  frontHint: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute, textAlign: 'center' },
  frontImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  change: { position: 'absolute', right: 12, top: 12, backgroundColor: 'rgba(42,38,35,.72)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  changeText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.bg },

  partTabs: { gap: 8, paddingVertical: 2 },
  partTab: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: colors.bg2 },
  partOn: { backgroundColor: colors.ink },
  partText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.ink },
  partTextOn: { color: colors.bg },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', paddingTop: 6 },
  choice: { alignItems: 'center', gap: 6, width: 76 },
  dot: { width: 72, height: 72, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  dotOn: { borderColor: colors.ink, transform: [{ scale: 1.05 }] },
  choiceLabel: { fontFamily: fonts.uiMedium, fontSize: 13, color: colors.mute, textAlign: 'center' },
  choiceLabelOn: { color: colors.ink, fontFamily: fonts.uiSemiBold },

  h2: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  whenList: { gap: 10 },
  when: { minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 18, justifyContent: 'center' },
  whenOn: { borderColor: colors.ink, borderWidth: 2.5 },
  whenText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  whenTextOn: {},
  note: { fontFamily: fonts.ui, fontSize: 16, color: colors.mute },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
});
