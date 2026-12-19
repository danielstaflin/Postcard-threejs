import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Swatches } from '@/components/Swatches';
import { TopBar } from '@/components/TopBar';
import { arrivalWords, nextMorning, service, type ArrivalChoice, type StoryBlock } from '@/data';
import { pickPhotos } from '@/lib/photos';
import { useDraft } from '@/state/draft';
import { envelopes, inks, papers, sealMarks, seals, type LetterLook } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

const arrivalOptions: { key: string; label: string; choice: () => ArrivalChoice }[] = [
  { key: 'morning', label: 'Tomorrow 08:00', choice: () => ({ kind: 'tomorrowMorning' }) },
  // For trying the whole journey in a couple of minutes while testing.
  { key: 'soon', label: 'In 2 minutes', choice: () => ({ kind: 'at', iso: new Date(Date.now() + 120_000).toISOString() }) },
  { key: 'now', label: 'Right away', choice: () => ({ kind: 'now' }) },
];

/** Write a card: who it's for, the front photo, the story, its look and when it lands. */
export default function Write() {
  const { draft, update } = useDraft();
  const [arrivalKey, setArrivalKey] = useState('morning');

  // Sign with the name used last time.
  useEffect(() => {
    if (!draft.senderName) service.myName().then((n) => n && update((d) => (d.senderName ? {} : { senderName: n })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLook = <K extends keyof LetterLook>(k: K, v: LetterLook[K]) => update((d) => ({ look: { ...d.look, [k]: v } }));

  const pickFront = async () => {
    const [p] = await pickPhotos();
    if (p) update({ front: p });
  };

  const addPhotos = async () => {
    const ps = await pickPhotos({ multiple: true });
    if (!ps.length) return;
    // Two photos sit side by side; an odd one out gets the full width.
    const blocks: StoryBlock[] = [];
    for (let i = 0; i < ps.length; i += 2) {
      const [a, b] = [ps[i], ps[i + 1]];
      blocks.push(b ? { kind: 'photoPair', left: a, right: b } : { kind: 'photo', image: a });
    }
    update((d) => ({ story: [...d.story, ...blocks] }));
  };

  const addWords = () => update((d) => ({ story: [...d.story, { kind: 'text', text: '' }] }));
  const setWords = (i: number, text: string) =>
    update((d) => ({ story: d.story.map((b, j) => (j === i && b.kind === 'text' ? { ...b, text } : b)) }));
  const remove = (i: number) => update((d) => ({ story: d.story.filter((_, j) => j !== i) }));

  const ready = draft.senderName.trim().length > 0 && draft.recipientLabel.trim().length > 0 && !!draft.front;

  const seal = () => {
    if (!ready) {
      Alert.alert('Almost there', 'Add your name, who it’s for and a front photo first.');
      return;
    }
    const chosen = arrivalOptions.find((o) => o.key === arrivalKey)!.choice();
    update({ arrival: chosen, story: draft.story.filter((b) => b.kind !== 'text' || b.text.trim()) });
    router.push('/send');
  };

  const landsAt =
    arrivalKey === 'morning' ? arrivalWords(nextMorning().toISOString()) : arrivalKey === 'soon' ? 'in 2 minutes' : 'right away';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <TopBar title="Write a card" close />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Section title="Your name">
            <TextInput
              value={draft.senderName}
              onChangeText={(t) => update({ senderName: t })}
              placeholder="How they know you"
              placeholderTextColor={colors.mute}
              style={styles.input}
              maxLength={40}
              autoComplete="given-name"
              returnKeyType="done"
            />
          </Section>

          <Section title="Who is it for?">
            <TextInput
              value={draft.recipientLabel}
              onChangeText={(t) => update({ recipientLabel: t })}
              placeholder="Grandma, Jonas, my old friend…"
              placeholderTextColor={colors.mute}
              style={styles.input}
              maxLength={40}
              returnKeyType="done"
            />
          </Section>

          <Section title="The front">
            <Pressable onPress={pickFront} style={styles.front} accessibilityRole="button" accessibilityLabel="Choose the front photo">
              {draft.front ? (
                <Image source={{ uri: draft.front.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              ) : (
                <Text style={styles.frontHint}>Choose one photo</Text>
              )}
            </Pressable>
          </Section>

          <Section title="The story on the back">
            {draft.story.map((b, i) => (
              <View key={i} style={styles.block}>
                {b.kind === 'text' ? (
                  <TextInput
                    value={b.text}
                    onChangeText={(t) => setWords(i, t)}
                    placeholder="Write a few words…"
                    placeholderTextColor={colors.mute}
                    style={[styles.input, styles.words]}
                    multiline
                  />
                ) : b.kind === 'handwriting' ? (
                  <View style={[styles.inkBox, { backgroundColor: papers[draft.look.paper].color }]}>
                    <Image
                      source={{ uri: b.image.uri }}
                      tintColor={papers[draft.look.paper].dark ? inks[draft.look.ink].onNight : inks[draft.look.ink].color}
                      style={{ width: '100%', aspectRatio: b.image.width / b.image.height }}
                      contentFit="contain"
                      accessibilityLabel="Your handwriting"
                    />
                  </View>
                ) : b.kind === 'photoPair' ? (
                  <View style={styles.pair}>
                    <Image source={{ uri: b.left.uri }} style={styles.thumb} contentFit="cover" />
                    <Image source={{ uri: b.right.uri }} style={styles.thumb} contentFit="cover" />
                  </View>
                ) : (
                  <Image source={{ uri: b.image.uri }} style={styles.wide} contentFit="cover" />
                )}
                <Pressable onPress={() => remove(i)} style={styles.remove} accessibilityRole="button" accessibilityLabel="Remove">
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              </View>
            ))}
            <View style={styles.addRow}>
              <Button label="Words" tone="ghost" style={styles.add} onPress={addWords} accessibilityLabel="Add words" />
              <Button label="Photos" tone="ghost" style={styles.add} onPress={addPhotos} accessibilityLabel="Add photos" />
            </View>
            <Button label="Handwriting" tone="ghost" onPress={() => router.push('/handwriting')} accessibilityLabel="Add handwriting from paper" />
            <Text style={styles.note}>Write on real paper and photograph it. Your writing goes on the card.</Text>
          </Section>

          <Section title="Make it yours">
            <Swatches
              label="Envelope"
              value={draft.look.envelope}
              onChange={(v) => setLook('envelope', v)}
              options={Object.entries(envelopes).map(([k, e]) => ({ key: k as LetterLook['envelope'], label: e.label, color: e.base, textColor: e.onColor }))}
            />
            <Swatches
              label="Seal"
              value={draft.look.seal}
              onChange={(v) => setLook('seal', v)}
              options={Object.entries(seals).map(([k, e]) => ({ key: k as LetterLook['seal'], label: e.label, color: e.wax, textColor: e.mark }))}
            />
            <Swatches
              label="Seal mark"
              value={draft.look.sealMark}
              onChange={(v) => setLook('sealMark', v)}
              options={Object.entries(sealMarks).map(([k, label]) => ({ key: k as LetterLook['sealMark'], label }))}
            />
            <Swatches
              label="Paper"
              value={draft.look.paper}
              onChange={(v) => setLook('paper', v)}
              options={Object.entries(papers).map(([k, p]) => ({ key: k as LetterLook['paper'], label: p.label, color: p.color, textColor: p.dark ? colors.bg : colors.ink }))}
            />
            <Swatches
              label="Words"
              value={draft.look.storyType}
              onChange={(v) => setLook('storyType', v)}
              options={[
                { key: 'serif', label: 'Serif' },
                { key: 'clean', label: 'Clean' },
              ]}
            />
            <Swatches
              label="Ink"
              value={draft.look.ink}
              onChange={(v) => setLook('ink', v)}
              options={Object.entries(inks).map(([k, i]) => ({ key: k as LetterLook['ink'], label: i.label, color: i.color, textColor: colors.bg }))}
            />
          </Section>

          <Section title="When does it land?">
            <Swatches
              label={`Lands ${landsAt}`}
              value={arrivalKey}
              onChange={setArrivalKey}
              options={arrivalOptions.map((o) => ({ key: o.key, label: o.label }))}
            />
          </Section>

          <Button label="Seal it" tone="rust" onPress={seal} disabled={!ready} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.h2} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 28, paddingBottom: 60 },
  section: { gap: 12 },
  h2: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: fonts.ui,
    fontSize: 18,
    color: colors.ink,
  },
  words: { minHeight: 96, textAlignVertical: 'top', fontFamily: fonts.serif, fontSize: 20 },
  front: {
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    backgroundColor: colors.bg2,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  frontHint: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.mute },
  block: { gap: 6 },
  pair: { flexDirection: 'row', gap: 8 },
  thumb: { flex: 1, aspectRatio: 1, borderRadius: radius.sm },
  wide: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm },
  remove: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', paddingHorizontal: 8 },
  removeText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.rust },
  addRow: { flexDirection: 'row', gap: 10 },
  add: { flex: 1, paddingHorizontal: 12 },
  inkBox: { borderRadius: radius.sm, padding: 12, borderWidth: 1, borderColor: colors.line },
  note: { fontFamily: fonts.ui, fontSize: 15, color: colors.mute },
});
