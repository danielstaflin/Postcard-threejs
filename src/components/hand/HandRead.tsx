import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { FrontCaption } from '@/components/FrontCaption';
import { HandCard } from '@/components/hand/HandCard';
import type { CardItem, Hand, ImageRef, OpenCard, VideoRef } from '@/data/types';
import { heightOf, VOICE } from '@/hand/layout';
import { CARD_H } from '@/hand/model';

type Props = {
  card: OpenCard & { hand: Hand };
  width: number;
  /** How often it has been taken off the shelf: a card that's read a lot gets folds in it. */
  reads: number;
  turned: boolean;
  onTurn: () => void;
  onPhoto: (image: ImageRef, label: string) => void;
  onVideo: (video: VideoRef) => void;
};

/** A card in your hands: tap it to turn it over, a photo to see it large, and hold a seal to hear who's under it. */
export function HandRead({ card, width, reads, turned, onTurn, onPhoto, onVideo }: Props) {
  const { hand } = card;
  const u = width / 100;
  const turn = useSharedValue(turned ? 1 : 0);
  const [playing, setPlaying] = useState<{ item: CardItem; at: number } | null>(null);
  useEffect(() => {
    turn.set(withTiming(turned ? 1 : 0, { duration: 420, easing: Easing.inOut(Easing.cubic) }));
  }, [turned, turn]);
  const front = useAnimatedStyle(() => ({ opacity: turn.get() < 0.5 ? 1 : 0, transform: [{ perspective: 1400 }, { rotateY: `${interpolate(turn.get(), [0, 1], [0, 180])}deg` }] }));
  const back = useAnimatedStyle(() => ({ opacity: turn.get() < 0.5 ? 0 : 1, transform: [{ perspective: 1400 }, { rotateY: `${interpolate(turn.get(), [0, 1], [-180, 0])}deg` }] }));

  return (
    <View style={{ width, height: hand.h * u }}>
      <Animated.View style={[styles.side, styles.middle, front]} pointerEvents={turned ? 'none' : 'auto'} aria-hidden={turned} accessibilityElementsHidden={turned} importantForAccessibility={turned ? 'no-hide-descendants' : 'auto'}>
        <Pressable onPress={onTurn} style={[styles.front, { width, height: CARD_H * u }]} accessibilityRole="button" accessibilityLabel="The front of the card. Turn it over">
          <Image source={{ uri: card.front.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          <FrontCaption from={card.senderName} to={card.recipientLabel} />
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.side, back]} pointerEvents={turned ? 'auto' : 'none'} aria-hidden={!turned} accessibilityElementsHidden={!turned} importantForAccessibility={turned ? 'auto' : 'no-hide-descendants'}>
        <Pressable onPress={onTurn} accessible={false}>
          <HandCard hand={hand} look={card.look} from={card.senderName} width={width} playing={playing}>
            {[...hand.items].sort((a, b) => a.z - b.z).map((i, n) =>
              i.kind === 'photo' || i.kind === 'drawing' ? (
                <Spot key={n} item={i} u={u} label={`${i.kind === 'photo' ? 'Photo' : 'Drawing'}. See it large`} onPress={() => onPhoto(i.image, i.kind === 'photo' ? 'Photo' : 'Drawing')} />
              ) : i.kind === 'video' ? (
                <Spot key={n} item={i} u={u} label="Play the video" onPress={() => onVideo(i.video)} />
              ) : i.kind === 'voice' ? (
                <Listen key={n} item={i} u={u} onAt={(at) => setPlaying(at === null ? null : { item: i, at })} />
              ) : null,
            )}
            <Wear reads={reads} />
          </HandCard>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function Wear({ reads }: { reads: number }) {
  if (reads < 5) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 4 }]} pointerEvents="none">
      <View style={[styles.crease, { left: 0, right: 0, top: '50%', height: 2, borderBottomWidth: 1 }]} />
      <View style={[styles.crease, { top: 0, bottom: 0, left: '50%', width: 2, borderRightWidth: 1 }]} />
      {reads >= 12 && (
        <View style={styles.ear}>
          <Svg width="100%" height="100%" viewBox="0 0 10 10">
            <Path d="M10 0V10H0Z" fill="#EFE5D2" />
            <Path d="M10 0L0 10L1.5 1.5Z" fill="#D9CBB0" />
          </Svg>
        </View>
      )}
    </View>
  );
}

const place = (i: CardItem, u: number) => ({ left: i.x * u, top: i.y * u, width: i.w * u, height: heightOf(i) * u, transform: [{ rotate: `${i.r}deg` }] });

function Spot({ item, u, label, onPress }: { item: CardItem; u: number; label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.spot, place(item, u)]} accessibilityRole="button" accessibilityLabel={label} />;
}

/** The seal over a voice: it plays while it's held. With VoiceOver a double-tap plays it through. */
function Listen({ item, u, onAt }: { item: Extract<CardItem, { kind: 'voice' }>; u: number; onAt: (at: number | null) => void }) {
  const player = useAudioPlayer(item.audio || null, { updateInterval: 60 });
  const status = useAudioPlayerStatus(player);
  const [held, setHeld] = useState(false);
  const at = held ? status.currentTime / (item.seconds || 1) : null;
  useEffect(() => onAt(at), [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => {
    setHeld(true);
    player.seekTo(0).catch(() => {});
    player.play();
  };
  const stop = () => {
    setHeld(false);
    player.pause();
  };
  return (
    <View style={[styles.spot, place(item, u)]} pointerEvents="box-none">
      <Pressable
        onPressIn={start}
        onPressOut={stop}
        pressRetentionOffset={120}
        style={[{ width: (item.w / VOICE.w) * VOICE.seal * u, height: '100%' }, styles.hold]}
        accessibilityRole="button"
        accessibilityLabel={`A voice, ${Math.round(item.seconds)} seconds. Hold to listen`}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => (held ? stop() : start())}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  side: { ...StyleSheet.absoluteFill, backfaceVisibility: 'hidden' },
  middle: { justifyContent: 'center' },
  front: { borderRadius: 4, overflow: 'hidden', backgroundColor: '#fff' },
  // Above the things on the card, which lift themselves on Android.
  spot: { position: 'absolute', zIndex: 5, elevation: 8 },
  crease: { position: 'absolute', backgroundColor: 'rgba(107,74,46,.16)', borderColor: 'rgba(255,255,255,.55)' },
  ear: { position: 'absolute', right: 0, bottom: 0, width: '7%', aspectRatio: 1 },
  hold: { userSelect: 'none', touchAction: 'none' } as object,
});
