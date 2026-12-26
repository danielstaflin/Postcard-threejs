import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import { Asset as LibraryAsset, requestPermissionsAsync } from 'expo-media-library/next';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ImageRef } from '@/data/types';
import { colors, fonts, minTap, radius } from '@/theme/tokens';

/** A photo on the whole screen, with Save to keep it on the phone. */
export function PhotoViewer({ image, onClose }: { image: ImageRef | null; onClose: () => void }) {
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!image) return;
    setSaving(true);
    try {
      const perm = await requestPermissionsAsync(true);
      if (!perm.granted) throw new Error('Postling needs permission to save photos.');
      let local = image.uri;
      if (/^https?:/.test(local)) {
        const dir = new Directory(Paths.cache, 'saved');
        if (!dir.exists) dir.create();
        local = (await File.downloadFileAsync(local, new File(dir, `postling-${Date.now()}.jpg`))).uri;
      }
      await LibraryAsset.create(local);
      Alert.alert('Saved', 'The photo is in your photos.');
    } catch (e) {
      Alert.alert('Couldn’t save the photo', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={!!image} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.back}>
        {image && <Image source={{ uri: image.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />}
        <SafeAreaView style={styles.bar} edges={['top', 'bottom']} pointerEvents="box-none">
          <Pressable onPress={onClose} style={styles.btn} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.btnText}>Close</Text>
          </Pressable>
          <Pressable onPress={save} disabled={saving} style={styles.btn} accessibilityRole="button">
            <Text style={styles.btnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: '#111' },
  bar: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', padding: 16 },
  btn: {
    minHeight: minTap,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    backgroundColor: 'rgba(42,38,35,.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.bg },
});
