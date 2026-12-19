import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { nextMorning } from '@/data';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneEvent, type SceneMode } from '@/scene/protocol';
import { defaultLook } from '@/theme/letterLook';
import { colors, fonts } from '@/theme/tokens';

/**
 * Week 1 gate: run the seal/send and open moments on a real phone (a cheap
 * Android one above all) and read the frame rate. Target: about 60 fps
 * with no frame worse than ~50 ms during the seal press and the flight.
 */
export default function SceneCheck() {
  const [mode, setMode] = useState<SceneMode | null>(null);
  const [fps, setFps] = useState<{ fps: number; worst: number; low: number } | null>(null);

  const card = useMemo(
    () =>
      toSceneCard({
        code: 'test',
        senderName: 'Daniel',
        mine: true,
        recipientLabel: 'Grandma',
        look: defaultLook,
        sentAt: new Date().toISOString(),
        arrivesAt: (mode === 'open' ? new Date() : nextMorning()).toISOString(),
      }),
    [mode],
  );

  const onEvent = (e: SceneEvent) => {
    if (e.ev === 'fps') setFps((f) => ({ fps: e.fps, worst: e.worst, low: Math.min(f?.low ?? 999, e.fps) }));
    if (e.ev === 'sent' || e.ev === 'story') setMode(null);
  };

  if (mode) {
    return (
      <View style={styles.fill}>
        <DoveScene key={mode} mode={mode} card={card} showFps onEvent={onEvent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.fill, styles.page]}>
      <Text style={styles.h1}>Dove scene check</Text>
      <Text style={styles.body}>
        Play both moments on this phone. The meter in the corner shows frames per second and the slowest frame.
      </Text>
      {fps && (
        <Text style={styles.body} accessibilityLiveRegion="polite">
          Last run: {fps.fps} fps now, lowest {fps.low} fps, slowest frame {fps.worst} ms.
        </Text>
      )}
      <Button label="Seal and send" tone="rust" onPress={() => setMode('send')} />
      <Button label="Receive and open" onPress={() => setMode('open')} />
      <Button label="Close" tone="ghost" onPress={() => router.back()} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16 },
  h1: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.ink },
});
