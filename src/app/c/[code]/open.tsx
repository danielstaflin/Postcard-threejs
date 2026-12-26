import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TopBar } from '@/components/TopBar';
import { service } from '@/data';
import { sceneImages } from '@/lib/photos';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneCard, type SceneEvent } from '@/scene/protocol';
import { colors } from '@/theme/tokens';

/** The dove brings it in; you break the seal and turn the card over. */
export default function OpenCardScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [card, setCard] = useState<SceneCard | null>(null);
  const done = useRef(false);

  useEffect(() => {
    service.open(code).then(async (c) => {
      if (!c) return router.replace({ pathname: '/c/[code]', params: { code } });
      setCard(toSceneCard(c, await sceneImages(c.front, c.story)));
    });
  }, [code]);

  const onEvent = async (e: SceneEvent) => {
    if (e.ev !== 'story' || done.current) return;
    done.current = true;
    await service.markOpened(code);
    router.replace({ pathname: '/c/[code]/read', params: { code } });
  };

  return (
    <View style={styles.fill}>
      {/* The scene starts loading at once; the card follows when it's fetched. */}
      <DoveScene mode="open" card={card} onEvent={onEvent} />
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
