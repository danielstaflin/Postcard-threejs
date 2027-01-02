import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { EnvelopeFront } from '@/components/hand/EnvelopeFront';
import type { BoxEntry } from '@/data';
import { colors, fonts } from '@/theme/tokens';

/** Kept cards, standing two by two on wooden boards. */
export function Shelf({ cards, onOpen }: { cards: BoxEntry[]; onOpen: (c: BoxEntry) => void }) {
  const width = (useWindowDimensions().width - 48 - 22) / 2;
  const rows = Array.from({ length: Math.ceil(cards.length / 2) }, (_, i) => cards.slice(i * 2, i * 2 + 2));
  return (
    <View style={styles.shelf}>
      {rows.map((row) => (
        <View key={row[0].id}>
          <View style={styles.row}>
            {row.map((c) => (
              <Pressable key={c.id} onPress={() => onOpen(c)} style={({ pressed }) => pressed && { transform: [{ translateY: -4 }] }} accessibilityRole="button" accessibilityLabel={label(c)}>
                <EnvelopeFront look={c.look} to={c.recipientLabel} sentAt={c.sentAt} outside={c.outside} stamp={c.front} width={width} />
              </Pressable>
            ))}
          </View>
          <View style={styles.board} />
          <View style={styles.row}>
            {row.map((c) => (
              <Text key={c.id} style={[styles.name, { width }]} aria-hidden>{label(c)}</Text>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const label = (c: BoxEntry) => (c.direction === 'sent' ? `To ${c.recipientLabel}` : `From ${c.senderName}`);

const styles = StyleSheet.create({
  shelf: { marginHorizontal: -24, gap: 20 },
  row: { flexDirection: 'row', gap: 22, paddingHorizontal: 24, zIndex: 1 },
  board: { height: 13, marginTop: -4, backgroundColor: colors.wood, borderBottomWidth: 3, borderBottomColor: '#9C6C40' },
  name: { fontFamily: fonts.uiMedium, fontSize: 16, color: '#5F564E', paddingTop: 10 },
});
