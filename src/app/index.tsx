import { Image } from 'expo-image';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { arrivalWords, canSwitchSamples, service, setUsingSamples, usingSamples, type BoxEntry } from '@/data';
import { useDraft } from '@/state/draft';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

/** Home: what's in the air, what has landed, and your keepsakes. */
export default function Home() {
  const [box, setBox] = useState<BoxEntry[]>([]);
  const [samples, setSamples] = useState(usingSamples);
  const { reset } = useDraft();
  const flipSamples = () => {
    setUsingSamples(!samples);
    setSamples(!samples);
    setBox([]);
    service.box().then(setBox, () => {});
  };

  useFocusEffect(
    useCallback(() => {
      const refresh = () => service.box().then(setBox, () => {});
      refresh();
      // Keep "in the air" honest while the screen is open.
      const id = setInterval(refresh, 10_000);
      return () => clearInterval(id);
    }, []),
  );

  const inTheAir = box.filter((c) => !c.arrived);
  const landed = box.filter((c) => c.arrived && c.direction === 'received' && !c.opened);
  // Landed, but nobody has opened the link yet: still yours to send, not a keepsake.
  const unclaimed = box.filter((c) => c.arrived && c.direction === 'sent' && !c.claimed);
  const [shelf, setShelf] = useState<'all' | 'received' | 'sent'>('all');
  const allKeepsakes = box.filter((c) => c.arrived && (c.direction === 'sent' ? c.claimed : c.opened));
  const keepsakes = allKeepsakes.filter((c) => shelf === 'all' || c.direction === shelf);

  const go = (c: BoxEntry) => router.push({ pathname: '/c/[code]', params: { code: c.code } });

  // A letter link pasted from a chat (or just its code).
  const [link, setLink] = useState('');
  const openLink = () => {
    const code = (/\/c\/([a-z0-9]+)/i.exec(link)?.[1] ?? link).trim().toLowerCase();
    if (!/^[a-z0-9]{4,16}$/.test(code)) {
      Alert.alert('That doesn’t look like a letter link', 'Copy the whole link from the message and paste it here.');
      return;
    }
    setLink('');
    router.push({ pathname: '/c/[code]', params: { code } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.page}>
        <Logo />

        <Button
          label="Write a card"
          tone="rust"
          onPress={() => {
            reset();
            router.push('/write');
          }}
        />

        {landed.length > 0 && (
          <Section title="It’s here">
            {landed.map((c) => (
              <Row key={c.id} entry={c} detail="Waiting for you to open it" onPress={() => go(c)} />
            ))}
          </Section>
        )}

        {unclaimed.length > 0 && (
          <Section title="Not picked up yet">
            {unclaimed.map((c) => (
              <Row
                key={c.id}
                entry={c}
                detail={c.linkShared ? `${c.recipientLabel} hasn’t opened the link yet` : 'Link not sent yet. Tap to send it'}
                warn={!c.linkShared}
                onPress={() => go(c)}
              />
            ))}
          </Section>
        )}

        <Section title="In the air">
          {inTheAir.length === 0 ? (
            <Text style={styles.empty}>Nothing on its way right now.</Text>
          ) : (
            inTheAir.map((c) => (
              <Row
                key={c.id}
                entry={c}
                detail={c.linkShared ? `Lands ${arrivalWords(c.arrivesAt)}` : 'Link not sent yet. Tap to send it'}
                warn={!c.linkShared}
                onPress={() => go(c)}
              />
            ))
          )}
        </Section>

        <Section title="Got a letter link?">
          <View style={styles.linkRow}>
            <TextInput
              value={link}
              onChangeText={setLink}
              placeholder="Paste it here"
              placeholderTextColor={colors.mute}
              style={styles.linkInput}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={openLink}
              accessibilityLabel="Letter link"
            />
            <Button label="Open" tone="ink" onPress={openLink} disabled={!link.trim()} />
          </View>
        </Section>

        <Section title="Keepsakes">
          {allKeepsakes.length > 0 && (
            <View style={styles.shelf} accessibilityRole="tablist">
              {(['all', 'received', 'sent'] as const).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setShelf(k)}
                  style={[styles.shelfTab, shelf === k && styles.shelfOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: shelf === k }}>
                  <Text style={[styles.shelfText, shelf === k && styles.shelfTextOn]}>{k === 'all' ? 'All' : k === 'received' ? 'Received' : 'Sent'}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {keepsakes.length === 0 ? (
            <Text style={styles.empty}>Cards you open and send are kept here.</Text>
          ) : (
            <View style={styles.grid}>
              {keepsakes.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => go(c)}
                  style={styles.tile}
                  accessibilityRole="button"
                  accessibilityLabel={c.direction === 'sent' ? `Card to ${c.recipientLabel}` : `Card from ${c.senderName}`}>
                  {c.front && <Image source={{ uri: c.front.uri }} style={styles.tileImg} contentFit="cover" />}
                  <View style={[styles.tileBand, { backgroundColor: envelopes[c.look.envelope].base }]}>
                    <Text style={[styles.tileText, { color: envelopes[c.look.envelope].onColor }]} numberOfLines={2}>
                      {c.direction === 'sent' ? `To ${c.recipientLabel}` : `From ${c.senderName}`}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </Section>

        <Link href="/about" asChild>
          <Button label="About and privacy" tone="ghost" />
        </Link>
        {__DEV__ && (
          <Link href="/dev/scene" asChild>
            <Button label="Test the dove scene" tone="ghost" />
          </Link>
        )}
        {canSwitchSamples && (
          <View style={styles.testBox}>
            <Text style={styles.testText}>
              {samples ? 'Test build: showing sample cards.' : 'Test build: real cards, sent for real.'}
            </Text>
            <Button label={samples ? 'Use real cards' : 'Show sample cards'} tone="ghost" onPress={flipSamples} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.h2} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ entry, detail, warn, onPress }: { entry: BoxEntry; detail: string; warn?: boolean; onPress: () => void }) {
  const who = entry.direction === 'sent' ? `To ${entry.recipientLabel}` : `From ${entry.senderName}`;
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button">
      <View style={[styles.stamp, { backgroundColor: envelopes[entry.look.envelope].base }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>
          {who}
        </Text>
        <Text style={[styles.rowDetail, warn && { color: colors.rustText, fontFamily: fonts.uiSemiBold }]}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  testBox: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
  testText: { fontFamily: fonts.ui, fontSize: 14, color: colors.mute, textAlign: 'center' },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.bg2, borderRadius: radius.md, padding: 4, alignSelf: 'flex-start' },
  shelfTab: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center' },
  shelfOn: { backgroundColor: colors.card },
  shelfText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.mute },
  shelfTextOn: { color: colors.ink },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  linkInput: {
    // Wide enough to read, so the button drops below it when the text is large.
    flexGrow: 1,
    flexBasis: 200,
    maxWidth: '100%',
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    fontFamily: fonts.ui,
    fontSize: 17,
    color: colors.ink,
  },
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 24, paddingBottom: 48 },
  section: { gap: 10 },
  h2: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  empty: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: 14,
  },
  stamp: { width: 44, height: 32, borderRadius: 6 },
  rowTitle: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  rowDetail: { fontFamily: fonts.ui, fontSize: 15, color: colors.mute },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  tileImg: { width: '100%', aspectRatio: 1 },
  tileBand: { paddingHorizontal: 10, paddingVertical: 8 },
  tileText: { fontFamily: fonts.uiSemiBold, fontSize: 15 },
});
