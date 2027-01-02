import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, minTap } from '@/theme/tokens';

/** Something to choose or write, on a sheet of paper that comes up from below. A tap outside it, or Close, puts it away. */
export function Sheet({ title, text, onClose, children, footer, still }: {
  title: string;
  text?: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  /** Nothing scrolls: there's something to draw on or hold. */
  still?: boolean;
}) {
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaProvider>
        <Animated.View entering={FadeIn.duration(180)} style={styles.dim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        </Animated.View>
        <KeyboardAvoidingView style={styles.hold} behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none">
          <Animated.View entering={SlideInDown.duration(260)} style={styles.sheet} accessibilityViewIsModal>
            <SafeAreaView edges={['bottom']} style={{ flexShrink: 1 }}>
              <View style={styles.head}>
                <Text style={styles.title} accessibilityRole="header">{title}</Text>
                <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" hitSlop={6}>
                  <Text style={styles.closeText}>Close</Text>
                </Pressable>
              </View>
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" scrollEnabled={!still}>
                {text ? <Text style={styles.text}>{text}</Text> : null}
                {children}
              </ScrollView>
              {footer ? <View style={styles.foot}>{footer}</View> : null}
            </SafeAreaView>
          </Animated.View>
        </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>
  );
}

/**
 * For what opens over the whole screen after a sheet is put away (the photo
 * library, a question): an iPhone drops it while the sheet is still leaving.
 */
export const afterSheet = (then: () => void) => setTimeout(then, 350);

/** One thing to tap on a sheet. */
export function SheetRow({ label, detail, value, onPress, disabled }: { label: string; detail?: string; value?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.bg2 }, disabled && { opacity: 0.45 }]} accessibilityRole="button" accessibilityState={{ selected: !!value, disabled }}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
    </Pressable>
  );
}

/** Keeps a sheet's last message in view: what went wrong, in the sheet itself rather than over it. */
export function useProblem() {
  const [problem, setProblem] = useState('');
  return [problem ? <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text> : null, setProblem] as const;
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(42,38,35,.45)' },
  hold: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 24, paddingRight: 12, paddingTop: 18 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 26, lineHeight: 32, color: colors.ink, paddingTop: 6 },
  close: { minHeight: minTap, paddingHorizontal: 12, justifyContent: 'center' },
  closeText: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.ink },
  body: { paddingHorizontal: 24, paddingBottom: 16, gap: 16 },
  text: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 24, color: colors.mute },
  foot: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, gap: 8 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 16, backgroundColor: colors.card },
  rowLabel: { fontFamily: fonts.uiSemiBold, fontSize: 17, color: colors.ink },
  rowDetail: { fontFamily: fonts.ui, fontSize: 15, lineHeight: 21, color: colors.mute, marginTop: 2 },
  rowValue: { fontFamily: fonts.uiSemiBold, fontSize: 15, color: colors.rustText },
  problem: { fontFamily: fonts.uiMedium, fontSize: 16, lineHeight: 22, color: colors.rustText },
});
