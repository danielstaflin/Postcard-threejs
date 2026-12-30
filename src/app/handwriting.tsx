import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { InkLifter } from '@/components/InkLifter';
import { TopBar } from '@/components/TopBar';
import type { ImageRef } from '@/data';
import { pickPaperPhoto } from '@/lib/photos';
import { useDraft } from '@/state/draft';
import { inks, papers } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

type Step = { kind: 'start' } | { kind: 'lifting'; src: string } | { kind: 'done'; ink: ImageRef } | { kind: 'failed'; why: string };

/**
 * Handwriting: write on real paper, photograph it, and the ink is lifted off
 * the paper and laid on the card in the chosen ink colour.
 */
export default function Handwriting() {
  const { draft, update } = useDraft();
  // Where on the back it goes; the end if not given.
  const { at } = useLocalSearchParams<{ at?: string }>();
  const [step, setStep] = useState<Step>({ kind: 'start' });
  const paper = papers[draft.look.paper];
  const ink = paper.dark ? inks[draft.look.ink].onNight : inks[draft.look.ink].color;

  // The screen changes by itself while the ink is lifted, so say so.
  useEffect(() => {
    if (step.kind === 'lifting') AccessibilityInfo.announceForAccessibility('Lifting the ink off the paper');
    if (step.kind === 'done') AccessibilityInfo.announceForAccessibility('Your handwriting is ready to add');
    if (step.kind === 'failed') AccessibilityInfo.announceForAccessibility(step.why);
  }, [step]);

  const take = async (from: 'camera' | 'library') => {
    try {
      const src = await pickPaperPhoto(from);
      if (src) setStep({ kind: 'lifting', src });
    } catch (e) {
      Alert.alert('Couldn’t open the camera', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const onDone = useCallback((r: ImageRef) => setStep({ kind: 'done', ink: r }), []);
  const onError = useCallback(
    (why: string) =>
      setStep({
        kind: 'failed',
        why: /no writing/i.test(why)
          ? 'We couldn’t find any writing. Try a darker pen, and fill the photo with the paper.'
          : 'Something went wrong reading the photo. Please try again.',
      }),
    [],
  );

  const add = (image: ImageRef) => {
    update((d) => {
      const i = at === undefined ? d.story.length : Math.max(0, Math.min(d.story.length, Number(at) || 0));
      return { story: [...d.story.slice(0, i), { kind: 'handwriting', image }, ...d.story.slice(i)] };
    });
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <TopBar title="Handwriting" />
      <ScrollView contentContainerStyle={styles.page}>
        {step.kind === 'done' ? (
          <>
            <View style={[styles.paper, { backgroundColor: paper.color }]}>
              <Image
                source={{ uri: step.ink.uri }}
                tintColor={ink}
                style={{ width: '100%', aspectRatio: step.ink.width / step.ink.height }}
                contentFit="contain"
                accessible
                accessibilityRole="image"
                accessibilityLabel="Your handwriting on the card"
              />
            </View>
            <Text style={styles.body}>This is how it sits on the card, in your ink colour.</Text>
            <Button label="Add to the story" tone="rust" onPress={() => add(step.ink)} />
            <Button label="Try another photo" tone="ghost" onPress={() => setStep({ kind: 'start' })} />
          </>
        ) : step.kind === 'lifting' ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.rust} size="large" />
            <Text style={styles.body}>Lifting the ink off the paper…</Text>
            <InkLifter src={step.src} onDone={onDone} onError={onError} />
          </View>
        ) : (
          <>
            <Text style={styles.h1} accessibilityRole="header">Write it on paper</Text>
            {step.kind === 'failed' ? <Text style={[styles.body, styles.warn]}>{step.why}</Text> : null}
            <View style={styles.tips}>
              <Tip n="1" text="Write with a dark pen on plain, light paper." />
              <Tip n="2" text="Lay it flat in good light, without your shadow on it." />
              <Tip n="3" text="Take the photo from straight above, close enough that the paper fills it." />
            </View>
            <Button label="Take a photo" tone="rust" onPress={() => take('camera')} />
            <Button label="Choose a photo" tone="ghost" onPress={() => take('library')} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Tip({ n, text }: { n: string; text: string }) {
  return (
    <View style={styles.tip}>
      <Text maxFontSizeMultiplier={1} style={styles.tipN} maxFontSizeMultiplier={1.2}>{n}</Text>
      <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16, paddingBottom: 40 },
  h1: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.ink },
  warn: { color: colors.rustText },
  tips: { gap: 12, marginVertical: 8 },
  tip: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tipN: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.ochre,
    color: colors.ink,
    textAlign: 'center',
    lineHeight: 28,
    fontFamily: fonts.uiSemiBold,
    fontSize: 15,
    overflow: 'hidden',
  },
  paper: { borderRadius: radius.lg, padding: 20, borderWidth: 1, borderColor: colors.line },
  busy: { alignItems: 'center', gap: 16, paddingVertical: 80 },
});
