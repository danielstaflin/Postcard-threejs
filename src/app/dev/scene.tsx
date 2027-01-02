import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { PhotoViewer } from '@/components/PhotoViewer';
import { StoryScroll } from '@/components/StoryScroll';
import { TopBar } from '@/components/TopBar';
import { nextMorning, type ImageRef } from '@/data';
import { sampleLetter } from '@/data/mock';
import { sceneImages } from '@/lib/photos';
import { DoveScene } from '@/scene/DoveScene';
import { toSceneCard, type SceneCue, type SceneEvent, type SceneMode } from '@/scene/protocol';
import { colors, fonts } from '@/theme/tokens';

/**
 * Week 1 gate: run the seal/send and open moments on a real phone (a cheap
 * Android one above all) and read the frame rate. Target: about 60 fps
 * with no frame worse than ~50 ms during the seal press and the flight.
 * Opening goes on to the story on the back, as it does with a real letter.
 */
export default function SceneCheck() {
  const [mode, setMode] = useState<SceneMode | 'story' | null>(null);
  const [cue, setCue] = useState<SceneCue | null>(null);
  const [fps, setFps] = useState<{ fps: number; worst: number; low: number } | null>(null);
  const [viewing, setViewing] = useState<ImageRef | null>(null);
  const [letter] = useState(sampleLetter);
  const [imgs, setImgs] = useState<{ frontSrc: string; backSrc: string } | undefined>();

  useEffect(() => {
    sceneImages(letter.front, letter.story).then(setImgs);
  }, [letter]);

  const card = useMemo(
    () =>
      toSceneCard(
        mode === 'open' ? letter : { ...letter, mine: true, senderName: 'Daniel', recipientLabel: 'Grandma', arrivesAt: nextMorning().toISOString() },
        imgs,
      ),
    [mode, letter, imgs],
  );

  const onEvent = (e: SceneEvent) => {
    if (e.ev === 'fps') setFps((f) => ({ fps: e.fps, worst: e.worst, low: Math.min(f?.low ?? 999, e.fps) }));
    // Nobody to pick here, so the dove goes straight away.
    if (e.ev === 'sealed') setCue('fly');
    if (e.ev === 'sent') {
      setCue(null);
      setMode(null);
    }
    if (e.ev === 'story') setMode('story');
  };

  if (mode === 'story') {
    return (
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <TopBar title={`From ${letter.senderName}`} onBack={() => setMode(null)} />
        <ScrollView contentContainerStyle={styles.story}>
          <StoryScroll front={letter.front} story={letter.story} look={letter.look} from={letter.senderName} to={letter.recipientLabel} onPhoto={setViewing} />
          <Button label="Back to the scene check" tone="ghost" onPress={() => setMode(null)} />
        </ScrollView>
        <PhotoViewer image={viewing} onClose={() => setViewing(null)} />
      </SafeAreaView>
    );
  }

  if (mode) {
    return (
      <View style={styles.fill}>
        <DoveScene key={mode} mode={mode} card={card} cue={cue} showFps onEvent={onEvent} />
        <SafeAreaView style={styles.top} edges={['top']} pointerEvents="box-none">
          <TopBar
            close
            onBack={() => {
              setCue(null);
              setMode(null);
            }}
          />
        </SafeAreaView>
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
  story: { padding: 20, gap: 20, paddingBottom: 60 },
  top: { position: 'absolute', left: 0, top: 0 },
  h1: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.ink },
});
