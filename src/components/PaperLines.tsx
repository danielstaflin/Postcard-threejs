import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

import { papers, type LetterLook } from '@/theme/letterLook';

/** The print on ruled, squared and dotted paper, laid behind the writing. */
export function PaperLines({ paper, ink, step = 31 }: { paper: LetterLook['paper']; ink: string; step?: number }) {
  const lines = (papers[paper] as { lines?: 'ruled' | 'grid' | 'dots' }).lines;
  if (!lines) return null;
  const id = `p-${paper}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width={step} height={step} patternUnits="userSpaceOnUse">
            {lines === 'dots' ? (
              <Circle cx={step / 2} cy={step / 2} r={1.3} fill={ink} opacity={0.22} />
            ) : (
              <>
                <Line x1={0} y1={step - 0.5} x2={step} y2={step - 0.5} stroke={ink} strokeWidth={1} opacity={0.13} />
                {lines === 'grid' && <Line x1={step - 0.5} y1={0} x2={step - 0.5} y2={step} stroke={ink} strokeWidth={1} opacity={0.1} />}
              </>
            )}
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
