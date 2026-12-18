import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { arrivalWords, service, type BoxEntry } from '@/data';
import { colors, fonts, radius } from '@/theme/tokens';
import { envelopes } from '@/theme/letterLook';

/** Home: what's in the air, then the box. Writing a card comes in milestone 2. */
export default function Home() {
  const [box, setBox] = useState<BoxEntry[]>([]);
  useEffect(() => {
    service.box().then(setBox);
  }, []);

  const inTheAir = box.filter((c) => !c.arrived);
  const arrived = box.filter((c) => c.arrived);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.page}>
        <Logo />

        <Section title="In the air">
          {inTheAir.length === 0 ? (
            <Text style={styles.empty}>Nothing on its way right now.</Text>
          ) : (
            inTheAir.map((c) => <Row key={c.id} entry={c} detail={`Lands ${arrivalWords(c.arrivesAt)}`} />)
          )}
        </Section>

        <Section title="Your box">
          {arrived.length === 0 ? (
            <Text style={styles.empty}>Cards you send and get will be kept here.</Text>
          ) : (
            arrived.map((c) => <Row key={c.id} entry={c} detail={c.direction === 'sent' ? 'You sent this' : 'Arrived'} />)
          )}
        </Section>

        <Button label="Write a card" disabled accessibilityHint="Coming in the next milestone" />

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

function Row({ entry, detail }: { entry: BoxEntry; detail: string }) {
  const who = entry.direction === 'sent' ? `To ${entry.recipientLabel}` : `From ${entry.senderName}`;
  return (
    <Link href={{ pathname: '/c/[code]', params: { code: entry.code } }} style={styles.row}>
      <View style={styles.rowInner}>
        <View style={[styles.stamp, { backgroundColor: envelopes[entry.look.envelope].base }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {who}
          </Text>
          <Text style={styles.rowDetail} numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </View>
    </Link>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { padding: 20, gap: 24, paddingBottom: 48 },
  section: { gap: 10 },
  h2: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  empty: { fontFamily: fonts.ui, fontSize: 17, color: colors.mute },
  row: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, padding: 14 },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stamp: { width: 44, height: 32, borderRadius: 6 },
  rowTitle: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  rowDetail: { fontFamily: fonts.ui, fontSize: 15, color: colors.mute },
});
