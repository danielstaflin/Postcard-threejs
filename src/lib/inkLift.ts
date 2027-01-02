/**
 * Lifts handwriting off a photo of paper: the paper turns transparent and the
 * ink stays, as black with soft edges, so the app can tint it with the chosen
 * ink colour. It runs where there's a canvas (a hidden web view on phones, the
 * page itself on the web), so the function is kept as source text.
 *
 * How: for each block of the photo, the brightest pixels tell how light the
 * paper is there (that evens out shadows and uneven light). A pixel is ink as
 * far as it's darker than its paper. Whatever surrounds the paper is cleared,
 * then it's cropped to the writing.
 *
 * With `colour`, for drawings, whatever is more colourful than the paper counts
 * too (yellow crayon is hardly darker than paper), and it keeps its colours.
 */
export const INK_LIFT_JS = String.raw`
async function liftInk(src, opts) {
  opts = opts || {};
  const maxIn = opts.maxIn || 1600, maxOut = opts.maxOut || 1400;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read the photo')); i.src = src; });
  const k = Math.min(1, maxIn / Math.max(img.width, img.height));
  const W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data;
  const L = new Float32Array(W * H);
  for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];

  // Paper brightness per block: the 90th percentile, then smoothed.
  const B = Math.max(16, Math.round(Math.max(W, H) / 40));
  const bw = Math.ceil(W / B), bh = Math.ceil(H / B);
  const bg = new Float32Array(bw * bh), hist = new Uint32Array(256);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    hist.fill(0); let n = 0;
    for (let y = by * B; y < Math.min(H, by * B + B); y++) for (let x = bx * B; x < Math.min(W, bx * B + B); x++) { hist[L[y * W + x] | 0]++; n++; }
    let want = n * 0.1, v = 255; while (v > 0 && want > 0) { want -= hist[v]; if (want > 0) v--; }
    bg[by * bw + bx] = v;
  }
  const sm = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let s = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = by + dy, xx = bx + dx; if (yy >= 0 && yy < bh && xx >= 0 && xx < bw) { s += bg[yy * bw + xx]; c++; } }
    sm[by * bw + bx] = s / c;
  }
  const paperAt = (x, y) => {
    const fx = Math.min(bw - 1, Math.max(0, x / B - 0.5)), fy = Math.min(bh - 1, Math.max(0, y / B - 0.5));
    const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(bw - 1, x0 + 1), y1 = Math.min(bh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    const a = sm[y0 * bw + x0] * (1 - tx) + sm[y0 * bw + x1] * tx, b = sm[y1 * bw + x0] * (1 - tx) + sm[y1 * bw + x1] * tx;
    return a * (1 - ty) + b * ty;
  };

  // The paper's own tint, so cream paper doesn't count as colour.
  const colourful = (j) => (Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]));
  const tints = [];
  if (opts.colour) for (let i = 0; i < L.length; i += 97) if (L[i] > paperAt(i % W, (i / W) | 0) * 0.95) tints.push(colourful(i * 4));
  const tint = tints.sort((a, b) => a - b)[tints.length >> 1] || 0;

  // Ink strength: how much darker than the paper, eased into a soft edge.
  const lo = opts.lo ?? (opts.colour ? 0.08 : 0.15), hi = opts.hi ?? (opts.colour ? 0.24 : 0.42);
  const A = new Uint8ClampedArray(W * H);
  for (let i = 0; i < A.length; i++) {
    const p = paperAt(i % W, (i / W) | 0);
    if (p < 40) continue; // too dark to be paper
    let s = (p - L[i]) / p;
    if (opts.colour) s = Math.max(s, (colourful(i * 4) - tint) / p);
    let t = (s - lo) / (hi - lo);
    if (t <= 0) continue; if (t > 1) t = 1;
    const a = t * t * (3 - 2 * t);
    if (a >= 0.08) A[i] = a * 255;
  }

  // What's around the paper (a table, a lap) is dark too. Blocks much darker
  // than the paper are not paper; anything dark joined to them or to the
  // photo's edge is cleared, so only writing on the paper is left.
  const sorted = Array.from(bg).sort((a, b) => a - b);
  const paperRef = sorted[Math.floor(sorted.length * 0.75)];
  const q = new Int32Array(W * H); let qh = 0, qt = 0;
  const seen = new Uint8Array(W * H);
  const push = (i) => { if (!seen[i] && A[i]) { seen[i] = 1; q[qt++] = i; } };
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    if (bg[by * bw + bx] >= paperRef * 0.55) continue;
    for (let y = by * B; y < Math.min(H, by * B + B); y++) for (let x = bx * B; x < Math.min(W, bx * B + B); x++) push(y * W + x);
  }
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (qh < qt) {
    const i = q[qh++], x = i % W;
    A[i] = 0;
    if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < W * (H - 1)) push(i + W);
  }

  let x0 = W, y0 = H, x1 = -1, y1 = -1, inked = 0;
  for (let i = 0; i < A.length; i++) {
    if (A[i] < 128) continue;
    const x = i % W, y = (i / W) | 0;
    inked++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (inked < 40) throw new Error('No writing found');

  const pad = Math.round(Math.max(W, H) * 0.03);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const crop = document.createElement('canvas'); crop.width = cw; crop.height = ch;
  const ccx = crop.getContext('2d'); const out = ccx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const o = (y * cw + x) * 4, i = (y + y0) * W + x + x0, a = A[i];
    out.data[o + 3] = a;
    if (!opts.colour || !a) continue;
    // As bright as on white paper, whatever the light was. And the paper comes
    // back out of the soft edges, or every line gets a pale rim.
    const p = paperAt(i % W, (i / W) | 0), k = a / 255;
    for (let c = 0; c < 3; c++) out.data[o + c] = (px[i * 4 + c] * 255 / p - 255 * (1 - k)) / k;
  }
  ccx.putImageData(out, 0, 0);

  const s = Math.min(1, maxOut / Math.max(cw, ch));
  let fin = crop;
  if (s < 1) { fin = document.createElement('canvas'); fin.width = Math.round(cw * s); fin.height = Math.round(ch * s); const f = fin.getContext('2d'); f.imageSmoothingQuality = 'high'; f.drawImage(crop, 0, 0, fin.width, fin.height); }
  return { uri: fin.toDataURL('image/png'), width: fin.width, height: fin.height };
}
`;
