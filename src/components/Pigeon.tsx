import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme/tokens';

type Props = {
  size?: number;
  /** Bird colour: charcoal on light backgrounds, bone on the dark app icon. */
  body?: string;
  envelope?: string;
};

/** The Postling carrier pigeon with its ochre envelope (approved logo, 2026-12-15). */
export function Pigeon({ size = 40, body = colors.ink, envelope = colors.ochre }: Props) {
  return (
    <View aria-hidden>
    <Svg width={size} height={(size * 86) / 100} viewBox="0 0 100 86">
      <Path d="M44 46 Q36 20 14 6 Q40 10 60 44 Z" fill={body} opacity={0.55} />
      <Path d="M28 52 L6 44 L9 60 L30 58 Z" fill={body} />
      <Ellipse cx={50} cy={53} rx={24} ry={11} fill={body} />
      <Circle cx={76} cy={46} r={9} fill={body} />
      <Path d="M84 43 L93 47 L84 50 Z" fill={colors.ochre} />
      <Path d="M46 50 Q58 14 86 2 Q72 26 66 50 Z" fill={body} />
      <Path d="M52 62 L54 68" stroke={body} strokeWidth={2.5} />
      <Rect x={42} y={67} width={24} height={16} rx={2.5} fill={envelope} />
      <Path d="M43 68 L54 76 L65 68" fill="none" stroke={body} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
    </View>
  );
}
