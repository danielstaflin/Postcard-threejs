import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ImageRef, StoryBlock, VideoRef } from '@/data/types';
import { inks, papers, storyTypes, type LetterLook } from '@/theme/letterLook';
import { PaperLines } from './PaperLines';
import { VideoStill } from './VideoStill';
import { colors, fonts, radius } from '@/theme/tokens';

export type AddKind = 'words' | 'photos' | 'video' | 'handwriting';

type Props = {
  story: StoryBlock[];
  /** Photos or a video picked but still being prepared: placeholders at this spot. */
  pending?: { at: number; count: number; video?: boolean } | null;
  look: LetterLook;
  senderName: string;
  onChange: (story: StoryBlock[]) => void;
  /** Words are added right here; the rest needs a picker, so the screen handles it. */
  onAdd: (kind: Exclude<AddKind, 'words'>, at: number) => void;
  onPlay: (video: VideoRef) => void;
};

/**
 * The back of the card, edited where it lives: the real paper, ink and type,
 * photos straight, and a small "+" between pieces to add more right there.
 * What you see here is what they'll scroll through.
 */
export function CardBackEditor({ story, pending, look, senderName, onChange, onAdd, onPlay }: Props) {
  const paper = papers[look.paper];
  const ink = paper.dark ? inks[look.ink].onNight : inks[look.ink].color;
  const type = storyTypes[look.storyType] ?? storyTypes.serif;
  const [open, setOpen] = useState<number | null>(story.length === 0 ? 0 : null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  // The piece being arranged: tap a photo to move it, pair it or remove it.
  const [selected, setSelected] = useState<number | null>(null);

  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= story.length) return;
    const next = [...story];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
    setSelected(j);
  };
  // Two full-width photos in a row become a side-by-side pair, and back.
  const pairWithNext = (i: number) => {
    const a = story[i], b = story[i + 1];
    if (a?.kind !== 'photo' || b?.kind !== 'photo') return;
    onChange([...story.slice(0, i), { kind: 'photoPair', left: a.image, right: b.image }, ...story.slice(i + 2)]);
  };
  const split = (i: number) => {
    const p = story[i];
    if (p?.kind !== 'photoPair') return;
    onChange([...story.slice(0, i), { kind: 'photo', image: p.left }, { kind: 'photo', image: p.right }, ...story.slice(i + 1)]);
  };
  const swapPair = (i: number) => {
    const p = story[i];
    if (p?.kind !== 'photoPair') return;
    onChange(story.map((b, j) => (j === i ? { ...p, left: p.right, right: p.left } : b)));
  };

  const add = (kind: AddKind, at: number) => {
    setOpen(null);
    if (kind === 'words') {
      onChange([...story.slice(0, at), { kind: 'text', text: '' }, ...story.slice(at)]);
      setFocusAt(at);
    } else onAdd(kind, at);
  };
  const remove = (i: number) => {
    setSelected(null);
    onChange(story.filter((_, j) => j !== i));
  };
  /** "Photo 2", counting only its own kind, so screen readers can tell them apart. */
  const nameOf = (i: number) => {
    const kind = story[i].kind;
    const n = story.slice(0, i + 1).filter((b) => b.kind === kind).length;
    return `${{ photo: 'Photo', photoPair: 'Photo pair', video: 'Video', handwriting: 'Handwriting', text: 'Words' }[kind]} ${n}`;
  };
  const setText = (i: number, text: string) => onChange(story.map((b, j) => (j === i && b.kind === 'text' ? { ...b, text } : b)));

  const img = (image: ImageRef, style?: object) => (
    <Image source={{ uri: image.uri }} style={[styles.photo, { aspectRatio: image.width / image.height || 4 / 3 }, style]} contentFit="cover" />
  );

  const placeholders = (at: number) =>
    pending && pending.at === at ? (
      <View style={styles.pending}>
        {Array.from({ length: Math.min(pending.count, 3) }, (_, k) => (
          <View key={k} style={styles.pendingBox}>
            <ActivityIndicator color={ink} />
          </View>
        ))}
        <Text style={[styles.pendingText, { color: ink }]}>
          Getting {pending.video ? 'your video' : pending.count === 1 ? 'your photo' : `${pending.count} photos`} ready…
        </Text>
      </View>
    ) : null;

  const inserter = (at: number) => (
    <Inserter key={`add${at}`} open={open === at} onToggle={() => setOpen(open === at ? null : at)} onPick={(k) => add(k, at)} ink={ink} empty={story.length === 0 && !pending} />
  );

  return (
    <View style={[styles.paper, { backgroundColor: paper.color }]}>
      <PaperLines paper={look.paper} ink={ink} />
      {placeholders(0)}
      {inserter(0)}
      {story.map((b, i) => (
        <View key={i}>
          {b.kind === 'text' ? (
            // Not a Pressable: that would hide the field inside it from VoiceOver.
            <View style={styles.block}>
              <TextInput
                value={b.text}
                onChangeText={(t) => setText(i, t)}
                placeholder="Write something…"
                placeholderTextColor={ink + 'B3'}
                style={[styles.words, { color: ink, fontFamily: type.font, fontSize: type.size, lineHeight: Math.round(type.size * 1.4) }]}
                multiline
                autoFocus={focusAt === i}
                onFocus={() => setFocusAt(null)}
                accessibilityLabel="Words on the card"
              />
              <Pressable onPress={() => remove(i)} style={styles.remove} accessibilityRole="button" accessibilityLabel="Remove these words" hitSlop={8}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.bg} strokeWidth={3} strokeLinecap="round">
                  <Path d="M6 6l12 12M18 6L6 18" />
                </Svg>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={[styles.block, selected === i && styles.blockOn]}
              onPress={() => setSelected(selected === i ? null : i)}
              accessibilityRole="button"
              accessibilityLabel={`${nameOf(i)}. Move or remove it`}
              accessibilityState={{ expanded: selected === i }}>
            {b.kind === 'handwriting' ? (
              <Image
                source={{ uri: b.image.uri }}
                tintColor={ink}
                style={{ width: '100%', aspectRatio: b.image.width / b.image.height || 2 }}
                contentFit="contain"
                accessibilityLabel="Your handwriting"
              />
            ) : b.kind === 'video' ? (
              <VideoStill video={b.video} />
            ) : b.kind === 'photoPair' ? (
              <View style={styles.pair}>
                {img(b.left, styles.half)}
                {img(b.right, styles.half)}
              </View>
            ) : (
              img(b.image)
            )}
            </Pressable>
          )}
          {selected === i && (
            <View style={styles.tools}>
              <Tool label="Up" says="Move up" onPress={() => move(i, -1)} disabled={i === 0} />
              <Tool label="Down" says="Move down" onPress={() => move(i, 1)} disabled={i === story.length - 1} />
              {b.kind === 'photoPair' ? (
                <>
                  <Tool label="Swap" onPress={() => swapPair(i)} />
                  <Tool label="Full width" onPress={() => split(i)} />
                </>
              ) : b.kind === 'photo' && story[i + 1]?.kind === 'photo' ? (
                <Tool label="Pair with next" onPress={() => pairWithNext(i)} />
              ) : b.kind === 'video' ? (
                <Tool label="Play" onPress={() => onPlay(b.video)} />
              ) : null}
              <Tool label="Remove" onPress={() => remove(i)} danger />
            </View>
          )}
          {placeholders(i + 1)}
          {inserter(i + 1)}
        </View>
      ))}
      <Text style={[styles.sign, { color: ink, fontFamily: type.font }]}>{senderName.trim() || 'Your name'}</Text>
    </View>
  );
}

/** A quiet "+" that opens into the things you can put on the back. */
function Inserter({ open, onToggle, onPick, ink, empty }: { open: boolean; onToggle: () => void; onPick: (k: AddKind) => void; ink: string; empty: boolean }) {
  if (open || empty) {
    return (
      <View style={styles.menu}>
        {empty && <Text style={[styles.hint, { color: ink }]}>The back tells the story. Start it with</Text>}
        <View style={styles.chips}>
          <Chip label="Words" onPress={() => onPick('words')} />
          <Chip label="Photos" onPress={() => onPick('photos')} />
          <Chip label="Video" onPress={() => onPick('video')} />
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

function Tool({ label, says, onPress, disabled, danger }: { label: string; says?: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.tool, disabled && { opacity: 0.35 }, pressed && { transform: [{ translateY: 1 }] }]}
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      accessibilityState={{ disabled: !!disabled }}>
      <Text style={[styles.toolText, danger && { color: '#F0A27C' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { transform: [{ translateY: 2 }] }]} accessibilityRole="button" accessibilityLabel={`Add ${label.toLowerCase()}`}>
      <Text style={styles.chipText}>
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
  block: { position: 'relative', borderRadius: radius.sm + 4, padding: 0 },
  blockOn: { outlineWidth: 3, outlineColor: colors.ochre, outlineStyle: 'solid', outlineOffset: 3 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', paddingTop: 10 },
  tool: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.ink, justifyContent: 'center' },
  toolText: { fontFamily: fonts.uiSemiBold, fontSize: 14, color: colors.bg },
  pending: { gap: 8, paddingVertical: 8, alignItems: 'center' },
  pendingBox: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: 'rgba(42,38,35,.07)', alignItems: 'center', justifyContent: 'center' },
  pendingText: { fontFamily: fonts.uiMedium, fontSize: 15, opacity: 0.85 },
  photo: { width: '100%', borderRadius: radius.sm, backgroundColor: colors.bg2 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, aspectRatio: 1 },
  // Room on the right so the × never sits over the words.
  words: { fontSize: 22, lineHeight: 31, paddingLeft: 4, paddingRight: 34, paddingVertical: 4, minHeight: 44, textAlignVertical: 'top' },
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
  plus: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', opacity: 0.7 },
  menu: { paddingVertical: 12, gap: 10, alignItems: 'center' },
  hint: { fontFamily: fonts.uiMedium, fontSize: 16, opacity: 0.85 },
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
