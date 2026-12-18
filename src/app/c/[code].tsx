import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { arrivalWords, service, type SealedCard } from '@/data';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Where a card link lands (postling.app/c/<code>), in the app and on the web.
 * For now it shows the sealed envelope. Claiming, the waiting route with the
 * dove and opening come in milestone 4.
 */
export default function CardLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [card, setCard] = useState<SealedCard | null | undefined>(undefined);

  useEffect(() => {
    service.getSealed(code).then(setCard);
  }, [code]);

  if (card === undefined) return <View style={styles.fill} />;

  if (card === null) {
    return (
      <SafeAreaView style={[styles.fill, styles.page]}>
        <Text style={styles.h1}>This link doesn’t lead to a card</Text>
        <Button label="Go home" tone="ghost" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const env = envelopes[card.look.envelope];
  return (
    <SafeAreaView style={[styles.fill, styles.page]}>
      <View style={[styles.envelope, { backgroundColor: env.base }]}>
        <Text style={[styles.envText, { color: env.onColor }]}>For {card.recipientLabel}</Text>
      </View>
      <Text style={styles.h1}>A letter from {card.senderName}</Text>
      <Text style={styles.body}>It lands {arrivalWords(card.arrivesAt)}.</Text>
      <Button label="Back" tone="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16, justifyContent: 'center' },
  envelope: { aspectRatio: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  envText: { fontFamily: fonts.serif, fontSize: 22 },
  h1: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute },
});
