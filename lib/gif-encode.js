'use strict';
// lib/gif-encode.js — bağımlılıksız animasyonlu GIF kodlayıcı (ortak palet, farklı bölge kırpma, sıralı dither)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function buildPalette(samples) { // samples: RGBA dizileri → 255 renk (median cut, 5 bit/kanal histogram)
  const hist = new Uint32Array(32768);
  for (const px of samples) for (let i = 0; i < px.length; i += 4) hist[((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3)]++;
  let colors = [];
  for (let k = 0; k < 32768; k++) if (hist[k]) colors.push({ r: k >> 10, g: (k >> 5) & 31, b: k & 31, n: hist[k] });
  let boxes = [colors];
  const range = (box) => { let r0 = 31, r1 = 0, g0 = 31, g1 = 0, b0 = 31, b1 = 0; for (const c of box) { if (c.r < r0) r0 = c.r; if (c.r > r1) r1 = c.r; if (c.g < g0) g0 = c.g; if (c.g > g1) g1 = c.g; if (c.b < b0) b0 = c.b; if (c.b > b1) b1 = c.b; } return [r1 - r0, g1 - g0, b1 - b0]; };
  while (boxes.length < 255) {
    let bi = -1, best = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; const rg = range(b), score = Math.max(...rg) * Math.sqrt(b.reduce((s, c) => s + c.n, 0)); if (score > best) { best = score; bi = i; } });
    if (bi < 0) break;
    const box = boxes[bi], rg = range(box), ch = rg[0] >= rg[1] && rg[0] >= rg[2] ? 'r' : rg[1] >= rg[2] ? 'g' : 'b';
    box.sort((a, b) => a[ch] - b[ch]);
    const total = box.reduce((s, c) => s + c.n, 0); let acc = 0, cut = 1;
    for (let i = 0; i < box.length - 1; i++) { acc += box[i].n; if (acc >= total / 2) { cut = i + 1; break; } cut = i + 1; }
    boxes.splice(bi, 1, box.slice(0, cut), box.slice(cut));
  }
  const pal = new Uint8Array(256 * 3);
  boxes.forEach((box, i) => { let r = 0, g = 0, b = 0, n = 0; for (const c of box) { r += c.r * c.n; g += c.g * c.n; b += c.b * c.n; n += c.n; } const e = (v) => { const q = Math.round(v / n); return (q << 3) | (q >> 2); }; pal[i * 3] = e(r); pal[i * 3 + 1] = e(g); pal[i * 3 + 2] = e(b); });
  const count = boxes.length;
  const lut = new Uint8Array(32768);
  for (let k = 0; k < 32768; k++) { const r = ((k >> 10) << 3) | 4, g = (((k >> 5) & 31) << 3) | 4, b = ((k & 31) << 3) | 4; let bd = 1e9, bidx = 0; for (let i = 0; i < count; i++) { const dr = r - pal[i * 3], dg = g - pal[i * 3 + 1], db = b - pal[i * 3 + 2], d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11; if (d < bd) { bd = d; bidx = i; } } lut[k] = bidx; }
  return { pal, lut };
}

function lzw(idx, minCode) {
  const clear = 1 << minCode, eoi = clear + 1, out = []; let cur = 0, shift = 0, size = minCode + 1, next = eoi + 1, gen = 1;
  const val = new Int32Array(4096 * 256), ver = new Uint32Array(4096 * 256);
  const emit = (code) => { cur |= code << shift; shift += size; while (shift >= 8) { out.push(cur & 255); cur >>>= 8; shift -= 8; } };
  emit(clear); let prefix = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = prefix * 256 + k;
    if (ver[key] === gen) { prefix = val[key]; continue; }
    emit(prefix);
    if (next === 4096) { emit(clear); next = eoi + 1; size = minCode + 1; gen++; }
    else { if (next >= (1 << size)) size++; val[key] = next++; ver[key] = gen; }
    prefix = k;
  }
  emit(prefix); emit(eoi); if (shift > 0) out.push(cur & 255);
  return out;
}
const le16 = (n) => [n & 255, (n >> 8) & 255];
function blocks(bytes) { const o = []; for (let i = 0; i < bytes.length; i += 255) { const c = bytes.slice(i, i + 255); o.push(c.length, ...c); } o.push(0); return o; }

function createEncoder(w, h, delayCs) {
  let pal = null, lut = null, prev = null; const parts = [];
  const index = (px) => { const o = new Uint8Array(w * h); let p = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) { const t = (BAYER[((y & 3) << 2) | (x & 3)] - 7.5) * 1.0; const r = Math.max(0, Math.min(255, px[p] + t)), g = Math.max(0, Math.min(255, px[p + 1] + t)), b = Math.max(0, Math.min(255, px[p + 2] + t)); o[y * w + x] = lut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)]; } return o; };
  return {
    fit(samples) { ({ pal, lut } = buildPalette(samples)); parts.push([...Buffer.from('GIF89a'), ...le16(w), ...le16(h), 0xF7, 0, 0, ...pal, 0x21, 0xFF, 0x0B, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0]); },
    addFrame(px) {
      const cur = index(px); let x0 = 0, y0 = 0, fw = w, fh = h, body = cur, transp = false;
      if (prev) {
        let minx = w, miny = h, maxx = -1, maxy = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cur[y * w + x] !== prev[y * w + x]) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
        if (maxx < 0) { minx = miny = maxx = maxy = 0; }
        x0 = minx; y0 = miny; fw = maxx - minx + 1; fh = maxy - miny + 1; body = new Uint8Array(fw * fh); transp = true;
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const a = cur[(y0 + y) * w + x0 + x]; body[y * fw + x] = a === prev[(y0 + y) * w + x0 + x] ? 255 : a; }
      }
      prev = cur;
      parts.push([0x21, 0xF9, 4, (1 << 2) | (transp ? 1 : 0), ...le16(delayCs), 255, 0, 0x2C, ...le16(x0), ...le16(y0), ...le16(fw), ...le16(fh), 0, 8, ...blocks(lzw(body, 8))]);
    },
    finish() { parts.push([0x3B]); return Buffer.concat(parts.map(p => Buffer.from(p))); },
  };
}
module.exports = { createEncoder };
