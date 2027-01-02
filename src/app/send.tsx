import { ConvexError } from 'convex/values';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { resolveArrival, service, type SealedCard } from '@/data';
import { sceneImages } from '@/lib/photos';
import { shareCardLink } from '@/lib/shareLink';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneCard, type SceneCue, type SceneEvent } from '@/scene/protocol';
import { useDraft } from '@/state/draft';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Seal it, pick who gets it, and only then does the dove take off. Its link
 * exists once the card is up, so the card goes up before the share sheet opens.
 */
export default function Send() {
  const { draft, reset } = useDraft();
  const [card, setCard] = useState<SceneCard | null>(null);
  const [cue, setCue] = useState<SceneCue | null>(null);
  const busy = useRef(false);
  const left = useRef(false);
  // The card once it's up. From then on it lives at home, whatever happens here.
  const sent = useRef<SealedCard | null>(null);
  const shared = useRef(false);
  const [preparing, setPreparing] = useState(false);
  // How much of the videos is up, once they're on their way.
  const [videoUp, setVideoUp] = useState<number | null>(null);

  useEffect(() => {
    if (!draft.front) {
      router.replace('/write');
      return;
    }
    const arrivesAt = resolveArrival(draft.arrival);
    sceneImages(draft.front, draft.story).then((imgs) =>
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
            story: draft.story,
          },
          imgs,
        ),
      ),
    );
    // Only once: the scene plays the draft as it was when sealing began.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The writing steps are done with: from the dove's page, back leads home. */
  const followDove = (code: string) => {
    router.dismissTo('/');
    router.push({ pathname: '/c/[code]', params: { code } });
  };

  const upload = async (): Promise<SealedCard | null> => {
    if (!draft.front) return null;
    setPreparing(true);
    AccessibilityInfo.announceForAccessibility('Getting your letter ready.');
    try {
      const { code, arrivesAt } = await service.send(
        {
          senderName: draft.senderName,
          recipientLabel: draft.recipientLabel,
          look: draft.look,
          front: draft.front,
          story: draft.story,
          arrival: draft.arrival,
        },
        setVideoUp,
      );
      reset();
      return {
        code,
        senderName: draft.senderName,
        recipientLabel: draft.recipientLabel,
        look: draft.look,
        sentAt: new Date().toISOString(),
        arrivesAt,
        mine: true,
        linkShared: false,
        claimed: false,
      };
    } catch (e) {
      if (left.current) return null;
      // A refusal from Postling itself (words it doesn't allow, a stopped sender) says why, and needs the card changed.
      const why = e instanceof ConvexError && typeof e.data === 'string' ? e.data : null;
      Alert.alert('It didn’t send', `${why ?? 'Check your connection and try again.'} Your card is still here.`, [
        { text: 'OK', onPress: () => (why ? router.back() : setCue('ask')) },
      ]);
      return null;
    } finally {
      setPreparing(false);
      setVideoUp(null);
    }
  };

  /** The share sheet, where they pick who gets it. The dove flies once they have. */
  const pick = async () => {
    if (busy.current || shared.current) return;
    busy.current = true;
    setCue(null);
    try {
      sent.current ??= await upload();
      const c = sent.current;
      if (!c) return;
      // Closed while it was going up: it's sent all the same, so show where it is.
      if (left.current) return followDove(c.code);
      shared.current = await shareCardLink(c).catch(() => false);
      if (shared.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // Android says nothing about when its share sheet closes, so there they let the dove go themselves.
      setCue(!shared.current ? 'ask' : Platform.OS === 'android' ? 'ready' : 'fly');
    } finally {
      busy.current = false;
    }
  };

  const onEvent = (e: SceneEvent) => {
    if (e.ev === 'sealed') pick();
    if (e.ev === 'sent' && sent.current) followDove(sent.current.code);
  };

  const close = useCallback(() => {
    const c = sent.current;
    if (!c) {
      left.current = true;
      return router.canGoBack() ? router.back() : router.replace('/');
    }
    if (shared.current) return router.dismissTo('/');
    Alert.alert(`${c.recipientLabel} doesn’t know yet`, 'The dove only leaves once you send them the link. Your letter waits on the home page.', [
      { text: 'Stay here', style: 'cancel' },
      { text: 'Send it later', onPress: () => router.dismissTo('/') },
    ]);
  }, []);

  // Android's own back button does the same as the cross.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  return (
    <View style={styles.fill}>
      {card && <DoveScene mode="send" card={card} cue={cue} onEvent={onEvent} />}
      <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
        <TopBar close onBack={close} />
      </SafeAreaView>
      {preparing && (
        <SafeAreaView style={styles.bottom} edges={['bottom']} pointerEvents="none">
          <Text style={styles.sending} accessibilityLiveRegion="polite">
            {videoUp === null ? 'Getting your letter ready…' : videoUp < 1 ? `Sending your video… ${Math.floor(videoUp * 100)}%` : 'Almost there…'}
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
