import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { EnvelopeBack } from '@/components/hand/EnvelopeBack';
import { WaxSeal } from '@/components/hand/WaxSeal';
import { Shelf } from '@/components/home/Shelf';
import { Sky } from '@/components/home/Sky';
import { TAB_ROOM, TabBar, type Tab } from '@/components/home/TabBar';
import { Sheet, useProblem } from '@/components/Sheet';
import { arrivalWords, canSwitchSamples, service, setUsingSamples, usingSamples, type BoxEntry } from '@/data';
import { envelopePen } from '@/hand/layout';
import { waxOf } from '@/hand/wax';
import { useStartCard } from '@/lib/startCard';
import { useDraft } from '@/state/draft';
import { envelopes } from '@/theme/letterLook';
import { colors, fonts, minTap, radius } from '@/theme/tokens';

const go = (c: BoxEntry) => router.push({ pathname: '/c/[code]', params: { code: c.code } });

/** Home: what's in the air, what has landed, what waits for its day, and the shelf with everything kept. */
export default function Home() {
  const [box, setBox] = useState<BoxEntry[] | null>(null);
  const [tab, setTab] = useState<Tab>('letters');
  const [pasting, setPasting] = useState(false);
  const [samples, setSamples] = useState(usingSamples);
  const [filter, setFilter] = useState<'all' | 'received' | 'sent'>('all');
  const { draft, started } = useDraft();
  const start = useStartCard();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  useFocusEffect(
    useCallback(() => {
      const refresh = () => service.box().then(setBox, () => {});
      refresh();
      // Keep the sky honest while the screen is open.
      const id = setInterval(refresh, 10_000);
      return () => clearInterval(id);
    }, []),
  );

  const flipSamples = () => {
    setUsingSamples(!samples);
    setSamples(!samples);
    setBox(null);
    service.box().then(setBox, () => {});
  };

  const all = box ?? [];
  const byArrival = (a: BoxEntry, b: BoxEntry) => Date.parse(a.arrivesAt) - Date.parse(b.arrivesAt);
  const coming = all.filter((c) => !c.arrived && c.direction === 'received').sort(byArrival);
  const going = all.filter((c) => !c.arrived && c.direction === 'sent').sort(byArrival);
  const unopened = all.filter((c) => c.arrived && c.direction === 'received' && !c.opened);
  const here = unopened.filter((c) => !c.openWhen);
  const someday = unopened.filter((c) => c.openWhen);
  // Landed, but nobody has opened the link yet: still yours to send, not a keepsake.
  const unclaimed = all.filter((c) => c.arrived && c.direction === 'sent' && !c.claimed);
  const kept = all.filter((c) => c.arrived && (c.direction === 'sent' ? c.claimed : c.opened));
  const shown = kept.filter((c) => filter === 'all' || c.direction === filter);

  const choose = (t: Tab) => {
    setTab(t);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };

  return (
    <View style={styles.fill}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingBottom: TAB_ROOM }}>
        {tab === 'letters' ? (
          <>
            <Sky next={coming[0]} onPress={() => coming[0] && go(coming[0])} onAbout={() => router.push('/about')} />
            {coming.slice(1).map((c) => (
              <InTheAir key={c.id} card={c} title={`From ${c.senderName}`} detail={`Lands ${arrivalWords(c.arrivesAt)}`} />
            ))}
            {going.map((c) => (
              <InTheAir key={c.id} card={c} title={`To ${c.recipientLabel}`} detail={c.linkShared ? `Lands ${arrivalWords(c.arrivesAt)}` : 'Link not sent yet. Tap to send it'} />
            ))}

            {started && (
              <Pressable onPress={() => router.push('/write')} style={styles.table} accessibilityRole="button">
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{draft.recipientLabel.trim() ? `Your card to ${draft.recipientLabel.trim()}` : 'Your card on the table'}</Text>
                  <Text style={styles.rowDetail}>Not sealed yet. Go on with it</Text>
                </View>
                <Chevron color={colors.ink} />
              </Pressable>
            )}

            {here.length > 0 && (
              <Section title="It’s here">
                {here.map((c) => (
                  <Pressable key={c.id} onPress={() => go(c)} style={styles.here} accessibilityRole="button">
                    <EnvelopeBack look={c.look} from={c.senderName} width={124} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.hereTitle}>From {c.senderName}</Text>
                      <Text style={styles.rowDetail}>Waiting for you to open it</Text>
                    </View>
                  </Pressable>
                ))}
              </Section>
            )}

            {someday.length > 0 && (
              <Section title="For when you need it">
                {someday.map((c) => (
                  <Pressable key={c.id} onPress={() => go(c)} style={[styles.someday, { backgroundColor: envelopes[c.look.envelope].base }]} accessibilityRole="button" accessibilityLabel={`From ${c.senderName}: open ${c.openWhen}`}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[styles.somedayTitle, { color: envelopePen(c.look) }]}>open {c.openWhen}</Text>
                      <Text style={[styles.rowDetail, { color: envelopePen(c.look) }]}>{c.senderName}</Text>
                    </View>
                    <WaxSeal wax={waxOf({}, c.look, c.senderName)} size={62} />
                  </Pressable>
                ))}
              </Section>
            )}

            {unclaimed.length > 0 && (
              <Section title="Not picked up yet">
                {unclaimed.map((c) => (
                  <Pressable key={c.id} onPress={() => go(c)} style={styles.row} accessibilityRole="button">
                    <EnvelopeBack look={c.look} from={c.senderName} width={62} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>To {c.recipientLabel}</Text>
                      <Text style={[styles.rowDetail, !c.linkShared && { color: colors.rustText, fontFamily: fonts.uiSemiBold }]}>
                        {c.linkShared ? `${c.recipientLabel} hasn’t opened the link yet` : 'Link not sent yet. Tap to send it'}
                      </Text>
                    </View>
                    <Chevron color={colors.mute} />
                  </Pressable>
                ))}
              </Section>
            )}

            <View style={styles.section}>
              <Pressable onPress={() => setPasting(true)} style={styles.paste} accessibilityRole="button">
                <Text style={styles.rowTitle}>Got a card link? Paste it</Text>
                <Chevron color={colors.mute} />
              </Pressable>
            </View>

            {kept.length > 0 && (
              <Section title="Kept" more={kept.length > 2 ? { label: 'See all', onPress: () => choose('kept') } : undefined}>
                <Shelf cards={kept.slice(0, 2)} onOpen={go} />
              </Section>
            )}

            {box && !all.length && !started && (
              <Section title="Your shelf is empty">
                <Text style={styles.text}>Cards you open and send are kept here. The first one is yours to make.</Text>
              </Section>
            )}

            {(__DEV__ || canSwitchSamples) && (
              <View style={styles.test}>
                {canSwitchSamples && (
                  <>
                    <Text style={styles.testText}>{samples ? 'Test build: showing sample cards.' : 'Test build: real cards, sent for real.'}</Text>
                    <Button label={samples ? 'Use real cards' : 'Show sample cards'} tone="ghost" onPress={flipSamples} />
                  </>
                )}
                {__DEV__ && (
                  <Link href="/dev/scene" asChild>
                    <Button label="Test the dove scene" tone="ghost" />
                  </Link>
                )}
              </View>
            )}
          </>
        ) : (
          <SafeAreaView edges={['top']} style={styles.keptPage}>
            <Text style={styles.h1} accessibilityRole="header">Keepsakes</Text>
            <Text style={styles.text}>Every card you’ve opened or sent, on the shelf.</Text>
            {kept.length > 0 && (
              <View style={styles.filters} accessibilityRole="tablist">
                {(['all', 'received', 'sent'] as const).map((k) => (
                  <Pressable key={k} onPress={() => setFilter(k)} style={[styles.filter, filter === k && styles.filterOn]} accessibilityRole="tab" accessibilityState={{ selected: filter === k }}>
                    <Text style={[styles.filterText, filter === k && { color: colors.bg }]}>{k === 'all' ? 'All' : k === 'received' ? 'Received' : 'Sent'}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {shown.length ? <Shelf cards={shown} onOpen={go} /> : <Text style={styles.text}>Nothing here yet.</Text>}
          </SafeAreaView>
        )}
      </ScrollView>
      <TabBar tab={tab} waiting={here.length} onTab={choose} onWrite={() => start()} />
      {pasting && <PasteSheet onClose={() => setPasting(false)} />}
    </View>
  );
}

/** A letter link pasted from a chat, or just its code. */
function PasteSheet({ onClose }: { onClose: () => void }) {
  const [link, setLink] = useState('');
  const [note, say] = useProblem();
  const open = () => {
    const code = (/\/c\/([a-z0-9]+)/i.exec(link)?.[1] ?? link).trim().toLowerCase();
    if (!/^[a-z0-9]{4,16}$/.test(code)) return say('That doesn’t look like a card link. Copy the whole link from the message and paste it here.');
    onClose();
    router.push({ pathname: '/c/[code]', params: { code } });
  };
  return (
    <Sheet title="Paste your card link" text="It’s in the message they sent you." onClose={onClose} footer={<Button label="Open it" tone="rust" onPress={open} disabled={!link.trim()} />}>
      <TextInput
        value={link}
        onChangeText={setLink}
        placeholder="Paste it here"
        placeholderTextColor={colors.mute}
        style={styles.input}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onSubmitEditing={open}
        accessibilityLabel="Card link"
      />
      {note}
    </Sheet>
  );
}

function Section({ title, more, children }: { title: string; more?: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.h2} accessibilityRole="header">{title}</Text>
        {more && (
          <Pressable onPress={more.onPress} style={styles.more} accessibilityRole="button">
            <Text style={styles.moreText}>{more.label}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const InTheAir = ({ card, title, detail }: { card: BoxEntry; title: string; detail: string }) => (
  <Pressable onPress={() => go(card)} style={({ pressed }) => [styles.air, pressed && { backgroundColor: '#596A34' }]} accessibilityRole="button">
    <EnvelopeBack look={card.look} from={card.senderName} width={58} />
    <View style={{ flex: 1 }}>
      <Text style={[styles.rowTitle, { color: colors.onOlive }]}>{title}</Text>
      <Text style={[styles.rowDetail, { color: colors.onOlive }]}>{detail}</Text>
    </View>
    <Chevron color={colors.onOlive} />
  </Pressable>
);

const Chevron = ({ color }: { color: string }) => (
  <Svg width={10} height={17} viewBox="0 0 9 16" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M1.5 1.5L8 8l-6.5 6.5" />
  </Svg>
);

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  section: { paddingHorizontal: 24, paddingTop: 28, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  h1: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 42, color: colors.ink },
  h2: { flexShrink: 1, fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, color: colors.ink },
  text: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.mute },
  more: { minHeight: minTap, justifyContent: 'center', paddingLeft: 12 },
  moreText: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.rustText },

  air: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 24, paddingVertical: 14, backgroundColor: colors.olive, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.2)' },
  table: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 24, paddingVertical: 16, backgroundColor: colors.desk },
  rowTitle: { fontFamily: fonts.uiSemiBold, fontSize: 17, lineHeight: 23, color: colors.ink },
  rowDetail: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, color: '#4F463E' },
  here: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: radius.lg, backgroundColor: colors.sage },
  hereTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 30, color: colors.ink },
  someday: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 104, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 6 },
  somedayTitle: { fontFamily: 'Caveat_600SemiBold', fontSize: 30, lineHeight: 34 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.md, backgroundColor: colors.card },
  paste: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#D6CAB8' },
  input: { minHeight: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.ui, fontSize: 18, color: colors.ink },

  keptPage: { paddingHorizontal: 24, gap: 14, paddingTop: 16 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  filter: { minHeight: 46, paddingHorizontal: 18, borderRadius: 23, justifyContent: 'center', backgroundColor: colors.bg2 },
  filterOn: { backgroundColor: colors.ink },
  filterText: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.ink },

  test: { margin: 24, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.line },
  testText: { fontFamily: fonts.ui, fontSize: 14, color: colors.mute, textAlign: 'center' },
});
