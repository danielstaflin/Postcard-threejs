import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ImageRef, StoryBlock, VideoRef } from '@/data/types';
import { videoLength } from '@/lib/videoLength';
import { inks, papers, storyTypes, type LetterLook } from '@/theme/letterLook';
import { FrontCaption } from './FrontCaption';
import { PaperLines } from './PaperLines';
import { VideoStill } from './VideoStill';
import { colors, radius } from '@/theme/tokens';


type Props = {
  front: ImageRef;
  story: StoryBlock[];
  look: LetterLook;
  from?: string;
  to?: string;
  onPhoto?: (image: ImageRef, label: string) => void;
  onVideo?: (video: VideoRef) => void;
};

/** The back of the card: one straight scroll of photos and words on the chosen paper. */
export function StoryScroll({ front, story, look, from, to, onPhoto, onVideo }: Props) {
  const paper = papers[look.paper];
  const ink = paper.dark ? inks[look.ink].onNight : inks[look.ink].color;
  const type = storyTypes[look.storyType] ?? storyTypes.serif;
  const font = type.font;

  // Screen readers get "Photo 2 of 5": we can't know what's in it, but they can keep their place.
  const all = story.flatMap((b) => (b.kind === 'photo' ? [b.image] : b.kind === 'photoPair' ? [b.left, b.right] : []));
  const nameOf = (image: ImageRef) => (all.length > 1 ? `Photo ${all.indexOf(image) + 1} of ${all.length}` : 'Photo');

  const photo = (image: ImageRef, key: string, style?: object, caption?: boolean) => (
    <Pressable
      key={key}
      onPress={() => onPhoto?.(image, nameOf(image))}
      accessibilityRole="imagebutton"
      accessibilityLabel={`${nameOf(image)}. Opens full screen`}
      style={[styles.photoWrap, style]}>
      <Image source={{ uri: image.uri }} style={[styles.photo, { aspectRatio: image.width / image.height || 4 / 3 }]} contentFit="cover" />
      {caption && <FrontCaption from={from ?? ''} to={to ?? ''} />}
    </Pressable>
  );

  return (
    <View style={[styles.paper, { backgroundColor: paper.color }]}>
      <PaperLines paper={look.paper} ink={ink} />
      {story.map((b, i) => {
        switch (b.kind) {
          case 'text':
            return (
              <Text key={i} style={[styles.words, { color: ink, fontFamily: font, fontSize: type.size, lineHeight: Math.round(type.size * 1.4) }]}>
                {b.text}
              </Text>
            );
          case 'handwriting':
            // The ink was lifted off the paper; it's drawn in the chosen ink colour.
            return (
              <Image
                key={i}
                source={{ uri: b.image.uri }}
                tintColor={ink}
                style={{ width: '100%', aspectRatio: b.image.width / b.image.height || 2 }}
                contentFit="contain"
                accessible
                accessibilityRole="image"
                accessibilityLabel="Handwritten note"
              />
            );
          case 'photo':
            return photo(b.image, `p${i}`);
          case 'video':
            return (
              <Pressable key={i} onPress={() => onVideo?.(b.video)} accessibilityRole="button" accessibilityLabel={`Play the video, ${videoLength(b.video.seconds)}`}>
                <VideoStill video={b.video} />
              </Pressable>
            );
          case 'photoPair':
            return (
              <View key={i} style={styles.pair}>
                {photo(b.left, `l${i}`, styles.half)}
                {photo(b.right, `r${i}`, styles.half)}
              </View>
            );
        }
      })}
      {from ? <Text style={[styles.sign, { color: ink, fontFamily: font }]}>{from}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { borderRadius: radius.lg, padding: 16, gap: 16, borderWidth: 1, borderColor: colors.line },
  photoWrap: { borderRadius: radius.sm, overflow: 'hidden' },
  photo: { width: '100%', backgroundColor: colors.bg2 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  words: { fontSize: 22, lineHeight: 31, paddingHorizontal: 4 },
  sign: { fontSize: 20, textAlign: 'right', paddingHorizontal: 4, opacity: 0.9 },
});
