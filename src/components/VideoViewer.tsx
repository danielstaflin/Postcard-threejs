import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { VideoRef } from '@/data/types';
import { saveToPhotos } from '@/lib/saveToPhotos';
import { colors, fonts, minTap, radius } from '@/theme/tokens';

type Props = {
  video: VideoRef | null;
  onClose: () => void;
  /** Off while writing the card: the video came from their own photos. */
  canSave?: boolean;
};

/** A video on the whole screen, playing with sound, with Save to keep it on the phone. */
export function VideoViewer({ video, onClose, canSave = true }: Props) {
  return (
    <Modal visible={!!video} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaProvider>{video && <Playing video={video} onClose={onClose} canSave={canSave} />}</SafeAreaProvider>
    </Modal>
  );
}

function Playing({ video, onClose, canSave }: { video: VideoRef; onClose: () => void; canSave: boolean }) {
  const [saving, setSaving] = useState(false);
  const remote = /^https?:/.test(video.uri);
  const player = useVideoPlayer({ uri: video.uri, useCaching: remote }, (p) => p.play());
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  const save = async () => {
    setSaving(true);
    try {
      await saveToPhotos(video.uri, 'mp4');
      Alert.alert('Saved', 'The video is in your photos.');
    } catch (e) {
      Alert.alert('Couldn’t save the video', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.back} edges={['top', 'bottom']}>
      {/* Above the video, so the player's own controls stay clear. */}
      <View style={styles.bar}>
        <Pressable onPress={onClose} style={styles.btn} accessibilityRole="button" accessibilityLabel="Close">
          <Text style={styles.btnText}>Close</Text>
        </Pressable>
        {canSave && (
          <Pressable onPress={save} disabled={saving} style={styles.btn} accessibilityRole="button">
            <Text style={styles.btnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </Pressable>
        )}
      </View>
      {status === 'error' ? (
        <View style={styles.failed}>
          <Text style={styles.failedText}>
            The video won’t play right now. Check your connection, then close it and try again.
          </Text>
        </View>
      ) : (
        <VideoView player={player} style={styles.video} contentFit="contain" />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: '#111' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  btn: {
    minHeight: minTap,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    backgroundColor: 'rgba(120,110,100,.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.bg },
  video: { flex: 1, width: '100%' },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  failedText: { fontFamily: fonts.ui, fontSize: 18, lineHeight: 26, color: colors.bg, textAlign: 'center' },
});
