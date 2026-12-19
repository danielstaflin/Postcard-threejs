import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ImageRef, StoryBlock } from '@/data/types';
import { inks, papers, storyTypes, type LetterLook } from '@/theme/letterLook';
import { colors, fonts, radius } from '@/theme/tokens';

export type AddKind = 'words' | 'photos' | 'handwriting';

type Props = {
  story: StoryBlock[];
  look: LetterLook;
  senderName: string;
  onChange: (story: StoryBlock[]) => void;
  /** Words are added right here; photos and handwriting need a picker, so the screen handles them. */
  onAdd: (kind: Exclude<AddKind, 'words'>, at: number) => void;
};

/**
 * The back of the card, edited where it lives: the real paper, ink and type,
 * photos straight, and a small "+" between pieces to add more right there.
 * What you see here is what they'll scroll through.
 */
export function CardBackEditor({ story, look, senderName, onChange, onAdd }: Props) {
  const paper = papers[look.paper];
  const ink = paper.dark ? inks[look.ink].onNight : inks[look.ink].color;
  const type = look.storyType === 'clean' ? storyTypes.clean : storyTypes.serif;
  const [open, setOpen] = useState<number | null>(story.length === 0 ? 0 : null);
  const [focusAt, setFocusAt] = useState<number | null>(null);

  const add = (kind: AddKind, at: number) => {
    setOpen(null);
    if (kind === 'words') {
      onChange([...story.slice(0, at), { kind: 'text', text: '' }, ...story.slice(at)]);
      setFocusAt(at);
    } else onAdd(kind, at);
  };
  const remove = (i: number) => onChange(story.filter((_, j) => j !== i));
  const setText = (i: number, text: string) => onChange(story.map((b, j) => (j === i && b.kind === 'text' ? { ...b, text } : b)));

  const img = (image: ImageRef, style?: object) => (
    <Image source={{ uri: image.uri }} style={[styles.photo, { aspectRatio: image.width / image.height || 4 / 3 }, style]} contentFit="cover" />
  );

  const inserter = (at: number) => (
    <Inserter key={`add${at}`} open={open === at} onToggle={() => setOpen(open === at ? null : at)} onPick={(k) => add(k, at)} ink={ink} empty={story.length === 0} />
  );

  return (
    <View style={[styles.paper, { backgroundColor: paper.color }]}>
      {inserter(0)}
      {story.map((b, i) => (
        <View key={i}>
          <View style={styles.block}>
            {b.kind === 'text' ? (
              <TextInput
                value={b.text}
                onChangeText={(t) => setText(i, t)}
                placeholder="Write something…"
                placeholderTextColor={ink + '66'}
                style={[styles.words, { color: ink, fontFamily: type.font }]}
                multiline
                autoFocus={focusAt === i}
                onFocus={() => setFocusAt(null)}
                accessibilityLabel="Words on the card"
              />
            ) : b.kind === 'handwriting' ? (
              <Image
                source={{ uri: b.image.uri }}
                tintColor={ink}
                style={{ width: '100%', aspectRatio: b.image.width / b.image.height || 2 }}
                contentFit="contain"
                accessibilityLabel="Your handwriting"
              />
            ) : b.kind === 'photoPair' ? (
              <View style={styles.pair}>
                {img(b.left, styles.half)}
                {img(b.right, styles.half)}
              </View>
            ) : (
              img(b.image)
            )}
            <Pressable onPress={() => remove(i)} style={styles.remove} accessibilityRole="button" accessibilityLabel="Remove this from the card" hitSlop={8}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.bg} strokeWidth={3} strokeLinecap="round">
                <Path d="M6 6l12 12M18 6L6 18" />
              </Svg>
            </Pressable>
          </View>
          {inserter(i + 1)}
        </View>
      ))}
      <Text style={[styles.sign, { color: ink, fontFamily: type.font }]}>{senderName.trim() || 'Your name'}</Text>
    </View>
  );
}

/** A quiet "+" that opens into the three things you can put on the back. */
function Inserter({ open, onToggle, onPick, ink, empty }: { open: boolean; onToggle: () => void; onPick: (k: AddKind) => void; ink: string; empty: boolean }) {
  if (open || empty) {
    return (
      <View style={styles.menu}>
        {empty && <Text style={[styles.hint, { color: ink }]}>The back tells the story. Start it with</Text>}
        <View style={styles.chips}>
          <Chip label="Words" onPress={() => onPick('words')} />
          <Chip label="Photos" onPress={() => onPick('photos')} />
          <Chip label="Handwriting" onPress={() => onPick('handwriting')} />
        </View>
      </View>
    );
  }
  return (
    <Pressable onPress={onToggle} style={styles.plusRow} accessibilityRole="button" accessibilityLabel="Add something here" hitSlop={6}>
      <View style={[styles.plusLine, { backgroundColor: ink }]} />
      <View style={[styles.plus, { borderColor: ink }]}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round">
          <Path d="M12 5v14M5 12h14" />
        </Svg>
      </View>
      <View style={[styles.plusLine, { backgroundColor: ink }]} />
    </Pressable>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { transform: [{ translateY: 2 }] }]} accessibilityRole="button" accessibilityLabel={`Add ${label.toLowerCase()}`}>
      <Text style={styles.chipText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  paper: {
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: '#2A2623',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  block: { position: 'relative' },
  photo: { width: '100%', borderRadius: radius.sm, backgroundColor: colors.bg2 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, aspectRatio: 1 },
  words: { fontSize: 22, lineHeight: 31, paddingHorizontal: 4, paddingVertical: 4, minHeight: 44, textAlignVertical: 'top' },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(42,38,35,.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { fontSize: 20, textAlign: 'right', paddingHorizontal: 4, paddingVertical: 8, opacity: 0.9 },
  plusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40 },
  plusLine: { flex: 1, height: 1, opacity: 0.12 },
  plus: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', opacity: 0.45 },
  menu: { paddingVertical: 12, gap: 10, alignItems: 'center' },
  hint: { fontFamily: fonts.uiMedium, fontSize: 16, opacity: 0.7 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  chipText: { fontFamily: fonts.uiSemiBold, fontSize: 16, color: colors.ink },
});
