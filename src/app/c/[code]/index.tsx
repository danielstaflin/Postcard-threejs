import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { mockDataEnabled } from '@/config';
import { registerForPush } from '@/lib/push';
import { shareCardLink } from '@/lib/shareLink';
import { Route } from '@/components/Route';
import { TopBar } from '@/components/TopBar';
import { arrivalWords, clockTime, journeyProgress, service, timeLeftWords, type OpenCard, type SealedCard } from '@/data';
import { envelopes, seals } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

/**
 * Where a card link lands (postling.app/c/<code>), in the app and on the web.
 * Before arrival: the dove on its route. After: open it, or read it again.
 */
export default function CardLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const [sealed, setSealed] = useState<SealedCard | null | undefined>(undefined);
  const [open, setOpen] = useState<OpenCard | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await service.getSealed(code);
      // Opening someone else's link makes it yours, and nobody else's.
      if (s && !s.mine) {
        const claim = await service.claim(code);
        setForSomeoneElse(claim === 'not-for-you');
        // Now there's a letter on its way to this phone, ask to say when it lands.
        if (claim !== 'not-for-you' && claim !== 'not-found' && !mockDataEnabled) registerForPush();
      }
      setSealed(s);
      setOpen(s ? await service.open(code) : null);
      setNow(new Date());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [code]);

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
        <Text style={styles.h1}>Couldn’t reach the post</Text>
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
        <Text style={styles.h1}>This link doesn’t lead to a card</Text>
        <Button label="Go home" tone="ghost" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  if (forSomeoneElse) {
    return (
      <SafeAreaView style={[styles.fill, styles.page]}>
        <TopBar />
        <Text style={styles.h1}>This letter is for someone else</Text>
        <Text style={styles.body}>
          {sealed.senderName}’s letter to {sealed.recipientLabel} was already opened on another phone. Only that phone can read it.
        </Text>
        <Button label="Go home" tone="ghost" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const mine = service.isMine(sealed);
  const arrived = Date.parse(sealed.arrivesAt) <= now.getTime();

  if (arrived && open && (mine || open.openedAt)) {
    return <Redirect code={code} />;
  }

  if (arrived && open) return <Landed card={open} />;

  const progress = journeyProgress(sealed.sentAt, sealed.arrivesAt, now);
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <TopBar title="On its way" />
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.h1} accessibilityRole="header">
          {mine ? `Flying to ${sealed.recipientLabel}` : `A letter from ${sealed.senderName}`}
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
        <Text style={styles.body}>
          It lands {arrivalWords(sealed.arrivesAt, now)}, in {timeLeftWords(sealed.arrivesAt, now)}.
          {mine ? '' : ' It stays sealed until then.'}
        </Text>
        {mine && (
          <Button
            label={sealed.linkShared ? 'Send the link again' : 'Send them the link'}
            tone={sealed.linkShared ? 'ghost' : 'rust'}
            onPress={async () => {
              if (await shareCardLink(sealed)) load();
            }}
          />
        )}
        {mine && !sealed.linkShared && (
          <Text style={[styles.body, { color: colors.rust }]}>{sealed.recipientLabel} won’t know it’s coming until you send the link.</Text>
        )}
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
function Landed({ card }: { card: OpenCard }) {
  const env = envelopes[card.look.envelope];
  const seal = seals[card.look.seal];
  return (
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right', 'bottom']}>
      <TopBar />
      <View style={[styles.page, { flex: 1, justifyContent: 'center' }]}>
        <View style={[styles.envelope, { backgroundColor: env.base }]}>
          <View style={[styles.seal, { backgroundColor: seal.wax }]}>
            <Text style={[styles.sealText, { color: seal.mark }]}>{card.senderName.slice(0, 1)}</Text>
          </View>
          <Text style={[styles.envText, { color: env.onColor }]}>For {card.recipientLabel}</Text>
        </View>
        <Text style={styles.h1}>It’s here. A letter from {card.senderName}.</Text>
        <Text style={styles.body}>Open it when you have a quiet moment.</Text>
        <Button label="Open it" tone="rust" onPress={() => router.push({ pathname: '/c/[code]/open', params: { code: card.code } })} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 16 },
  h1: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, color: colors.ink },
  body: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.mute },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  endLabel: { fontFamily: fonts.ui, fontSize: 15, color: colors.mute },
  endTime: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  envelope: { aspectRatio: 1.5, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 16 },
  seal: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  sealText: { fontFamily: fonts.serif, fontSize: 28 },
  envText: { fontFamily: fonts.serif, fontSize: 20 },
});
