import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Pigeon } from '@/components/Pigeon';
import { arrivalWords, service, type SealedCard } from '@/data';
import { shareCardLink } from '@/lib/shareLink';
import { colors, fonts } from '@/theme/tokens';

/**
 * Sealed and in the air. The dove only reaches them once they have the link,
 * so the share sheet opens straight away, and leaving without sharing asks first.
 */
export default function Sent() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [card, setCard] = useState<SealedCard | null>(null);
  const [shared, setShared] = useState(false);
  const asked = useRef(false);

  const share = async (c: SealedCard) => {
    if (await shareCardLink(c)) {
      setShared(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  };

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    service.getSealed(code).then((c) => {
      setCard(c);
      // Give the "sent" moment a beat, then open the share sheet once.
      if (c && !c.linkShared && !asked.current) {
        asked.current = true;
        setTimeout(() => share(c), 900);
      }
      if (c?.linkShared) setShared(true);
    });
  }, [code]);

  const leave = (go: () => void) => {
    if (shared || !card) return go();
    Alert.alert(`${card.recipientLabel} doesn’t know yet`, 'The dove only reaches them once you send them the link.', [
      { text: 'Send the link', onPress: () => share(card) },
      { text: 'Later', style: 'cancel', onPress: go },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.center}>
        <Pigeon size={120} />
        <Text style={styles.h1} accessibilityRole="header">
          {shared ? `On its way to ${card?.recipientLabel ?? '…'}` : `Sealed for ${card?.recipientLabel ?? '…'}`}
        </Text>
        {card && (
          <Text style={styles.body}>
            {shared
              ? card.openWhen
                ? `They have the link. It stays sealed until they open it ${card.openWhen}.`
                : `They have the link. The dove lands ${arrivalWords(card.arrivesAt)}.`
              : `Now send ${card.recipientLabel} the link in any chat, so the dove can find them. ${card.openWhen ? `It stays sealed until they open it ${card.openWhen}` : `It lands ${arrivalWords(card.arrivesAt)}`}.`}
          </Text>
        )}
      </ScrollView>
      <View style={styles.actions}>
        {!shared && card && <Button label="Send the link" tone="rust" onPress={() => share(card)} />}
        <Button label="Follow the dove" tone={shared ? 'rust' : 'ink'} onPress={() => leave(() => router.replace({ pathname: '/c/[code]', params: { code } }))} />
        <Button label="Done" tone="ghost" onPress={() => leave(() => router.dismissTo('/'))} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  h1: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink, textAlign: 'center' },
  body: { fontFamily: fonts.ui, fontSize: 18, color: colors.mute, textAlign: 'center', lineHeight: 26 },
  actions: { gap: 12 },
});
