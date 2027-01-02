import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { TopBar } from '@/components/TopBar';
import { config } from '@/config';
import { service } from '@/data';
import { useDraft } from '@/state/draft';
import { colors, fonts } from '@/theme/tokens';

/** About Postling: privacy, help, and deleting your data. */
export default function About() {
  const [busy, setBusy] = useState(false);
  const { forget } = useDraft();

  const deleteAll = () =>
    Alert.alert(
      'Delete your data?',
      'This removes every letter you’ve sent, with its photos, videos and voices, your name and your signature. Letters still in the air won’t land. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await service.deleteMyData();
              forget();
              Alert.alert('Done', 'Your letters and your name are gone from Postling.', [{ text: 'OK', onPress: () => router.replace('/') }]);
            } catch {
              Alert.alert('That didn’t go through', 'Check your connection and try again.');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title="About" />
      <ScrollView contentContainerStyle={styles.page}>
        <Logo />
        <Text style={styles.body}>
          Postling sends slow letters. A dove carries each one, and it stays sealed until it lands. There are no likes, no followers and no ads.
        </Text>
        <Text style={styles.body}>
          Your letters are kept only so the person you send them to can open them. Postling has no accounts: this phone holds a private key that stands in for one.
        </Text>
        <Button label="Privacy policy" tone="ghost" onPress={() => Linking.openURL(`${config.linkBase}/privacy`)} />
        <Button label="Terms" tone="ghost" onPress={() => Linking.openURL(`${config.linkBase}/terms`)} />
        <Button label="Help and contact" tone="ghost" onPress={() => Linking.openURL(`${config.linkBase}/support`)} />
        <Button label="Credits and licences" tone="ghost" onPress={() => router.push('/credits')} />
        <Button label={busy ? 'Deleting…' : 'Delete my data'} tone="ghost" onPress={deleteAll} disabled={busy} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16, paddingBottom: 60 },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 25, color: colors.ink },
});
