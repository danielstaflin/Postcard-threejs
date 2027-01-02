import { Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

import { colors, fonts, minTap, radius } from '@/theme/tokens';

type Props = Omit<PressableProps, 'children'> & {
  label: string;
  tone?: 'ink' | 'rust' | 'ghost';
};

/**
 * Flat-press button from the Ochre & rust language. Keep labels short, so
 * they fit one line (Daniel's rule, 2026-12-15). With larger text turned on
 * they wrap between words and the button grows, rather than being cut off.
 */
export function Button({ label, tone = 'ink', disabled, style, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.base,
        styles[tone],
        state.pressed && styles.pressed,
        disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <Text style={[styles.label, tone === 'ink' ? styles.onInk : tone === 'rust' ? styles.onRust : styles.onGhost]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTap + 4,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 4,
  },
  ink: { backgroundColor: colors.ink, borderBottomColor: '#141210' },
  rust: { backgroundColor: colors.rust, borderBottomColor: '#8C3D20' },
  ghost: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1.5, borderBottomWidth: 4 },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  disabled: { opacity: 0.45 },
  label: { fontFamily: fonts.uiSemiBold, fontSize: 17, textAlign: 'center' },
  onInk: { color: colors.bg },
  onRust: { color: colors.rustInk },
  onGhost: { color: colors.ink },
});
