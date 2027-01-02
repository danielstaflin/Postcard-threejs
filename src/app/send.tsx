import { ConvexError } from 'convex/values';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { resolveArrival, service, type Hand } from '@/data';
import type { Line } from '@/hand/model';
import { sceneImages } from '@/lib/photos';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneCard, type SceneEvent } from '@/scene/protocol';
import { arrivalOf, topOf, useDraft, type Draft } from '@/state/draft';
import { colors, fonts, radius } from '@/theme/tokens';

/** A card without a line of pen or a signature gets the sender's name in the corner. */
function finished({ hand, senderName, look }: Draft): Hand {
  const name = senderName.trim();
  if (hand.ink.length || hand.items.some((i) => i.kind === 'sign' && !i.by && !i.lock) || !name) return hand;
  return { ...hand, items: [...hand.items, { kind: 'words', text: name, size: 6.4, type: look.storyType, crossed: [], x: 62, y: hand.h - 14, w: 32, w0: 32, r: -2, z: topOf(hand) + 1 }] };
}

/** Seal it and hand it to the dove. When the dove lifts off, the card is sent. */
export default function Send() {
  const { draft, reset } = useDraft();
  const [card, setCard] = useState<SceneCard | null>(null);
  const sending = useRef(false);
  // What's scribbled on the envelope once it's sealed.
  const ps = useRef<Line[] | null>(null);
  const [hand] = useState(() => finished(draft));
  const [arrival] = useState(() => arrivalOf(draft.when));
  // How much of the videos is up, once they're on their way.
  const [videoUp, setVideoUp] = useState<number | null>(null);

  useEffect(() => {
    if (!draft.front) {
      router.replace('/write');
      return;
    }
    const arrivesAt = resolveArrival(arrival);
    sceneImages({ front: draft.front, hand }).then((imgs) =>
      setCard(
        toSceneCard(
          {
            code: '',
            senderName: draft.senderName,
            mine: true,
            linkShared: false,
            claimed: false,
            recipientLabel: draft.recipientLabel,
            look: draft.look,
            sentAt: new Date().toISOString(),
            arrivesAt,
            front: draft.front!,
            hand,
          },
          imgs,
        ),
      ),
    );
    // Only once: the scene plays the draft as it was when sealing began.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onEvent = async (e: SceneEvent) => {
    if (e.ev === 'ps') ps.current = e.lines;
    if (e.ev !== 'sent' || sending.current || !draft.front) return;
    sending.current = true;
    AccessibilityInfo.announceForAccessibility('The dove has your letter. Sending it now.');
    try {
      const sent = await service.send(
        {
          senderName: draft.senderName,
          recipientLabel: draft.recipientLabel,
          look: draft.look,
          front: draft.front,
          hand: ps.current ? { ...hand, ps: ps.current } : hand,
          arrival,
        },
        setVideoUp,
      );
      reset();
      // The card is gone, so the steps that made it are too: from here, back leads home.
      router.dismissTo('/');
      router.push({ pathname: '/sent/[code]', params: { code: sent.code } });
    } catch (e) {
      sending.current = false;
      setVideoUp(null);
      // A refusal from Postling itself (words it doesn't allow, a stopped sender) says why.
      const why = e instanceof ConvexError && typeof e.data === 'string' ? e.data : 'Check your connection and try again.';
      Alert.alert('It didn’t send', `${why} Your card is still here.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    }
  };

  return (
    <View style={styles.fill}>
      {card && <DoveScene mode="send" card={card} onEvent={onEvent} />}
      <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
        <TopBar close />
      </SafeAreaView>
      {videoUp !== null && (
        <SafeAreaView style={styles.bottom} edges={['bottom']} pointerEvents="none">
          <Text style={styles.sending} accessibilityLiveRegion="polite">
            {videoUp < 1 ? `Sending your video… ${Math.floor(videoUp * 100)}%` : 'Almost there…'}
          </Text>
        </SafeAreaView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg2 },
  top: { position: 'absolute', left: 0, top: 0 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 24, alignItems: 'center' },
  sending: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    color: colors.bg,
    fontFamily: fonts.uiSemiBold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
});
