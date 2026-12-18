import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius } from '@/theme/tokens';

type Option<K extends string> = { key: K; label: string; color?: string; textColor?: string };

/** A row of choices: colour dots when `color` is given, otherwise word chips. */
export function Swatches<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<K>[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              onPress={() => onChange(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              style={[styles.chip, on && styles.chipOn, o.color ? { backgroundColor: o.color } : null]}>
              <Text numberOfLines={1} style={[styles.chipText, o.textColor ? { color: o.textColor } : null]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.mute },
  row: { gap: 8, paddingRight: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { borderColor: colors.ink },
  chipText: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.ink },
});
