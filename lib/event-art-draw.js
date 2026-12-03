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
function tile(c, F, x, y, w, h, n, state, data, t) {
  t = t || 0; const pulse = 0.5 + 0.5 * Math.sin(Math.PI * 2 * t);
  const r = rng(1000 + n * 77), isOpen = state === 'done' || state === 'today';
  // gölge / parıltı
  c.save();
  if (state === 'today') { c.shadowColor = 'rgba(255,214,110,0.95)'; c.shadowBlur = 26 + 22 * pulse; } else { c.shadowColor = 'rgba(2,10,30,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 7; }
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
    rr(c, cx - 62, y + h - 24, 124, 46, 23); c.strokeStyle = `rgba(127,208,255,${0.55 + 0.45 * pulse})`; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#e8f7ff'; c.font = `700 30px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(data.nextTimer, cx, y + h - 0);
    c.fillStyle = 'rgba(40,80,125,0.85)'; c.font = `700 19px ${F}`; c.fillText('AÇILIYOR', cx, iy + ph / 2 + 4);
  }
}

// ── Ana çizim (t: 0..1 döngü, animasyon için) ─────────────────────────────
const TAU = Math.PI * 2;
function sparkle(c, x, y, r, a, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; c.fillStyle = '#fffbe0'; c.beginPath();
  for (let k = 0; k < 8; k++) { const rad = k % 2 ? r * 0.28 : r, ang = (Math.PI / 4) * k; c.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); }
  c.closePath(); c.fill(); c.restore();
}
function chip(c, F, x, y, text, kind) {
  c.font = `700 21px ${F}`; const w = c.measureText(text).width + 36;
  rr(c, x, y, w, 40, 20); c.fillStyle = kind === 'free' ? 'rgba(46,204,113,0.92)' : 'rgba(255,200,70,0.95)'; c.fill();
  c.fillStyle = kind === 'free' ? '#073b1e' : '#4a3000'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x + 18, y + 21);
  return w;
}
function draw(c, W, H, data, F, t) {
  F = F || 'sans-serif'; t = t || 0;
  const r = rng(7), r2 = rng(99), sw = (m, p) => Math.sin(TAU * (t * m + (p || 0)));
  // gökyüzü + aurora
  c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#06102a'], [0.3, '#0e2358'], [0.62, '#1b4276'], [1, '#2d5f94']]); c.fillRect(0, 0, W, H);
  glow(c, 230 + 50 * sw(1), 150, 380, `rgba(84,214,196,${0.2 + 0.07 * sw(1, 0.25)})`);
  glow(c, 760 - 60 * sw(1), 90, 340, `rgba(160,110,255,${0.18 + 0.07 * sw(1, 0.6)})`);
  glow(c, 500, 300, 460, 'rgba(90,160,240,0.13)');
  // aurora şeritleri
  c.save(); for (let k = 0; k < 3; k++) { const ay = 60 + k * 26 + 10 * sw(1, k / 3); c.beginPath(); c.moveTo(0, ay); for (let x = 0; x <= W; x += 50) c.lineTo(x, ay + 18 * Math.sin(x / 90 + TAU * t + k)); c.lineTo(W, ay + 70); c.lineTo(0, ay + 70); c.closePath(); c.fillStyle = lin(c, 0, ay - 10, 0, ay + 70, [[0, `rgba(${k ? '150,120,255' : '90,240,200'},0.0)`], [0.35, `rgba(${k ? '150,120,255' : '90,240,200'},0.16)`], [1, 'rgba(0,0,0,0)']]); c.fill(); } c.restore();
  // yıldızlar (göz kırpar)
  for (let k = 0; k < 110; k++) { const sx = r() * W, sy = r() * H * 0.45, s = r() * 1.6 + 0.4, m = 1 + Math.floor(r() * 3), ph = r(); c.fillStyle = `rgba(255,255,255,${0.25 + 0.7 * (0.5 + 0.5 * sw(m, ph))})`; c.beginPath(); c.arc(sx, sy, s, 0, TAU); c.fill(); }
  // ay
  glow(c, 560, 78, 90, 'rgba(255,248,215,0.35)'); c.fillStyle = '#fff6d5'; c.beginPath(); c.arc(560, 78, 30, 0, TAU); c.fill(); c.fillStyle = '#0e2358'; c.beginPath(); c.arc(572, 70, 26, 0, TAU); c.fill();
  // dağlar + çamlar
  c.fillStyle = 'rgba(13,32,74,0.95)'; c.beginPath(); c.moveTo(0, 330); [[90, 250], [210, 305], [330, 230], [470, 300], [600, 240], [740, 305], [870, 235], [1000, 290]].forEach(([px, py]) => c.lineTo(px, py)); c.lineTo(W, 360); c.lineTo(0, 360); c.closePath(); c.fill();
  c.fillStyle = 'rgba(205,230,250,0.3)'; [[330, 230], [600, 240], [870, 235], [90, 250]].forEach(([px, py]) => { c.beginPath(); c.moveTo(px, py); c.lineTo(px + 30, py + 42); c.lineTo(px - 30, py + 42); c.closePath(); c.fill(); });
  for (let k = 0; k < 24; k++) pine(c, 14 + k * 43 + r() * 18, 365, 70 + r() * 56, k % 2 ? '#0c2150' : '#0a1b44', true);
  // kulübe (sağda, bacası tüter)
  const kx = 905, ky = 318; c.fillStyle = '#2a1d33'; c.fillRect(kx - 34, ky - 8, 68, 42); c.fillStyle = '#e9f3fb'; c.beginPath(); c.moveTo(kx - 42, ky - 6); c.lineTo(kx, ky - 40); c.lineTo(kx + 42, ky - 6); c.closePath(); c.fill();
  c.fillStyle = '#3a2a2e'; c.fillRect(kx + 14, ky - 38, 11, 20); c.fillStyle = `rgba(255,210,110,${0.8 + 0.2 * sw(2)})`; c.fillRect(kx - 22, ky + 6, 16, 14); glow(c, kx - 14, ky + 13, 36, `rgba(255,200,90,${0.45 + 0.15 * sw(2)})`);
  for (let k = 0; k < 4; k++) { const f = (t + k / 4) % 1; glow(c, kx + 20 + 14 * Math.sin(f * 6 + k), ky - 42 - f * 66, 8 + f * 14, `rgba(235,245,255,${0.55 * (1 - f)})`); }
  // ışık dizisi (nabız atar)
  const cols = ['#ff5a5a', '#ffd35a', '#5ab8ff', '#6ee08a', '#ff8ad8']; c.strokeStyle = 'rgba(10,20,40,0.9)'; c.lineWidth = 3; let bi = 0;
  for (let a = 0; a < 4; a++) {
    const x0 = a * (W / 4), x1 = x0 + W / 4, sag = 30; c.beginPath(); c.moveTo(x0, 22); c.quadraticCurveTo((x0 + x1) / 2, 22 + sag * 2, x1, 22); c.stroke();
    for (let k = 1; k <= 4; k++) { const tt = k / 5, bx = x0 + (W / 4) * tt, by = (1 - tt) * (1 - tt) * 22 + 2 * (1 - tt) * tt * (22 + sag * 2) + tt * tt * 22, col = cols[bi % cols.length], on = 0.55 + 0.45 * sw(1, bi / 16); bi++;
      glow(c, bx, by + 11, 18 + 18 * on, col + (on > 0.75 ? '88' : '44')); c.fillStyle = col; c.globalAlpha = 0.6 + 0.4 * on; c.beginPath(); c.ellipse(bx, by + 11, 7, 11, 0, 0, TAU); c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(bx - 2, by + 7, 2.4, 0, TAU); c.fill(); }
  }
  // başlık (parıltı şeridi gezer)
  c.save(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `700 80px ${F}`; c.shadowColor = 'rgba(110,200,255,0.9)'; c.shadowBlur = 24;
  const sp = t * 1.5 - 0.25, tg = c.createLinearGradient(40, 0, 560, 0); [[0, '#e8f6ff'], [Math.max(0, Math.min(1, sp - 0.12)), '#bfe6ff'], [Math.max(0, Math.min(1, sp)), '#ffffff'], [Math.max(0, Math.min(1, sp + 0.12)), '#bfe6ff'], [1, '#e8f6ff']].sort((a, b) => a[0] - b[0]).forEach(([o, col]) => tg.addColorStop(o, col));
  c.fillStyle = tg; c.fillText(data.title || 'KIŞ TAKVİMİ', 40, 150); c.shadowBlur = 0; c.font = `700 27px ${F}`; c.fillStyle = '#8fd0f5'; c.fillText(data.sub || '7 GÜN · 7 FIRSAT', 44, 190); c.restore();
  // geri sayım kutuları
  if (data.countdown) {
    const parts = data.countdown.parts, bw = parts.length === 3 ? 92 : 104, bh = 100, gap = 30, total = parts.length * bw + (parts.length - 1) * gap, sx = W - 44 - total, sy = 100;
    c.save(); c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = `700 21px ${F}`; c.fillStyle = '#bfe6ff'; c.fillText(data.countdown.label, W - 44, 88); c.restore();
    parts.forEach((p, i) => {
      const bx = sx + i * (bw + gap); c.save(); c.shadowColor = 'rgba(2,10,30,0.55)'; c.shadowBlur = 14; c.shadowOffsetY = 5; rr(c, bx, sy, bw, bh, 16); c.fillStyle = lin(c, 0, sy, 0, sy + bh, [[0, '#ffffff'], [1, '#d6ebfa']]); c.fill(); c.restore();
      c.fillStyle = 'rgba(18,41,90,0.12)'; c.fillRect(bx + 7, sy + bh / 2 - 1, bw - 14, 2);
      c.fillStyle = '#12295a'; c.font = `700 ${parts.length === 3 ? 62 : 72}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.v, bx + bw / 2, sy + bh / 2 + 3);
      c.fillStyle = '#9fd3f0'; c.font = `700 19px ${F}`; c.textBaseline = 'alphabetic'; c.fillText(p.l, bx + bw / 2, sy + bh + 25);
      if (i < parts.length - 1) { c.fillStyle = `rgba(232,247,255,${0.55 + 0.45 * (0.5 + 0.5 * sw(1))})`; c.beginPath(); c.arc(bx + bw + gap / 2, sy + bh / 2 - 11, 4.5, 0, TAU); c.fill(); c.beginPath(); c.arc(bx + bw + gap / 2, sy + bh / 2 + 15, 4.5, 0, TAU); c.fill(); }
    });
  }
  // ödül kartı
  const cx0 = 28, cy0 = 224, cw = W - 56, ch = 128;
  c.save(); c.shadowColor = 'rgba(2,10,30,0.5)'; c.shadowBlur = 18; rr(c, cx0, cy0, cw, ch, 22); c.fillStyle = 'rgba(10,26,64,0.72)'; c.fill(); c.restore();
  rr(c, cx0, cy0, cw, ch, 22); c.strokeStyle = 'rgba(160,215,245,0.55)'; c.lineWidth = 2; c.stroke();
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `700 27px ${F}`; c.fillStyle = '#ffe08a'; c.fillText(data.cardTitle || '', cx0 + 24, cy0 + 40);
  c.font = `400 20px ${F}`; c.fillStyle = 'rgba(215,236,250,0.95)'; c.fillText(data.cardText || '', cx0 + 24, cy0 + 70);
  if (data.items && data.items.length) { let ix = cx0 + 24; c.textBaseline = 'alphabetic'; data.items.slice(0, 4).forEach(it => { c.font = `700 21px ${F}`; const label = `${it.name} · ${it.price}`, wcalc = c.measureText(label).width + 36; if (ix + wcalc > cx0 + cw - 12) return; ix += chip(c, F, ix, cy0 + 82, label, it.free ? 'free' : 'paid') + 10; }); }
  // zemin karı
  c.fillStyle = lin(c, 0, 596, 0, H, [[0, '#dcefff'], [1, '#a7cbe6']]); c.beginPath(); c.moveTo(0, 606); c.quadraticCurveTo(250, 590, 500, 604); c.quadraticCurveTo(750, 618, W, 600); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
  // pencereler
  const tw = 124, th = 236, gp = 14, tot = 7 * tw + 6 * gp, sx0 = (W - tot) / 2, ty = 362, sc = tw / 150;
  for (let n = 1; n <= 7; n++) { c.save(); c.translate(sx0 + (n - 1) * (tw + gp), ty); c.scale(sc, sc); tile(c, F, 0, 0, 150, th / sc, n, data.states[n - 1], data, t); c.restore(); }
  // bugünün etrafında parıltılar
  const ti = data.states.indexOf('today');
  if (ti >= 0) { const bx = sx0 + ti * (tw + gp); [[-8, 30, 0], [tw + 6, 70, 0.33], [-4, 170, 0.66], [tw + 2, 215, 0.15], [tw / 2, -10, 0.5], [tw / 2 + 30, th + 6, 0.8]].forEach(([dx, dy, ph], k) => { const a = 0.5 + 0.5 * Math.sin(TAU * (t * 2 + ph)); sparkle(c, bx + dx, ty + dy, 7 + 7 * a, 0.35 + 0.65 * a, TAU * t * (k % 2 ? 1 : -1) / 2); }); }
  // alt yazı + yağan kar (en önde)
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 20px ${F}`; c.fillStyle = 'rgba(18,41,90,0.88)'; c.fillText(data.footer || 'HER GÜN 00:00 (TSİ) YENİ BİR FIRSAT', W / 2, 620); c.restore();
  for (let k = 0; k < 120; k++) { const x0 = r2() * W, y0 = r2() * H, s = r2() * 2.8 + 0.9, kk = r2() < 0.5 ? 1 : 2, m = 1 + Math.floor(r2() * 2), ph = r2(), amp = 6 + r2() * 14, al = 0.3 + r2() * 0.6;
    const y = (y0 + kk * H * t) % H, x = x0 + amp * Math.sin(TAU * (t * m + ph)); c.fillStyle = `rgba(255,255,255,${al})`; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
}
module.exports = { draw };