import { View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect, Circle } from 'react-native-svg';

import { inkHex } from '@/hand/layout';
import { papers, type LetterLook } from '@/theme/letterLook';

/** The print on ruled, squared and dotted paper: a line every 8.6 hundredths of the card. */
export function PaperPrint({ look, width, height }: { look: LetterLook; width: number; height: number }) {
  const lines = (papers[look.paper] as { lines?: 'ruled' | 'grid' | 'dots' }).lines;
  if (!lines) return null;
  const s = (width / 100) * 8.6;
  const ink = inkHex(look);
  const id = `paper-${look.paper}`;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
      <Svg width={width} height={height}>
        <Defs>
          <Pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">
            {lines === 'dots' ? (
              <Circle cx={s / 2} cy={s / 2} r={s * 0.042} fill={ink} opacity={0.24} />
            ) : (
              <Path d={`M0 ${s - 0.5}H${s}${lines === 'grid' ? `M${s - 0.5} 0V${s}` : ''}`} stroke={ink} strokeWidth={1} opacity={0.13} />
            )}
          </Pattern>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
