'use strict';
// lib/event-art.js — Kış Takvimi görselini PNG'ye çevirir (@napi-rs/canvas varsa).
// Kütüphane ya da yazı tipi yoksa null döner, panel otomatik olarak yazılı sürüme geçer (bot bozulmaz).
const path = require('path');
const { draw } = require('./event-art-draw');

let cv = null, family = null;
try {
  cv = require('@napi-rs/canvas');
  const dir = path.join(__dirname, '..', 'assets', 'fonts');
  const a = cv.GlobalFonts.registerFromPath(path.join(dir, 'Outfit-Bold.ttf'), 'KisOutfit');
  const b = cv.GlobalFonts.registerFromPath(path.join(dir, 'Outfit-Regular.ttf'), 'KisOutfit');
  if (a || b || (cv.GlobalFonts.families || []).some(f => f.family === 'KisOutfit')) family = 'KisOutfit';
} catch { cv = null; }

const W = 1200, H = 600;
async function render(data) {
  if (!cv || !family) return null;
  const canvas = cv.createCanvas(W, H);
  draw(canvas.getContext('2d'), W, H, data, family);
  return canvas.toBuffer('image/png');
}
module.exports = { render, available: () => !!(cv && family) };
