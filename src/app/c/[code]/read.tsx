import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { LinkAgain } from '@/components/LinkAgain';
import { PhotoViewer } from '@/components/PhotoViewer';
import { StoryScroll } from '@/components/StoryScroll';
import { TopBar } from '@/components/TopBar';
import { VideoViewer } from '@/components/VideoViewer';
import { service, type ImageRef, type OpenCard, type VideoRef } from '@/data';
import { colors, fonts } from '@/theme/tokens';

/** The story on the back, as one scroll. Photos and videos open full screen. */
export default function Read() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [card, setCard] = useState<OpenCard | null>(null);
  const [viewing, setViewing] = useState<{ image: ImageRef; label: string } | null>(null);
  const [playing, setPlaying] = useState<VideoRef | null>(null);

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
        <StoryScroll front={card.front} story={card.story} look={card.look} from={card.senderName} to={card.recipientLabel} onPhoto={(image, label) => setViewing({ image, label })} onVideo={setPlaying} />
        {mine ? (
          <Text style={styles.note}>{card.heartedAt ? `${card.recipientLabel} sent you a heart.` : ' '}</Text>
        ) : card.heartedAt ? (
          <Text style={styles.note}>You sent {card.senderName} a heart.</Text>
        ) : (
          <Button label={`Send ${card.senderName} a heart`} tone="rust" onPress={heart} />
        )}
        {mine && card.claimed && <LinkAgain card={card} onDone={() => router.replace({ pathname: '/c/[code]', params: { code } })} />}
        {!mine && (
          <Pressable onPress={() => reportOrBlock(card)} style={styles.flag} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.flagText}>Report or block</Text>
          </Pressable>
        )}
      </ScrollView>
      <PhotoViewer image={viewing?.image ?? null} label={viewing?.label} onClose={() => setViewing(null)} />
      <VideoViewer video={playing} onClose={() => setPlaying(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 16, gap: 20, paddingBottom: 60 },
  note: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute, textAlign: 'center' },
  flag: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  flagText: { fontFamily: fonts.uiMedium, fontSize: 15, color: colors.mute, textDecorationLine: 'underline' },
});

/** Apple asks every app with letters from other people to let you report them and block the sender. */
function reportOrBlock(card: OpenCard) {
  const done = (title: string, body: string) => Alert.alert(title, body, [{ text: 'OK', onPress: () => router.replace('/') }]);
  const fail = () => Alert.alert('That didn’t go through', 'Check your connection and try again.');
  Alert.alert('Report or block', `What would you like to do about this letter from ${card.senderName}?`, [
    {
      text: 'Report this letter',
      style: 'destructive',
      onPress: () =>
        service
          .report(card.code, 'Reported from the app')
          .then(() => done('Thank you for telling us', 'We’ll look at this letter within a day.'), fail),
    },
    {
      text: `Block ${card.senderName}`,
      style: 'destructive',
      onPress: () =>
        service
          .blockSender(card.code)
          .then(() => done(`${card.senderName} is blocked`, `You won’t get letters from ${card.senderName} any more, and theirs are gone from your box.`), fail),
    },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
