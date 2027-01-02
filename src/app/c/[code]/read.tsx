import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { EnvelopeFront } from '@/components/hand/EnvelopeFront';
import { Strokes } from '@/components/hand/HandCard';
import { HandRead } from '@/components/hand/HandRead';
import { LinkAgain } from '@/components/LinkAgain';
import { PhotoViewer } from '@/components/PhotoViewer';
import { afterSheet, Sheet, SheetRow } from '@/components/Sheet';
import { StoryScroll } from '@/components/StoryScroll';
import { TopBar } from '@/components/TopBar';
import { VideoViewer } from '@/components/VideoViewer';
import { service, type Hand, type ImageRef, type OpenCard, type VideoRef } from '@/data';
import { envelopePen } from '@/hand/layout';
import { PS_H } from '@/hand/model';
import { countRead } from '@/lib/keep';
import { useStartCard } from '@/lib/startCard';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, minTap } from '@/theme/tokens';

/** A card you've opened or sent. Handmade ones lie on the table to be turned over; older ones read as one scroll. */
export default function Read() {
  const { code, fresh } = useLocalSearchParams<{ code: string; fresh?: string }>();
  const [card, setCard] = useState<OpenCard | null>(null);
  const [viewing, setViewing] = useState<{ image: ImageRef; label: string } | null>(null);
  const [playing, setPlaying] = useState<VideoRef | null>(null);

  useEffect(() => {
    service.open(code).then(setCard, () => {});
  }, [code]);

  if (!card) return <View style={styles.fill} />;
  const look = { onPhoto: (image: ImageRef, label: string) => setViewing({ image, label }), onVideo: setPlaying };
  return (
    <>
      {card.hand ? <Handmade card={{ ...card, hand: card.hand }} setCard={setCard} fresh={!!fresh} {...look} /> : <Scroll card={card} setCard={setCard} {...look} />}
      <PhotoViewer image={viewing?.image ?? null} label={viewing?.label} onClose={() => setViewing(null)} />
      <VideoViewer video={playing} onClose={() => setPlaying(null)} />
    </>
  );
}

type Parts = { card: OpenCard; setCard: (c: OpenCard) => void; onPhoto: (image: ImageRef, label: string) => void; onVideo: (v: VideoRef) => void };

async function sendHeart(card: OpenCard, setCard: (c: OpenCard) => void) {
  try {
    await service.heart(card.code);
  } catch {
    return Alert.alert('That didn’t go through', 'Check your connection and try again.');
  }
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  setCard({ ...card, heartedAt: new Date().toISOString() });
}

function Handmade({ card, setCard, fresh, onPhoto, onVideo }: Parts & { card: OpenCard & { hand: Hand }; fresh: boolean }) {
  const mine = service.isMine(card);
  const window = useWindowDimensions();
  const [turned, setTurned] = useState(fresh);
  const [sheet, setSheet] = useState<'envelope' | 'more' | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const start = useStartCard();
  const [reads] = useState(() => countRead(card.code));
  const width = Math.max(0, Math.min(room.w, (room.h * 100) / card.hand.h));
  const who = mine ? card.recipientLabel : card.senderName;
  const home = () => router.dismissTo('/');
  const back = () => (fresh || !router.canGoBack() ? home() : router.back());
  const note = mine ? card.heartedAt && `${who} sent you a heart.` : card.heartedAt && `You sent ${who} a heart.`;

  return (
    <SafeAreaView style={[styles.fill, mine && { backgroundColor: colors.desk }]}>
      <View style={styles.top}>
        <Link label="Back" onPress={back} />
        <Link label="More" onPress={() => setSheet('more')} />
      </View>
      <Text style={styles.h1} accessibilityRole="header">{mine ? `To ${who}` : `From ${who}`}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <View style={styles.middle} onLayout={(e) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {width > 0 && <HandRead card={card} width={width} reads={reads} turned={turned} onTurn={() => setTurned(!turned)} onPhoto={onPhoto} onVideo={onVideo} />}
      </View>
      <View style={styles.foot}>
        {!turned ? (
          <Button label="Turn it over" tone="rust" onPress={() => setTurned(true)} />
        ) : mine ? (
          <Button label={`Write another to ${who}`} tone="rust" onPress={() => start({ to: who })} />
        ) : (
          <Button label="Write back on this card" tone="rust" onPress={() => start({ answer: card })} />
        )}
        {fresh ? (
          <Button label="Put it on the shelf" tone="ghost" onPress={home} />
        ) : turned ? (
          <Button label="Turn it back" tone="ghost" onPress={() => setTurned(false)} />
        ) : (
          <Button label="Look at the envelope" tone="ghost" onPress={() => setSheet('envelope')} />
        )}
      </View>
      {sheet === 'envelope' && (
        <Sheet title={mine ? 'Its envelope' : 'It came in this'} onClose={() => setSheet(null)}>
          <View style={{ alignItems: 'center', paddingVertical: 14 }}>
            <EnvelopeFront look={card.look} to={card.recipientLabel} sentAt={card.sentAt} outside={card.hand} stamp={card.front} width={window.width - 64} />
            {card.hand.ps.length > 0 && (
              <View style={[styles.ps, { width: window.width - 64, height: ((window.width - 64) * PS_H) / 100, backgroundColor: envelopes[card.look.envelope].base }]} accessible accessibilityRole="image" accessibilityLabel="A P.S. written on the back of the envelope">
                <Strokes lines={card.hand.ps} look={card.look} u={(window.width - 64) / 100} hex={envelopePen(card.look)} box={[0, 0, 100, PS_H]} />
              </View>
            )}
          </View>
        </Sheet>
      )}
      {sheet === 'more' && (
        <Sheet title={mine ? `To ${who}` : `From ${who}`} onClose={() => setSheet(null)}>
          <View style={{ gap: 10 }}>
            <SheetRow label="Look at the envelope" onPress={() => setSheet('envelope')} />
            {!mine && !card.heartedAt && (
              <SheetRow
                label={`Send ${who} a heart`}
                onPress={() => {
                  setSheet(null);
                  afterSheet(() => sendHeart(card, setCard));
                }}
              />
            )}
            {!mine && (
              <SheetRow
                label="Start a new card instead"
                onPress={() => {
                  setSheet(null);
                  afterSheet(() => start({ to: who }));
                }}
              />
            )}
            {!mine && (
              <SheetRow
                label="Report or block"
                onPress={() => {
                  setSheet(null);
                  afterSheet(() => reportOrBlock(card));
                }}
              />
            )}
            {mine && card.claimed && <LinkAgain card={card} onDone={() => router.replace({ pathname: '/c/[code]', params: { code: card.code } })} />}
          </View>
        </Sheet>
      )}
    </SafeAreaView>
  );
}

const Link = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={styles.link} accessibilityRole="button">
    <Text style={styles.linkText}>{label}</Text>
  </Pressable>
);

/** The story on the back of a card from before handmade cards. */
function Scroll({ card, setCard, onPhoto, onVideo }: Parts) {
  const mine = service.isMine(card);
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title={mine ? `To ${card.recipientLabel}` : `From ${card.senderName}`} />
      <ScrollView contentContainerStyle={styles.page}>
        <StoryScroll front={card.front} story={card.story} look={card.look} from={card.senderName} to={card.recipientLabel} onPhoto={onPhoto} onVideo={onVideo} />
        {mine ? (
          <Text style={styles.note}>{card.heartedAt ? `${card.recipientLabel} sent you a heart.` : ' '}</Text>
        ) : card.heartedAt ? (
          <Text style={styles.note}>You sent {card.senderName} a heart.</Text>
        ) : (
          <Button label={`Send ${card.senderName} a heart`} tone="rust" onPress={() => sendHeart(card, setCard)} />
        )}
        {mine && card.claimed && <LinkAgain card={card} onDone={() => router.replace({ pathname: '/c/[code]', params: { code: card.code } })} />}
        {!mine && (
          <Pressable onPress={() => reportOrBlock(card)} style={styles.flag} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.flagText}>Report or block</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12 },
  link: { minHeight: minTap, paddingHorizontal: 10, justifyContent: 'center' },
  linkText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  h1: { fontFamily: fonts.serif, fontSize: 27, lineHeight: 34, color: colors.ink, textAlign: 'center', paddingHorizontal: 20 },
  middle: { flex: 1, minHeight: 200, marginHorizontal: 20, marginVertical: 14, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: 20, paddingBottom: 10, gap: 10 },
  ps: { marginTop: 14, borderRadius: 5, overflow: 'hidden' },
  page: { padding: 16, gap: 20, paddingBottom: 60 },
  note: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute, textAlign: 'center' },
  flag: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  flagText: { fontFamily: fonts.uiMedium, fontSize: 15, color: colors.mute, textDecorationLine: 'underline' },
});

/** Apple asks every app with letters from other people to let you report them and block the sender. */
function reportOrBlock(card: OpenCard) {
  const done = (title: string, body: string) => Alert.alert(title, body, [{ text: 'OK', onPress: () => router.dismissTo('/') }]);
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
