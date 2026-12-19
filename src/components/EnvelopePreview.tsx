import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { envelopes, inks, papers, seals, storyTypes, type LetterLook } from '@/theme/letterLook';
import { fonts } from '@/theme/tokens';

type Props = {
  look: LetterLook;
  /** For the initial on the seal and the greeting on the letter. */
  senderName: string;
  recipientLabel: string;
  /** Which part is being dressed: the envelope and seal, or the letter inside. */
  focus: 'envelope' | 'letter';
};

/**
 * The letter as it will arrive, redrawn the instant a choice changes, with a
 * little bounce so each pick feels like trying something on.
 */
export function EnvelopePreview({ look, senderName, recipientLabel, focus }: Props) {
  const [pop] = useState(() => new Animated.Value(1));
  const [tilt] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(focus === 'letter' ? 1 : 0));
  const sig = JSON.stringify(look);

  useEffect(() => {
    pop.setValue(0.94);
    tilt.setValue(1);
    Animated.parallel([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
      Animated.spring(tilt, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [sig, pop, tilt]);

  useEffect(() => {
    Animated.timing(lift, { toValue: focus === 'letter' ? 1 : 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [focus, lift]);

  const env = envelopes[look.envelope];
  const seal = seals[look.seal];
  const paper = papers[look.paper];
  const ink = paper.dark ? inks[look.ink].onNight : inks[look.ink].color;
  const storyFont = look.storyType === 'clean' ? storyTypes.clean.font : storyTypes.serif.font;
  const rotate = tilt.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-2.5deg'] });
  // The letter slides up out of the envelope when it's the letter being dressed.
  const letterY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -62] });
  const envY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, 112] });

  return (
    <View style={styles.stage} accessibilityLabel={`Preview: ${env.label} envelope with a ${seal.label.toLowerCase()} seal, ${paper.label.toLowerCase()} paper`}>
      <View style={styles.shadow} />
      <Animated.View style={[styles.layer, styles.letter, { transform: [{ translateY: letterY }, { scale: pop }] }]}>
        <Svg width="78%" height="100%" viewBox="0 0 250 170">
          <Rect x="1" y="1" width="248" height="168" rx="8" fill={paper.color} stroke="rgba(42,38,35,.12)" />
          <SvgText x="20" y="42" fontSize="17" fontFamily={storyFont} fill={ink}>
            {`Dear ${recipientLabel.trim() || 'Grandma'},`}
          </SvgText>
          {[70, 94, 118].map((y, i) => (
            <Rect key={y} x="20" y={y} width={i === 2 ? 120 : 206} height="5" rx="2.5" fill={ink} opacity={0.22} />
          ))}
          <SvgText x="230" y="152" fontSize="15" fontFamily={storyFont} fill={ink} textAnchor="end">
            {senderName.trim() || 'Your name'}
          </SvgText>
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.layer, { transform: [{ translateY: envY }, { scale: pop }, { rotate }] }]}>
        <Svg width="92%" height="100%" viewBox="0 0 300 200">
          <Defs>
            <LinearGradient id="body" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={env.light} />
              <Stop offset="1" stopColor={env.base} />
            </LinearGradient>
            <LinearGradient id="wax" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={seal.wax} />
              <Stop offset="1" stopColor={seal.shade} />
            </LinearGradient>
          </Defs>
          {/* back of the envelope: body, side folds, bottom fold, closed flap */}
          <Rect x="2" y="2" width="296" height="196" rx="10" fill="url(#body)" />
          <Path d="M2 12 L132 112 L2 196 Z" fill={env.dark} opacity={0.22} />
          <Path d="M298 12 L168 112 L298 196 Z" fill={env.dark} opacity={0.22} />
          <Path d="M8 198 L150 96 L292 198 Z" fill={env.light} opacity={0.55} />
          <Path d="M2 6 Q2 2 8 2 L292 2 Q298 2 298 6 L158 118 Q150 124 142 118 Z" fill={env.base} />
          <Path d="M4 6 L150 120 L296 6" fill="none" stroke={env.dark} strokeOpacity={0.35} strokeWidth="1.5" />
          {/* the wax seal where the flap meets */}
          <G>
            <Circle cx="150" cy="116" r="30" fill={seal.shade} opacity={0.35} />
            <Path
              d="M150 84 C166 83 180 92 182 106 C186 118 180 134 166 142 C152 150 134 148 124 138 C114 128 114 110 121 99 C128 89 138 85 150 84 Z"
              fill="url(#wax)"
            />
            <Circle cx="150" cy="115" r="19" fill="none" stroke={seal.shade} strokeOpacity={0.55} strokeWidth="2" />
            <SealMark mark={look.sealMark} color={seal.mark} initial={(senderName.trim()[0] ?? 'P').toUpperCase()} />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}

/** The mark pressed into the wax, centred on (150, 115). */
function SealMark({ mark, color, initial }: { mark: LetterLook['sealMark']; color: string; initial: string }) {
  const o = 0.78;
  switch (mark) {
    case 'initial':
      return (
        <SvgText x="150" y="124" fontSize="24" fontFamily={fonts.serif} fill={color} opacity={o} textAnchor="middle">
          {initial}
        </SvgText>
      );
    case 'time':
      return (
        <SvgText x="150" y="120" fontSize="12" fontFamily={fonts.uiBold} fill={color} opacity={o} textAnchor="middle">
          08:00
        </SvgText>
      );
    case 'sun':
      return (
        <G opacity={o}>
          <Circle cx="150" cy="115" r="6" fill={color} />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return (
              <Path
                key={i}
                d={`M${150 + Math.cos(a) * 9} ${115 + Math.sin(a) * 9} L${150 + Math.cos(a) * 13} ${115 + Math.sin(a) * 13}`}
                stroke={color}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            );
          })}
        </G>
      );
    case 'leaf':
      return (
        <G opacity={o}>
          <Path d="M141 124 C141 110 150 103 161 104 C161 116 154 124 141 124 Z" fill={color} />
          <Path d="M139 127 L153 112" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </G>
      );
    case 'star':
      return (
        <Path
          d="M150 102 L153.5 110.5 L162.5 111 L155.5 117 L158 126 L150 121 L142 126 L144.5 117 L137.5 111 L146.5 110.5 Z"
          fill={color}
          opacity={o}
        />
      );
    case 'wave':
      return (
        <Path
          d="M137 112 q3.25 -5 6.5 0 t6.5 0 t6.5 0 t6.5 0 M137 120 q3.25 -5 6.5 0 t6.5 0 t6.5 0 t6.5 0"
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          opacity={o}
        />
      );
  }
}

const styles = StyleSheet.create({
  stage: { height: 320, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letter: { top: 70, height: 170 },
  layer: { position: 'absolute', left: 0, right: 0, top: 50, height: 200, alignItems: 'center' },
  shadow: { position: 'absolute', bottom: 18, width: '70%', height: 18, borderRadius: 99, backgroundColor: 'rgba(42,38,35,.12)' },
});
