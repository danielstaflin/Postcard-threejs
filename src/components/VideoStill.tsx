import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { VideoRef } from '@/data/types';
import { videoLength } from '@/lib/videoLength';
import { colors, fonts, radius } from '@/theme/tokens';

/** A video lying on the card: its still, a play mark and how long it is. */
export function VideoStill({ video }: { video: VideoRef }) {
  return (
    <View style={styles.wrap}>
      <Image
        source={{ uri: video.poster.uri }}
        style={{ width: '100%', aspectRatio: video.poster.width / video.poster.height || 4 / 3 }}
        contentFit="cover"
      />
      <View style={styles.center}>
        <View style={styles.play}>
          <Svg width={30} height={30} viewBox="0 0 24 24" fill={colors.bg}>
            <Path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z" />
          </Svg>
        </View>
      </View>
      <Text style={styles.length} maxFontSizeMultiplier={2}>{videoLength(video.seconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.bg2 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(42,38,35,.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  length: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(42,38,35,.72)',
    fontFamily: fonts.uiSemiBold,
    fontSize: 14,
    color: colors.bg,
  },
});
