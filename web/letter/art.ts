import { envelopes, sealMarkPaths, seals, type LetterLook } from '@/theme/letterLook';
import { colors } from '@/theme/tokens';

/** The page's drawings as plain SVG. The app draws the same ones in src/components (Pigeon, Route, EnvelopePreview): change both together. */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function pigeonSvg(size: number, body: string = colors.ink) {
  return `<svg width="${size}" height="${(size * 86) / 100}" viewBox="0 0 100 86" aria-hidden="true">${pigeon(body)}</svg>`;
}
const pigeon = (body: string) =>
  `<path d="M44 46Q36 20 14 6Q40 10 60 44Z" fill="${body}" opacity=".55"/><path d="M28 52L6 44L9 60L30 58Z" fill="${body}"/><ellipse cx="50" cy="53" rx="24" ry="11" fill="${body}"/><circle cx="76" cy="46" r="9" fill="${body}"/><path d="M84 43L93 47L84 50Z" fill="${colors.ochre}"/><path d="M46 50Q58 14 86 2Q72 26 66 50Z" fill="${body}"/><path d="M52 62L54 68" stroke="${body}" stroke-width="2.5"/><rect x="42" y="67" width="24" height="16" rx="2.5" fill="${colors.ochre}"/><path d="M43 68L54 76L65 68" fill="none" stroke="${body}" stroke-width="2" stroke-linejoin="round"/>`;

/** The dove on its route, placed by the share of the wait that has passed; night warms to dawn. */
export function routeSvg(progress: number) {
  const W = 360;
  const H = 300;
  const t = Math.min(1, Math.max(0, progress));
  const p0 = { x: 28, y: H * 0.66 };
  const p2 = { x: W - 28, y: H * 0.66 };
  const p1 = { x: W / 2, y: H * 0.1 };
  const dove = {
    x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t ** 2 * p2.x,
    y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t ** 2 * p2.y,
  };
  const c = { x: (1 - t) * p0.x + t * p1.x, y: (1 - t) * p0.y + t * p1.y };
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="The dove is ${Math.round(t * 100)} percent of the way">
<defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color="#2E3550"/><stop offset=".6" stop-color="#6E6A86"/><stop offset="1" stop-color="${colors.ochre}" stop-opacity="${0.15 + 0.85 * t}"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="#2E3550"/><rect width="${W}" height="${H}" fill="url(#sky)"/>
<circle cx="${W - 46}" cy="${H * 0.5}" r="26" fill="#F4D58A" opacity="${0.25 + 0.6 * t}"/>
<path d="M0 ${H * 0.7}Q${W * 0.25} ${H * 0.58} ${W * 0.5} ${H * 0.68}T${W} ${H * 0.64}V${H}H0Z" fill="#55654A"/>
<path d="M0 ${H * 0.8}Q${W * 0.3} ${H * 0.7} ${W * 0.6} ${H * 0.79}T${W} ${H * 0.76}V${H}H0Z" fill="#6F7F55"/>
<path d="M${W * 0.12} ${H}L${W * 0.3} ${H * 0.78}M${W * 0.52} ${H}L${W * 0.6} ${H * 0.79}M${W * 0.78} ${H}L${W * 0.86} ${H * 0.77}" stroke="#4C5C33" stroke-width="3"/>
<path d="M${p0.x} ${p0.y}Q${p1.x} ${p1.y} ${p2.x} ${p2.y}" stroke="#F3EEE6" stroke-opacity=".55" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round" fill="none"/>
<path d="M${p0.x} ${p0.y}Q${c.x} ${c.y} ${dove.x} ${dove.y}" stroke="#F3EEE6" stroke-width="3" stroke-linecap="round" fill="none"/>
<circle cx="${p0.x}" cy="${p0.y}" r="7" fill="#F3EEE6"/><circle cx="${p2.x}" cy="${p2.y}" r="9" fill="${colors.ochre}" stroke="#F3EEE6" stroke-width="3"/>
<svg x="${dove.x - 30}" y="${dove.y - 34}" width="60" height="51.6" viewBox="0 0 100 86">${pigeon('#F3EEE6')}</svg>
</svg>`;
}

function pattern(kind: NonNullable<LetterLook['pattern']>, color: string) {
  const p = (size: number, inner: string) => `<pattern id="print" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${inner}</pattern>`;
  switch (kind) {
    case 'pinstripe':
      return p(10, `<path d="M5 0V10" stroke="${color}" opacity=".16"/>`);
    case 'dots':
      return p(14, `<g fill="${color}" opacity=".22"><circle cx="3.5" cy="3.5" r="1.6"/><circle cx="10.5" cy="10.5" r="1.6"/></g>`);
    case 'grid':
      return p(16, `<path d="M0 .5H16M.5 0V16" stroke="${color}" opacity=".15"/>`);
    case 'speckle': {
      const at = [[4, 6, 1.1], [17, 3, 0.8], [31, 9, 1.3], [9, 19, 0.9], [24, 22, 1.2], [36, 27, 0.8], [6, 33, 1.3], [19, 36, 0.9], [29, 34, 1]];
      return p(40, `<g fill="${color}" opacity=".3">${at.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`);
    }
    case 'linen':
      return p(6, `<path d="M0 1.5H6M1.5 0V6" stroke="${color}" stroke-width=".7" opacity=".12"/>`);
    default:
      return '';
  }
}

function sealMark(mark: LetterLook['sealMark'], color: string, initial: string) {
  const path = sealMarkPaths[mark];
  if (path) return `<path d="${path}" fill="${color}" opacity=".78" transform="translate(137 102) scale(1.08)"/>`;
  const text = (s: string, y: number, size: number, font: string) =>
    `<text x="150" y="${y}" font-size="${size}" font-family="${font}" fill="${color}" opacity=".78" text-anchor="middle">${esc(s)}</text>`;
  switch (mark) {
    case 'time':
      return text('08:00', 120, 12, 'Figtree_600SemiBold');
    case 'sun': {
      const rays = Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return `M${150 + Math.cos(a) * 9} ${115 + Math.sin(a) * 9}L${150 + Math.cos(a) * 13} ${115 + Math.sin(a) * 13}`;
      }).join('');
      return `<g opacity=".78"><circle cx="150" cy="115" r="6" fill="${color}"/><path d="${rays}" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/></g>`;
    }
    case 'wave':
      return `<path d="M137 112q3.25-5 6.5 0t6.5 0t6.5 0t6.5 0M137 120q3.25-5 6.5 0t6.5 0t6.5 0t6.5 0" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" opacity=".78"/>`;
    default:
      return text(initial, 124, 24, 'YoungSerif_400Regular');
  }
}

/** Plain envelope paper with its print, 300 wide, for the address and a P.S. to be drawn on. */
export function envelopePrint(look: LetterLook, height: number) {
  const env = envelopes[look.envelope];
  const print = pattern(look.pattern ?? 'plain', env.onColor);
  return `<svg viewBox="0 0 300 ${height * 3}" aria-hidden="true">${print ? `<defs>${print}</defs>` : ''}<rect width="300" height="${height * 3}" fill="${env.base}"/>${print ? `<rect width="300" height="${height * 3}" fill="url(#print)"/>` : ''}</svg>`;
}

/** The sealed envelope as the sender dressed it. */
export function envelopeSvg(look: LetterLook, senderName: string) {
  const env = envelopes[look.envelope];
  const seal = seals[look.seal];
  const print = pattern(look.pattern ?? 'plain', env.onColor);
  const initial = (Array.from(senderName.trim())[0] ?? 'P').toUpperCase();
  return `<svg viewBox="0 0 300 200" aria-hidden="true">
<defs><linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${env.light}"/><stop offset="1" stop-color="${env.base}"/></linearGradient>
<linearGradient id="wax" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${seal.wax}"/><stop offset="1" stop-color="${seal.shade}"/></linearGradient>${print}</defs>
<rect x="2" y="2" width="296" height="196" rx="10" fill="url(#body)"/>
<path d="M2 12L132 112L2 196Z" fill="${env.dark}" opacity=".22"/><path d="M298 12L168 112L298 196Z" fill="${env.dark}" opacity=".22"/>
<path d="M8 198L150 96L292 198Z" fill="${env.light}" opacity=".55"/>
<path d="M2 6Q2 2 8 2L292 2Q298 2 298 6L158 118Q150 124 142 118Z" fill="${env.base}"/>
${print ? '<rect x="2" y="2" width="296" height="196" rx="10" fill="url(#print)"/>' : ''}
<path d="M4 6L150 120L296 6" fill="none" stroke="${env.dark}" stroke-opacity=".35" stroke-width="1.5"/>
<circle cx="150" cy="116" r="30" fill="${seal.shade}" opacity=".35"/>
<path d="M150 84C166 83 180 92 182 106C186 118 180 134 166 142C152 150 134 148 124 138C114 128 114 110 121 99C128 89 138 85 150 84Z" fill="url(#wax)"/>
<circle cx="150" cy="115" r="19" fill="none" stroke="${seal.shade}" stroke-opacity=".55" stroke-width="2"/>
${sealMark(look.sealMark, seal.mark, initial)}
</svg>`;
}
