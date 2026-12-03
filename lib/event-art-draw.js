'use strict';
// lib/event-art-draw.js — Kış Takvimi görseli (saf Canvas 2D çizimi; @napi-rs/canvas ve tarayıcıda aynı çalışır)
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function glow(c, x, y, r, col0, col1 = 'rgba(0,0,0,0)') { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col0); g.addColorStop(1, col1); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }

// ── Simgeler (gün başına bir tane) ───────────────────────────────────────
function icon(c, n, cx, cy, s) {
  c.save(); c.translate(cx, cy); c.lineJoin = 'round'; c.lineCap = 'round';
  c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(120,62,8,0.6)'; c.lineWidth = s * 0.07;
  if (n === 1) { // kar tanesi
    c.strokeStyle = '#ffffff'; c.lineWidth = s * 0.13;
    for (let k = 0; k < 6; k++) { c.save(); c.rotate((Math.PI / 3) * k); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s); c.moveTo(0, -s * 0.55); c.lineTo(s * 0.26, -s * 0.8); c.moveTo(0, -s * 0.55); c.lineTo(-s * 0.26, -s * 0.8); c.stroke(); c.restore(); }
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, s * 0.14, 0, Math.PI * 2); c.fill();
  } else if (n === 2) { // elmas
    c.beginPath(); c.moveTo(-s * 0.85, -s * 0.2); c.lineTo(-s * 0.48, -s * 0.72); c.lineTo(s * 0.48, -s * 0.72); c.lineTo(s * 0.85, -s * 0.2); c.lineTo(0, s * 0.9); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-s * 0.85, -s * 0.2); c.lineTo(s * 0.85, -s * 0.2); c.moveTo(-s * 0.3, -s * 0.2); c.lineTo(0, s * 0.9); c.moveTo(s * 0.3, -s * 0.2); c.lineTo(0, s * 0.9); c.moveTo(-s * 0.3, -s * 0.2); c.lineTo(-s * 0.48, -s * 0.72); c.moveTo(s * 0.3, -s * 0.2); c.lineTo(s * 0.48, -s * 0.72); c.stroke();
  } else if (n === 3) { // fotoğraf makinesi
    rr(c, -s * 0.9, -s * 0.5, s * 1.8, s * 1.2, s * 0.2); c.fill(); c.stroke();
    rr(c, -s * 0.35, -s * 0.78, s * 0.7, s * 0.34, s * 0.1); c.fill(); c.stroke();
    c.fillStyle = 'rgba(120,62,8,0.75)'; c.beginPath(); c.arc(0, s * 0.1, s * 0.42, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, s * 0.1, s * 0.26, 0, Math.PI * 2); c.fill();
  } else if (n === 4) { // kalkan
    c.beginPath(); c.moveTo(0, -s * 0.95); c.lineTo(s * 0.82, -s * 0.6); c.quadraticCurveTo(s * 0.82, s * 0.5, 0, s * 0.98); c.quadraticCurveTo(-s * 0.82, s * 0.5, -s * 0.82, -s * 0.6); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(120,62,8,0.55)'; c.lineWidth = s * 0.09; c.beginPath(); c.moveTo(0, -s * 0.6); c.lineTo(0, s * 0.62); c.moveTo(-s * 0.45, -s * 0.12); c.lineTo(s * 0.45, -s * 0.12); c.stroke();
  } else if (n === 5) { // pati
    c.beginPath(); c.ellipse(0, s * 0.35, s * 0.52, s * 0.42, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    [[-0.78, -0.12, 0.2], [-0.28, -0.55, 0.22], [0.28, -0.55, 0.22], [0.78, -0.12, 0.2]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x * s, y * s, s * r, s * r * 1.3, 0, 0, Math.PI * 2); c.fill(); c.stroke(); });
  } else if (n === 6) { // coin yığını
    [[0.5, 0.0], [0.2, -0.0], [-0.1, 0.0]].forEach(([y]) => {});
    for (let k = 2; k >= 0; k--) { const y = s * (0.5 - k * 0.38); c.beginPath(); c.ellipse(0, y, s * 0.82, s * 0.3, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, -s * 0.38, s * 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
  } else { // taç
    c.beginPath(); c.moveTo(-s * 0.9, s * 0.6); c.lineTo(-s * 0.9, -s * 0.5); c.lineTo(-s * 0.45, -s * 0.05); c.lineTo(0, -s * 0.8); c.lineTo(s * 0.45, -s * 0.05); c.lineTo(s * 0.9, -s * 0.5); c.lineTo(s * 0.9, s * 0.6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(120,62,8,0.45)'; rr(c, -s * 0.9, s * 0.38, s * 1.8, s * 0.22, s * 0.06); c.fill();
    c.fillStyle = '#ffffff'; [[-0.9, -0.5], [0, -0.8], [0.9, -0.5]].forEach(([x, y]) => { c.beginPath(); c.arc(x * s, y * s, s * 0.14, 0, Math.PI * 2); c.fill(); c.stroke(); });
  }
  c.restore();
}
function lockIcon(c, cx, cy, s, col) {
  c.save(); c.translate(cx, cy); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = s * 0.18; c.lineCap = 'round';
  c.beginPath(); c.arc(0, -s * 0.15, s * 0.45, Math.PI, 0); c.stroke();
  rr(c, -s * 0.7, -s * 0.15, s * 1.4, s * 1.0, s * 0.18); c.fill(); c.restore();
}
function pine(c, x, base, h, col, snow) {
  c.fillStyle = col; const w = h * 0.34;
  for (let k = 0; k < 3; k++) { const top = base - h + k * h * 0.22, bot = base - h * 0.22 * (2 - k) - h * 0.08, ww = w * (0.55 + k * 0.28); c.beginPath(); c.moveTo(x, top); c.lineTo(x + ww, bot); c.lineTo(x - ww, bot); c.closePath(); c.fill(); }
  c.fillRect(x - w * 0.07, base - h * 0.12, w * 0.14, h * 0.12);
  if (snow) { c.fillStyle = 'rgba(235,247,255,0.55)'; for (let k = 0; k < 3; k++) { const top = base - h + k * h * 0.22; c.beginPath(); c.moveTo(x, top); c.lineTo(x + w * (0.2 + k * 0.1), top + h * 0.1); c.lineTo(x - w * (0.2 + k * 0.1), top + h * 0.1); c.closePath(); c.fill(); } }
}

// ── Tek pencere (gün kutusu) ─────────────────────────────────────────────
function tile(c, F, x, y, w, h, n, state, data) {
  const r = rng(1000 + n * 77), isOpen = state === 'done' || state === 'today';
  // gölge / parıltı
  c.save();
  if (state === 'today') { c.shadowColor = 'rgba(255,214,110,0.95)'; c.shadowBlur = 38; } else { c.shadowColor = 'rgba(2,10,30,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 7; }
  rr(c, x, y, w, h, 16); c.fillStyle = '#7fb2d6'; c.fill(); c.restore();
  // çerçeve
  rr(c, x, y, w, h, 16); c.fillStyle = state === 'today' ? lin(c, x, y, x + w, y + h, [[0, '#fff3c4'], [0.5, '#f4c86a'], [1, '#fff3c4']]) : lin(c, x, y, x + w, y + h, [[0, '#f2fbff'], [0.35, '#8fc0e0'], [0.7, '#e3f4ff'], [1, '#6a9fc6']]); c.fill();
  const pad = 10, ix = x + pad, iy = y + pad, iw = w - pad * 2, ih = h - pad * 2, m = 8, pw = (iw - m) / 2, ph = (ih - m) / 2;
  const panes = [[ix, iy], [ix + pw + m, iy], [ix, iy + ph + m], [ix + pw + m, iy + ph + m]];
  c.save(); rr(c, ix, iy, iw, ih, 9); c.clip();
  if (isOpen) { // içerisi sıcak ışık
    c.fillStyle = state === 'today' ? lin(c, 0, iy, 0, iy + ih, [[0, '#fff6cf'], [0.5, '#ffd36a'], [1, '#f5a23a']]) : lin(c, 0, iy, 0, iy + ih, [[0, '#ffe3a0'], [0.5, '#f7b955'], [1, '#d9822b']]);
    c.fillRect(ix, iy, iw, ih); glow(c, ix + iw / 2, iy + ih / 2, ih * 0.62, 'rgba(255,250,220,0.75)');
    // cam yansıması
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(ix, iy + ih * 0.55); c.lineTo(ix + iw, iy + ih * 0.1); c.lineTo(ix + iw, iy + ih * 0.3); c.lineTo(ix, iy + ih * 0.78); c.closePath(); c.fill();
  } else { // buzlu cam
    panes.forEach(([px, py]) => { c.fillStyle = lin(c, 0, py, 0, py + ph, [[0, '#f0fbff'], [0.55, '#b4def2'], [1, '#86bddb']]); c.fillRect(px, py, pw, ph); });
    panes.forEach(([px, py]) => { // kırağı
      for (let k = 0; k < 46; k++) { const sx = px + r() * pw, sy = py + r() * ph, d = r() * 2.6 + 0.4; c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; c.beginPath(); c.arc(sx, sy, d, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(px + pw / 2, py + 2, pw * 0.62, ph * 0.13, 0, 0, Math.PI * 2); c.fill();
      for (let k = 0; k < 4; k++) { const sx = px + r() * pw; c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(sx, py + ph * 0.06, 9 + r() * 12, 5 + r() * 6, 0, 0, Math.PI * 2); c.fill(); }
    });
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.moveTo(ix, iy + ih * 0.5); c.lineTo(ix + iw, iy); c.lineTo(ix + iw, iy + ih * 0.22); c.lineTo(ix, iy + ih * 0.74); c.closePath(); c.fill();
  }
  c.restore();
  // doğrama (orta haç)
  c.fillStyle = lin(c, ix, 0, ix + iw, 0, [[0, '#4d7ca6'], [0.5, '#8cb8da'], [1, '#4d7ca6']]); c.fillRect(ix + pw, iy, m, ih); c.fillRect(ix, iy + ph, iw, m);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(ix + pw, iy, 2, ih); c.fillRect(ix, iy + ph, iw, 2);
  // içerik
  const cx = x + w / 2, cy = y + h / 2;
  if (isOpen) {
    c.save(); c.shadowColor = 'rgba(120,62,8,0.45)'; c.shadowBlur = 12; c.shadowOffsetY = 4; icon(c, n, cx, cy + 2, w * 0.27); c.restore();
    // gün rozeti
    c.save(); c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 8; c.fillStyle = '#12295a'; c.beginPath(); c.arc(x + 26, y + 26, 21, 0, Math.PI * 2); c.fill(); c.restore();
    c.strokeStyle = state === 'today' ? '#ffd36a' : '#a9d6ee'; c.lineWidth = 3; c.beginPath(); c.arc(x + 26, y + 26, 21, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#ffffff'; c.font = `700 26px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), x + 26, y + 27);
    if (state === 'done') { // onay işareti
      c.save(); c.fillStyle = '#2ecc71'; c.beginPath(); c.arc(x + w - 26, y + h - 26, 20, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x + w - 35, y + h - 26); c.lineTo(x + w - 28, y + h - 19); c.lineTo(x + w - 16, y + h - 34); c.stroke(); c.restore();
    }
  } else {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 70px ${F}`;
    c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.fillStyle = 'rgba(88,140,190,0.92)';
    const nx = ix + pw / 2, ny = iy + ph + m + ph / 2 + 2; c.strokeText(String(n), nx, ny); c.fillText(String(n), nx, ny); c.restore();
    if (state === 'locked') lockIcon(c, ix + pw + m + pw / 2, iy + ph + m + ph / 2 + 2, 15, 'rgba(88,140,190,0.8)');
  }
  // alt etiket
  if (state === 'today') {
    rr(c, cx - 56, y + h - 20, 112, 38, 19); c.fillStyle = lin(c, 0, y + h - 20, 0, y + h + 18, [[0, '#ffe08a'], [1, '#f2a93b']]); c.fill();
    c.fillStyle = '#4a2f00'; c.font = `700 22px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BUGÜN', cx, y + h - 0);
  } else if (state === 'next' && data.nextTimer) {
    c.save(); rr(c, cx - 62, y + h - 24, 124, 46, 23); c.fillStyle = '#12295a'; c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = 10; c.fill(); c.restore();
    rr(c, cx - 62, y + h - 24, 124, 46, 23); c.strokeStyle = '#7fd0ff'; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#e8f7ff'; c.font = `700 30px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(data.nextTimer, cx, y + h - 0);
    c.fillStyle = 'rgba(40,80,125,0.85)'; c.font = `700 19px ${F}`; c.fillText('AÇILIYOR', cx, iy + ph / 2 + 4);
  }
}

// ── Ana çizim ────────────────────────────────────────────────────────────
function draw(c, W, H, data, F) {
  F = F || 'sans-serif';
  const r = rng(7);
  // gökyüzü
  c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#07122b'], [0.35, '#10265a'], [0.7, '#1d4577'], [1, '#2e5f93']]); c.fillRect(0, 0, W, H);
  glow(c, 260, 140, 420, 'rgba(84,214,196,0.20)'); glow(c, 900, 70, 380, 'rgba(150,110,255,0.18)'); glow(c, 600, 330, 520, 'rgba(90,160,240,0.14)');
  for (let k = 0; k < 90; k++) { const sx = r() * W, sy = r() * H * 0.5, s = r() * 1.7 + 0.4; c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6})`; c.beginPath(); c.arc(sx, sy, s, 0, Math.PI * 2); c.fill(); }
  // uzak dağlar
  c.fillStyle = 'rgba(14,34,78,0.9)'; c.beginPath(); c.moveTo(0, 300); [[120, 215], [250, 275], [400, 190], [560, 270], [720, 205], [880, 280], [1040, 200], [1200, 265]].forEach(([px, py]) => c.lineTo(px, py)); c.lineTo(W, 330); c.lineTo(0, 330); c.closePath(); c.fill();
  c.fillStyle = 'rgba(205,230,250,0.28)'; [[400, 190], [720, 205], [1040, 200], [120, 215]].forEach(([px, py]) => { c.beginPath(); c.moveTo(px, py); c.lineTo(px + 34, py + 46); c.lineTo(px - 34, py + 46); c.closePath(); c.fill(); });
  // çam ormanı
  for (let k = 0; k < 26; k++) pine(c, 20 + k * 46 + r() * 20, 330, 70 + r() * 60, k % 2 ? '#0c2150' : '#0a1b44', true);
  // yağan kar
  for (let k = 0; k < 85; k++) { const sx = r() * W, sy = r() * H, s = r() * 2.8 + 0.9; c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.55})`; c.beginPath(); c.arc(sx, sy, s, 0, Math.PI * 2); c.fill(); }
  // ışık dizisi
  const cols = ['#ff5a5a', '#ffd35a', '#5ab8ff', '#6ee08a', '#ff8ad8'];
  c.strokeStyle = 'rgba(10,20,40,0.9)'; c.lineWidth = 3; let bi = 0;
  for (let a = 0; a < 4; a++) {
    const x0 = a * 300, x1 = x0 + 300, sag = 34;
    c.beginPath(); c.moveTo(x0, 26); c.quadraticCurveTo((x0 + x1) / 2, 26 + sag * 2, x1, 26); c.stroke();
    for (let k = 1; k <= 4; k++) { const t = k / 5, bx = x0 + 300 * t, by = (1 - t) * (1 - t) * 26 + 2 * (1 - t) * t * (26 + sag * 2) + t * t * 26; const col = cols[bi++ % cols.length]; glow(c, bx, by + 12, 30, col + '66'); c.fillStyle = col; c.beginPath(); c.ellipse(bx, by + 12, 8, 12, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(bx - 2.5, by + 8, 2.8, 0, Math.PI * 2); c.fill(); }
  }
  // başlık
  c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.font = `700 88px ${F}`; c.shadowColor = 'rgba(110,200,255,0.9)'; c.shadowBlur = 26; c.fillStyle = lin(c, 0, 80, 0, 170, [[0, '#ffffff'], [1, '#bfe6ff']]); c.fillText(data.title || 'KIŞ TAKVİMİ', 48, 168);
  c.shadowBlur = 0; c.font = `700 30px ${F}`; c.fillStyle = '#8fd0f5'; c.fillText(data.sub || '7 GÜN · 7 FIRSAT', 52, 214);
  c.font = `400 27px ${F}`; c.fillStyle = 'rgba(225,243,255,0.92)'; c.fillText(data.line || '', 52, 254);
  c.restore();
  // geri sayım kutuları
  if (data.countdown) {
    const parts = data.countdown.parts, bw = parts.length === 3 ? 104 : 118, bh = 112, gap = 34, total = parts.length * bw + (parts.length - 1) * gap, sx = W - 54 - total, sy = 126;
    c.save(); c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = `700 23px ${F}`; c.fillStyle = '#bfe6ff'; c.fillText(data.countdown.label, W - 54, 110); c.restore();
    parts.forEach((p, i) => {
      const bx = sx + i * (bw + gap);
      c.save(); c.shadowColor = 'rgba(2,10,30,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 6; rr(c, bx, sy, bw, bh, 18); c.fillStyle = lin(c, 0, sy, 0, sy + bh, [[0, '#ffffff'], [1, '#d6ebfa']]); c.fill(); c.restore();
      c.fillStyle = 'rgba(18,41,90,0.12)'; c.fillRect(bx + 8, sy + bh / 2 - 1, bw - 16, 2);
      c.fillStyle = '#12295a'; c.font = `700 ${parts.length === 3 ? 70 : 80}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.v, bx + bw / 2, sy + bh / 2 + 4);
      c.fillStyle = '#9fd3f0'; c.font = `700 21px ${F}`; c.textBaseline = 'alphabetic'; c.fillText(p.l, bx + bw / 2, sy + bh + 28);
      if (i < parts.length - 1) { c.fillStyle = '#e8f7ff'; c.beginPath(); c.arc(bx + bw + gap / 2, sy + bh / 2 - 12, 5, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(bx + bw + gap / 2, sy + bh / 2 + 16, 5, 0, Math.PI * 2); c.fill(); }
    });
  }
  // zemin karı
  c.fillStyle = lin(c, 0, 540, 0, H, [[0, '#dcefff'], [1, '#a7cbe6']]); c.beginPath(); c.moveTo(0, 548); c.quadraticCurveTo(300, 530, 600, 546); c.quadraticCurveTo(900, 560, W, 540); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  // pencereler
  const tw = 150, th = 244, gap = 18, total = 7 * tw + 6 * gap, sx = (W - total) / 2, ty = 286;
  for (let n = 1; n <= 7; n++) tile(c, F, sx + (n - 1) * (tw + gap), ty, tw, th, n, data.states[n - 1], data);
  // alt yazı
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 22px ${F}`; c.fillStyle = 'rgba(18,41,90,0.85)'; c.fillText(data.footer || 'HER GÜN 00:00 (TSİ) YENİ BİR FIRSAT', W / 2, 578); c.restore();
}
module.exports = { draw };
