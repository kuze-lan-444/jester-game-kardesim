'use strict';
// lib/event-art.js — Kış Takvimi görselini (animasyonlu GIF) üretir. @napi-rs/canvas yoksa null döner,
// panel otomatik olarak yazılı sürüme geçer (bot bozulmaz).
const path = require('path');
const { draw } = require('./event-art-draw');
const { createEncoder } = require('./gif-encode');

let cv = null, family = null, why = '';
try {
  cv = require('@napi-rs/canvas');
  const dir = path.join(__dirname, '..', 'assets', 'fonts');
  const a = cv.GlobalFonts.registerFromPath(path.join(dir, 'Outfit-Bold.ttf'), 'KisOutfit');
  const b = cv.GlobalFonts.registerFromPath(path.join(dir, 'Outfit-Regular.ttf'), 'KisOutfit');
  if (a || b || (cv.GlobalFonts.families || []).some(f => f.family === 'KisOutfit')) family = 'KisOutfit';
} catch (e) { cv = null; why = String((e && e.message) || e).split('\n')[0]; }
if (!cv) console.warn(`🖼️ Kış takvimi: resimli panel kapalı, yazılı panel kullanılacak (@napi-rs/canvas yüklenemedi: ${why})`);
else if (!family) console.warn('🖼️ Kış takvimi: yazı tipi yüklenemedi, assets/fonts/Outfit-Bold.ttf ve Outfit-Regular.ttf dosyaları repoda olmalı.');
else console.log('🖼️ Kış takvimi: resimli panel hazır.');

const W = 1000, H = 640, FRAMES = 24, DELAY_CS = 7; // 24 kare x 70 ms = kesintisiz döngü
const tick = () => new Promise(r => setImmediate(r)); // botu kilitlememek için kareler arasında nefes
let queue = Promise.resolve(); // aynı anda tek çizim

async function build(data) {
  const canvas = cv.createCanvas(W, H), ctx = canvas.getContext('2d');
  const grab = (i) => { ctx.clearRect(0, 0, W, H); draw(ctx, W, H, data, family, i / FRAMES); return Uint8Array.from(ctx.getImageData(0, 0, W, H).data); };
  try {
    const enc = createEncoder(W, H, DELAY_CS), first = grab(0);
    enc.fit([first, grab(8), grab(16)]);
    enc.addFrame(first); await tick();
    for (let i = 1; i < FRAMES; i++) { enc.addFrame(grab(i)); await tick(); }
    return { buffer: enc.finish(), ext: 'gif' };
  } catch (e) { // GIF olmazsa sabit resim
    console.warn('🖼️ Kış takvimi: animasyon üretilemedi, sabit resim kullanılacak →', e && e.message);
    ctx.clearRect(0, 0, W, H); draw(ctx, W, H, data, family, 0);
    return { buffer: canvas.toBuffer('image/png'), ext: 'png' };
  }
}
function render(data) {
  if (!cv || !family) return Promise.resolve(null);
  const job = queue.then(() => build(data));
  queue = job.catch(() => {});
  return job;
}
module.exports = { render, available: () => !!(cv && family) };