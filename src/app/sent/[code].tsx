import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Pigeon } from '@/components/Pigeon';
import { arrivalWords, service, type SealedCard } from '@/data';
import { colors, fonts } from '@/theme/tokens';

/** A short, clear "it's sent", then share the link and follow the dove. */
export default function Sent() {
  const { code, link } = useLocalSearchParams<{ code: string; link: string }>();
  const [card, setCard] = useState<SealedCard | null>(null);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    service.getSealed(code).then(setCard);
  }, [code]);

  const share = () =>
    Share.share({
      message: `I sent you a letter on Postling. It lands ${card ? arrivalWords(card.arrivesAt) : 'soon'}: ${link}`,
    });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <Pigeon size={120} />
        <Text style={styles.h1} accessibilityRole="header">
          Sent to {card?.recipientLabel ?? '…'}
        </Text>
        {card && <Text style={styles.body}>The dove lands {arrivalWords(card.arrivesAt)}.</Text>}
      </View>
      <View style={styles.actions}>
        <Button label="Share the link" tone="rust" onPress={share} />
        <Button label="Follow the dove" onPress={() => router.replace({ pathname: '/c/[code]', params: { code } })} />
        <Button label="Done" tone="ghost" onPress={() => router.dismissTo('/')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  h1: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink, textAlign: 'center' },
  body: { fontFamily: fonts.ui, fontSize: 18, color: colors.mute, textAlign: 'center' },
  actions: { gap: 12 },
});
