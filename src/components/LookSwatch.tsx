import Svg, { Circle, ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { EnvelopePattern, SealMark } from '@/components/EnvelopePreview';
import { envelopes, inks, papers, seals, storyTypes, type LetterLook } from '@/theme/letterLook';

type Part = 'envelope' | 'pattern' | 'seal' | 'sealMark' | 'paper' | 'ink' | 'storyType';

/**
 * A small picture of one choice in Make it yours, drawn with the rest of the
 * current look so you see what you'd get: an envelope for colours and prints,
 * a wax seal for marks, a corner of paper for paper, ink and letters.
 */
export function LookSwatch({ part, value, look, initial }: { part: Part; value: string; look: LetterLook; initial: string }) {
  const l = { ...look, [part]: value } as LetterLook;
  const e = envelopes[l.envelope];
  const s = seals[l.seal];
  const p = papers[l.paper];
  const ink = p.dark ? inks[l.ink].onNight : inks[l.ink].color;
  const id = `sw-${part}-${value}`;

  if (part === 'envelope' || part === 'pattern') {
    return (
      <Svg width={64} height={64} viewBox="0 0 64 64">
        <Defs>
          <ClipPath id={`${id}-c`}>
            <Rect x="4" y="14" width="56" height="38" rx="5" />
          </ClipPath>
          <EnvelopePattern id={`${id}-p`} pattern={l.pattern ?? 'plain'} color={e.onColor} />
        </Defs>
        <Rect x="4" y="14" width="56" height="38" rx="5" fill={e.base} />
        <Rect x="4" y="14" width="56" height="38" fill={`url(#${id}-p)`} clipPath={`url(#${id}-c)`} />
        <Path d="M4 50 L26 32 M60 50 L38 32" stroke={e.dark} strokeWidth="1.4" fill="none" opacity={0.9} />
        <Path d="M5 16 L32 36 L59 16" fill={e.light} stroke={e.dark} strokeWidth="1" />
        <Circle cx="32" cy="35" r="5.5" fill={s.wax} />
      </Svg>
    );
  }

  if (part === 'seal' || part === 'sealMark') {
    return (
      <Svg width={64} height={64} viewBox="0 0 64 64">
        <Path d="M32 9 C44 8 55 17 55 31 C56 44 46 55 32 55 C18 56 8 45 9 32 C9 19 19 9 32 9 Z" fill={s.shade} />
        <Circle cx="32" cy="31" r="20" fill={s.wax} />
        <Circle cx="32" cy="31" r="15.5" fill="none" stroke={s.shade} strokeWidth="1.2" opacity={0.5} />
        <SealMark mark={l.sealMark} color={s.mark} initial={initial} cx={32} cy={31} size={0.95} />
      </Svg>
    );
  }

  // Paper, ink and letters: a corner of the paper with a sample line.
  const t = storyTypes[l.storyType];
  const lines = (p as { lines?: 'ruled' | 'grid' | 'dots' }).lines;
  return (
    <Svg width={64} height={64} viewBox="0 0 64 64">
      <Rect x="6" y="6" width="52" height="52" rx="6" fill={p.color} stroke="rgba(42,38,35,.12)" strokeWidth="1" />
      {lines && (
        <G opacity={lines === 'dots' ? 0.3 : 0.16}>
          {[16, 26, 36, 46].map((y) =>
            lines === 'dots' ? (
              [16, 26, 36, 46].map((x) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill={ink} />)
            ) : (
              <Path key={y} d={`M6 ${y} H58`} stroke={ink} strokeWidth="1" />
            ),
          )}
          {lines === 'grid' && [16, 26, 36, 46].map((x) => <Path key={x} d={`M${x} 6 V58`} stroke={ink} strokeWidth="1" />)}
        </G>
      )}
      {part !== 'paper' && (
        <SvgText x="32" y={t.size > 24 ? 42 : 40} fontSize={t.size > 24 ? 28 : 21} fontFamily={t.font} fill={ink} textAnchor="middle">
          Aa
        </SvgText>
      )}
    </Svg>
  );
}
