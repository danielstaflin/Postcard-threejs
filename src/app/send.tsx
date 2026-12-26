import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { resolveArrival, service } from '@/data';
import { sceneImages } from '@/lib/photos';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneCard, type SceneEvent } from '@/scene/protocol';
import { useDraft } from '@/state/draft';
import { colors } from '@/theme/tokens';

/** Seal it and hand it to the dove. When the dove lifts off, the card is sent. */
export default function Send() {
  const { draft, reset } = useDraft();
  const [card, setCard] = useState<SceneCard | null>(null);
  const sending = useRef(false);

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

  const onEvent = async (e: SceneEvent) => {
    if (e.ev !== 'sent' || sending.current || !draft.front) return;
    sending.current = true;
    try {
      const sent = await service.send({
        senderName: draft.senderName,
        recipientLabel: draft.recipientLabel,
        look: draft.look,
        front: draft.front,
        story: draft.story,
        arrival: draft.arrival,
      });
      reset();
      router.replace({ pathname: '/sent/[code]', params: { code: sent.code } });
    } catch {
      sending.current = false;
      Alert.alert('It didn’t send', 'Check your connection and try again. Your card is still here.', [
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
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg2 },
  top: { position: 'absolute', left: 0, top: 0 },
});
