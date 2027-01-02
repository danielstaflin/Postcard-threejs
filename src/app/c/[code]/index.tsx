import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { EnvelopeFront } from '@/components/hand/EnvelopeFront';
import { LinkAgain } from '@/components/LinkAgain';

import { registerForPush } from '@/lib/push';
import { shareCardLink } from '@/lib/shareLink';
import { Route } from '@/components/Route';
import { TopBar } from '@/components/TopBar';
import { arrivalWords, clockTime, journeyProgress, service, timeLeftWords, usingSamples, type OpenCard, type SealedCard } from '@/data';
import { colors, fonts } from '@/theme/tokens';

/**
 * Where a card link lands (postling.app/c/<code>), in the app and on the web.
 * Before arrival: the dove on its route. After: open it, or read it again.
 */
export default function CardLink() {
  const { code, pass } = useLocalSearchParams<{ code: string; pass?: string }>();
  const [sealed, setSealed] = useState<SealedCard | null | undefined>(undefined);
  const [open, setOpen] = useState<OpenCard | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [failed, setFailed] = useState(false);
  const { width } = useWindowDimensions();

  const load = useCallback(async () => {
    try {
      const s = await service.getSealed(code);
      // Opening someone else's link makes it yours, and nobody else's.
      if (s && !s.mine) {
        // A letter first opened in a browser comes along with its private pass.
        const claim = pass ? await service.redeem(code, pass) : await service.claim(code);
        setForSomeoneElse(claim === 'not-for-you');
        // Now there's a letter on its way to this phone, ask to say when it lands.
        if (claim !== 'not-for-you' && claim !== 'not-found' && !usingSamples()) registerForPush();
      }
      setSealed(s);
      setOpen(s ? await service.open(code) : null);
      setNow(new Date());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [code, pass]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Tick so the dove moves and the countdown runs; reload the moment it lands.
  useEffect(() => {
    if (!sealed) return;
    const id = setInterval(() => {
      const n = new Date();
      setNow(n);
      if (Date.parse(sealed.arrivesAt) <= n.getTime() && !open) load();
    }, 5_000);
    return () => clearInterval(id);
  }, [sealed, open, load]);

  if (sealed === undefined) {
    return failed ? (
      <SafeAreaView style={[styles.fill, styles.page]}>
        <Text style={styles.h1} accessibilityRole="header">Couldn’t reach the post</Text>
        <Text style={styles.body}>Check your connection and try again.</Text>
        <Button label="Try again" tone="ghost" onPress={load} />
      </SafeAreaView>
    ) : (
      <View style={styles.fill} />
    );
  }

  if (sealed === null) {
    return (
      <SafeAreaView style={[styles.fill, styles.page]}>
        <Text style={styles.h1} accessibilityRole="header">This link doesn’t lead to a card</Text>
        <Button label="Go home" tone="ghost" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  if (forSomeoneElse) {
    return (
      <SafeAreaView style={[styles.fill, styles.page]}>
        <TopBar />
        <Text style={styles.h1} accessibilityRole="header">This letter is for someone else</Text>
        <Text style={styles.body}>
          {sealed.senderName}’s letter to {sealed.recipientLabel} was already opened on another phone or in a browser. Only that one can read it.
        </Text>
        <Text style={styles.body}>
          If it’s yours and you first opened it in your browser, go back there and tap “Open it in the Postling app”.
        </Text>
        <Button label="Go home" tone="ghost" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const mine = service.isMine(sealed);
  const arrived = Date.parse(sealed.arrivesAt) <= now.getTime();

  // Your own card stays here, with the link to send, until someone opens it.
  const waiting = mine && arrived && !sealed.claimed;
  if (arrived && open && (mine ? !waiting : open.openedAt)) {
    return <Redirect code={code} />;
  }

  // Written for one particular day: ask if this is it.
  if (arrived && open && sealed.openWhen) {
    return (
      <SafeAreaView style={[styles.fill, styles.day]}>
        <View style={styles.dayCard}>
          <EnvelopeFront look={sealed.look} to={sealed.recipientLabel} sentAt={sealed.sentAt} outside={open.hand} stamp={open.front} width={Math.min(340, width - 56)} />
          <Text style={[styles.h1, { textAlign: 'center', marginTop: 12 }]} accessibilityRole="header">Is today the day?</Text>
          <Text style={[styles.body, { textAlign: 'center' }]}>
            {sealed.senderName} wrote this one to open {sealed.openWhen}. You can only break the seal once.
          </Text>
        </View>
        <Button label="Yes, open it" tone="rust" onPress={() => router.replace({ pathname: '/c/[code]/open', params: { code } })} />
        <Button label="Keep it for later" tone="ghost" onPress={() => router.dismissTo('/')} />
      </SafeAreaView>
    );
  }

  // It's here: tapping it goes straight to the dove bringing it in.
  if (arrived && open) return <GoOpen code={code} />;

  const progress = journeyProgress(sealed.sentAt, sealed.arrivesAt, now);
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title="On its way" />
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.h1} accessibilityRole="header">
          {waiting ? `Waiting for ${sealed.recipientLabel}` : mine ? `Flying to ${sealed.recipientLabel}` : `A letter from ${sealed.senderName}`}
        </Text>
        <Route progress={progress} />
        <View style={styles.ends}>
          <View>
            <Text style={styles.endLabel}>{mine ? 'You sent it' : `${sealed.senderName} sent it`}</Text>
            <Text style={styles.endTime}>{clockTime(sealed.sentAt)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.endLabel}>{mine ? `Lands with ${sealed.recipientLabel}` : 'Lands with you'}</Text>
            <Text style={styles.endTime}>{clockTime(sealed.arrivesAt)}</Text>
          </View>
        </View>
        {waiting ? (
          <Text style={styles.body}>
            {sealed.openWhen ? 'It’s ready' : 'It has landed'}, but nobody has opened the link yet. The first person to open it gets the card, so send it only to{' '}
            {sealed.recipientLabel}.
          </Text>
        ) : (
          <Text style={styles.body}>
            It lands {arrivalWords(sealed.arrivesAt, now)}, in {timeLeftWords(sealed.arrivesAt, now)}.
            {mine ? '' : ' It stays sealed until then.'}
          </Text>
        )}
        {mine && (
          <Button
            label={sealed.linkShared ? 'Send the link again' : 'Send them the link'}
            tone={sealed.linkShared ? 'ghost' : 'rust'}
            onPress={async () => {
              if (await shareCardLink(sealed)) load();
            }}
          />
        )}
        {waiting && open && (
          <Button label="Look at your card" tone="ghost" onPress={() => router.push({ pathname: '/c/[code]/read', params: { code } })} />
        )}
        {mine && !sealed.linkShared && (
          <Text style={[styles.body, { color: colors.rustText }]}>{sealed.recipientLabel} won’t know it’s coming until you send the link.</Text>
        )}
        {mine && sealed.claimed && <LinkAgain card={sealed} onDone={load} />}
        <Button label="Go home" tone="ghost" onPress={() => router.dismissTo('/')} />
        {__DEV__ && service.landNow && (
          <Button
            label="Test: let it land now"
            tone="ghost"
            onPress={async () => {
              await service.landNow!(code);
              load();
            }}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Redirect({ code }: { code: string }) {
  useEffect(() => {
    router.replace({ pathname: '/c/[code]/read', params: { code } });
  }, [code]);
  return <View style={styles.fill} />;
}

/** It's here, still sealed. Opening is the moment, so it waits for the person. */
function GoOpen({ code }: { code: string }) {
  useEffect(() => {
    router.replace({ pathname: '/c/[code]/open', params: { code } });
  }, [code]);
  return <View style={[styles.fill, { backgroundColor: colors.bg2 }]} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16 },
  h1: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.mute },
  ends: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  endLabel: { fontFamily: fonts.ui, fontSize: 15, color: colors.mute },
  endTime: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  day: { padding: 20, gap: 12 },
  dayCard: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
