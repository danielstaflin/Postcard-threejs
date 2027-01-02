import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Button } from '@/components/Button';
import { WaxSeal } from '@/components/hand/WaxSeal';
import { Sheet, useProblem } from '@/components/Sheet';
import { waveBars } from '@/hand/layout';
import { LIMITS } from '@/hand/model';
import { waxOf } from '@/hand/wax';
import type { LetterLook } from '@/theme/letterLook';
import { colors, fonts } from '@/theme/tokens';

/** A voice needs one channel, and half the size of music is plenty. */
const options: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };
const EVERY = 80;
/** From a loudness in decibels to the height of a bar: a quiet room is flat, a clear voice is full. */
const loud = (db: number) => Math.max(0, Math.min(1, (db + 48) / 40));

export type Voice = { uri: string; seconds: number; wave: number[] };

/** Hold the wax and talk; let go and it's kept. Double-tap with VoiceOver starts and stops it. */
export function VoiceSheet({ look, from, onClose, onDone }: { look: LetterLook; from: string; onClose: () => void; onDone: (v: Voice) => void }) {
  const recorder = useAudioRecorder(options);
  const held = useRef(false);
  const levels = useRef<number[]>([]);
  const clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  /** The take that's running: how long, and how loud so far. */
  const [taking, setTaking] = useState<{ seconds: number; levels: number[] } | null>(null);
  const [voice, setVoice] = useState<Voice | null>(null);
  const player = useAudioPlayer(voice?.uri ?? null);
  const [note, say] = useProblem();
  const on = !!taking;
  const seconds = taking?.seconds ?? voice?.seconds ?? 0;

  // Leaving with the seal still down: give the microphone back.
  useEffect(
    () => () => {
      clearInterval(clock.current);
      setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    },
    [],
  );

  const stop = async () => {
    held.current = false;
    clearInterval(clock.current);
    if (!recorder.isRecording) return;
    const length = recorder.getStatus().durationMillis / 1000;
    await recorder.stop().catch(() => {});
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    const uri = recorder.uri;
    const wave = barsOf(levels.current);
    setTaking(null);
    if (length < 0.6 || !uri) return say('Hold the seal and say something first.');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setVoice({ uri, seconds: +Math.min(LIMITS.voiceSeconds, length).toFixed(1), wave });
  };

  const start = async () => {
    if (held.current) return;
    held.current = true;
    say('');
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        held.current = false;
        return say('Postling needs the microphone for that. You can allow it in Settings.');
      }
      player.pause();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      // The first time, the question about the microphone takes the finger off the seal.
      if (!held.current) return;
      recorder.record();
      levels.current = [];
      setVoice(null);
      setTaking({ seconds: 0, levels: [] });
      clock.current = setInterval(() => {
        const s = recorder.getStatus();
        if (s.metering !== undefined) levels.current.push(loud(s.metering));
        setTaking({ seconds: s.durationMillis / 1000, levels: [...levels.current] });
        if (s.durationMillis >= LIMITS.voiceSeconds * 1000) stop();
      }, EVERY);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {
      held.current = false;
      say('The microphone didn’t start. Please try again.');
    }
  };

  const bars = waveBars(voice?.wave ?? barsOf(taking?.levels ?? []));
  return (
    <Sheet
      still
      title="Hold the wax and talk"
      text={`Up to ${LIMITS.voiceSeconds} seconds. They hear you only while they hold the seal.`}
      onClose={onClose}
      footer={
        <>
          <Button label="Put it on the card" tone="rust" disabled={!voice || on} onPress={() => voice && onDone(voice)} />
          <Button
            label="Listen to it"
            tone="ghost"
            disabled={!voice || on}
            onPress={() => {
              player.seekTo(0).catch(() => {});
              player.play();
            }}
          />
        </>
      }>
      <View style={styles.rec}>
        <Pressable
          onPressIn={start}
          onPressOut={stop}
          // Holding and wandering off a little is still holding.
          pressRetentionOffset={120}
          accessibilityRole="button"
          accessibilityLabel={on ? 'Recording. Double-tap to stop' : 'Record your voice'}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => (on ? stop() : start())}
          style={[styles.seal, on && styles.down]}>
          <WaxSeal wax={waxOf({}, look, from)} size={132} />
        </Pressable>
        <Text style={styles.time}>{`0:${String(Math.floor(seconds)).padStart(2, '0')}`}</Text>
        <Svg width={252} height={48}>
          {bars.map((b, n) => (
            <Rect key={n} x={n * 9} y={24 - b * 22} width={4.5} height={b * 44} rx={2.25} fill={colors.ink} opacity={on ? (n / bars.length < seconds / LIMITS.voiceSeconds ? 1 : 0.25) : voice ? 1 : 0.25} />
          ))}
        </Svg>
      </View>
      {note}
    </Sheet>
  );
}

/** The loudness of the whole take in as many bars as a card shows. */
function barsOf(levels: number[]): number[] {
  if (!levels.length) return [];
  const top = Math.max(0.2, ...levels);
  return Array.from({ length: LIMITS.wave }, (_, i) => {
    const part = levels.slice(Math.floor((i * levels.length) / LIMITS.wave), Math.max(Math.floor((i * levels.length) / LIMITS.wave) + 1, Math.floor(((i + 1) * levels.length) / LIMITS.wave)));
    return +(part.reduce((a, b) => a + b, 0) / part.length / top).toFixed(2);
  });
}

const styles = StyleSheet.create({
  rec: { alignItems: 'center', gap: 14, paddingVertical: 12 },
  seal: { borderRadius: 70, userSelect: 'none', touchAction: 'none' } as object,
  down: { transform: [{ scale: 0.94 }] },
  time: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink, fontVariant: ['tabular-nums'] },
});
