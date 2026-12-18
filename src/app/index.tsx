import { Image } from 'expo-image';
import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { arrivalWords, service, type BoxEntry } from '@/data';
import { useDraft } from '@/state/draft';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

/** Home: what's in the air, what has landed, and your keepsakes. */
export default function Home() {
  const [box, setBox] = useState<BoxEntry[]>([]);
  const { reset } = useDraft();

  useFocusEffect(
    useCallback(() => {
      service.box().then(setBox);
      // Keep "in the air" honest while the screen is open.
      const id = setInterval(() => service.box().then(setBox), 10_000);
      return () => clearInterval(id);
    }, []),
  );

  const inTheAir = box.filter((c) => !c.arrived);
  const landed = box.filter((c) => c.arrived && c.direction === 'received' && !c.opened);
  const keepsakes = box.filter((c) => c.arrived && (c.opened || c.direction === 'sent'));

  const go = (c: BoxEntry) => router.push({ pathname: '/c/[code]', params: { code: c.code } });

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

        <Section title="In the air">
          {inTheAir.length === 0 ? (
            <Text style={styles.empty}>Nothing on its way right now.</Text>
          ) : (
            inTheAir.map((c) => <Row key={c.id} entry={c} detail={`Lands ${arrivalWords(c.arrivesAt)}`} onPress={() => go(c)} />)
          )}
        </Section>

        <Section title="Keepsakes">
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
                    <Text style={[styles.tileText, { color: envelopes[c.look.envelope].onColor }]} numberOfLines={1}>
                      {c.direction === 'sent' ? `To ${c.recipientLabel}` : `From ${c.senderName}`}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </Section>

        {__DEV__ && (
          <Link href="/dev/scene" asChild>
            <Button label="Test the dove scene" tone="ghost" />
          </Link>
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

function Row({ entry, detail, onPress }: { entry: BoxEntry; detail: string; onPress: () => void }) {
  const who = entry.direction === 'sent' ? `To ${entry.recipientLabel}` : `From ${entry.senderName}`;
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button">
      <View style={[styles.stamp, { backgroundColor: envelopes[entry.look.envelope].base }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {who}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
