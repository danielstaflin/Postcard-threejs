import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { PhotoViewer } from '@/components/PhotoViewer';
import { StoryScroll } from '@/components/StoryScroll';
import { TopBar } from '@/components/TopBar';
import { service, type ImageRef, type OpenCard } from '@/data';
import { colors, fonts } from '@/theme/tokens';

/** The story on the back, as one scroll. Photos open full screen. */
export default function Read() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [card, setCard] = useState<OpenCard | null>(null);
  const [viewing, setViewing] = useState<ImageRef | null>(null);

  useEffect(() => {
    service.open(code).then(setCard);
  }, [code]);

  if (!card) return <View style={styles.fill} />;
  const mine = service.isMine(card);

  const heart = async () => {
    await service.heart(card.code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setCard({ ...card, heartedAt: new Date().toISOString() });
  };

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title={mine ? `To ${card.recipientLabel}` : `From ${card.senderName}`} />
      <ScrollView contentContainerStyle={styles.page}>
        <StoryScroll front={card.front} story={card.story} look={card.look} from={card.senderName} to={card.recipientLabel} onPhoto={setViewing} />
        {mine ? (
          <Text style={styles.note}>{card.heartedAt ? `${card.recipientLabel} sent you a heart.` : ' '}</Text>
        ) : card.heartedAt ? (
          <Text style={styles.note}>You sent {card.senderName} a heart.</Text>
        ) : (
          <Button label={`Send ${card.senderName} a heart`} tone="rust" onPress={heart} />
        )}
      </ScrollView>
      <PhotoViewer image={viewing} onClose={() => setViewing(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 16, gap: 20, paddingBottom: 60 },
  note: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute, textAlign: 'center' },
});
