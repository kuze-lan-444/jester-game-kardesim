'use strict';
// lib/event-panel.js — ❄️ KIŞ TAKVİMİ: 7 gün, her gün yeni bir fırsat. Herkes aynı panelden takip eder.
// Gün sayısı, ödüller ve fiyatlar /setup → "Kış Takvimi" bölümünden ayarlanır. Oyuncu verileri kişiye özeldir.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, AttachmentBuilder } = require('discord.js');
const art = require('./event-art');
const T = require('./role-toggle');
const { get, all, run, tx, ensureGuild } = require('./db');
const { economy } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { nf } = require('./ui');
const { cfg } = require('../services/config');
const { addCoin } = require('../services/economy');
const mmo = require('../services/mmo');
const K = require('../services/pet-constants');
const C = require('../services/mmo-constants');

const DAY_MS = 86400000;
const ICE = 0xA8D8F0, GOLD = 0xF5D76E;
const LINE = '❄️ ─────── ✦ ─────── ❄️';

class Soft extends Error {} // kullanıcıya gösterilecek düz uyarı
const chest = (k) => C.MMORPG_CHESTS.find(c => c.key === k);
const pct = (price, off) => Math.max(0, Math.round(price * (100 - off) / 100));
const roleOk = (v) => /^\d{15,22}$/.test(String(v || ''));

// ── Veritabanı ───────────────────────────────────────────────────────────
function ensureTables() {
  run('CREATE TABLE IF NOT EXISTS event_claims (guild_id TEXT, user_id TEXT, day INTEGER, item_key TEXT, count INTEGER DEFAULT 0, PRIMARY KEY (guild_id, user_id, day, item_key))');
  run('CREATE TABLE IF NOT EXISTS event_panels (guild_id TEXT, channel_id TEXT, message_id TEXT, PRIMARY KEY (guild_id, channel_id, message_id))');
}
const claims = (g, u) => { ensureTables(); const m = new Map(); for (const r of all('SELECT day, item_key, count FROM event_claims WHERE guild_id=? AND user_id=?', g, u)) m.set(`${r.day}:${r.item_key}`, Number(r.count)); return m; };
const bump = (g, u, d, k) => run(`INSERT INTO event_claims (guild_id,user_id,day,item_key,count) VALUES (?,?,?,?,1)
  ON CONFLICT (guild_id,user_id,day,item_key) DO UPDATE SET count=count+1`, g, u, d, k);
const unbump = (g, u, d, k) => run('UPDATE event_claims SET count=MAX(0,count-1) WHERE guild_id=? AND user_id=? AND day=? AND item_key=?', g, u, d, k);
const daysTaken = (m) => new Set([...m].filter(([k, v]) => v > 0).map(([k]) => k.split(':')[0]).filter(d => d !== '7')).size;

// ── Zaman: gün 00:00 (TSİ) başlar ───────────────────────────────────────
function clock(g) {
  const start = Date.parse(`${cfg(g, 'event.start')}T00:00:00+03:00`);
  if (!Number.isFinite(start)) return { status: 'unset' };
  const idx = Math.floor((Date.now() - start) / DAY_MS) + 1;
  const at = (n) => start + (n - 1) * DAY_MS; // n. günün başlangıcı
  if (idx < 1) return { status: 'before', start, at };
  if (idx > 7) return { status: 'ended', start, at };
  return { status: 'active', day: idx, start, at, end: at(idx + 1) };
}
const ts = (ms, f = 'R') => `<t:${Math.floor(ms / 1000)}:${f}>`;

// ── 7 günün içeriği ──────────────────────────────────────────────────────
// price(g): 0 = ücretsiz · limit: kişi başı hak · give: veritabanı ödülü (işlem içinde) · after: Discord rolü (işlemden sonra)
const DAYS = {
  1: { emoji: '❄️', title: 'Buzlu İlk Gün', tag: 'Kışın ilk hediyesi: iki özel renkten **birini** seç, tamamen ücretsiz.', items: [
    { key: 'mavi', group: 'renk', emoji: '🧊', name: 'Buz Mavisi', desc: 'Özel kış renk rolü · Kar Beyazı ile birini seçebilirsin', limit: 1, price: () => 0,
      check: (g) => { if (!roleOk(cfg(g, 'event.d1_role_blue'))) throw new Soft('Buz Mavisi rolü henüz tanımlanmamış, bir yöneticiye haber ver.'); },
      after: async (i, g) => { await i.member.roles.add(cfg(g, 'event.d1_role_blue')); return `🧊 <@&${cfg(g, 'event.d1_role_blue')}> rengi sana verildi!`; } },
    { key: 'beyaz', group: 'renk', emoji: '❄️', name: 'Kar Beyazı', desc: 'Özel kış renk rolü · Buz Mavisi ile birini seçebilirsin', limit: 1, price: () => 0,
      check: (g) => { if (!roleOk(cfg(g, 'event.d1_role_white'))) throw new Soft('Kar Beyazı rolü henüz tanımlanmamış, bir yöneticiye haber ver.'); },
      after: async (i, g) => { await i.member.roles.add(cfg(g, 'event.d1_role_white')); return `❄️ <@&${cfg(g, 'event.d1_role_white')}> rengi sana verildi!`; } },
  ] },
  2: { emoji: '⛏️', title: 'Buz Madeni', tag: 'Madenin derinlerinde gizemli sandıklar buldun.', items: [
    { key: 'altin', emoji: '🥇', name: 'Altın Sandık', desc: 'Ücretsiz, 1 adet', limit: 1, price: () => 0, give: (g, u) => mmo.addChest(g, u, 'altin', 1), notice: '🥇 **Altın Sandık** envanterine eklendi! `/sandik` ile aç.' },
    { key: 'elmas', emoji: '💎', name: 'Elmas Sandık', desc: (g) => `%${cfg(g, 'event.d2_discount')} indirimli, 1 adet`, limit: 1,
      price: (g) => pct(chest('elmas').price, cfg(g, 'event.d2_discount')), give: (g, u) => mmo.addChest(g, u, 'elmas', 1), notice: '💎 **Elmas Sandık** envanterine eklendi! `/sandik` ile aç.' },
  ] },
  3: { emoji: '📸', title: 'Kar Fotoğrafçısı', tag: 'Sohbette fotoğraf ve GIF atma izni, sadece bugün bu fiyata.', items: [
    { key: 'foto', emoji: '🖼️', name: 'Fotoğraf & GIF İzni', desc: 'Kalıcı rol, iade edilmez', limit: 1, price: (g) => cfg(g, 'event.d3_price'),
      check: (g, i) => { if (!roleOk(cfg(g, 'event.d3_role'))) throw new Soft('Rol henüz tanımlanmamış, bir yöneticiye haber ver.'); if (i.member.roles.cache.has(cfg(g, 'event.d3_role')) || T.isDisabled(g, i.user.id, cfg(g, 'event.d3_role'))) throw new Soft('Bu izne zaten sahipsin!'); },
      after: async (i, g) => { await i.member.roles.add(cfg(g, 'event.d3_role')); return `🖼️ <@&${cfg(g, 'event.d3_role')}> rolü verildi, artık fotoğraf ve GIF atabilirsin!`; } },
  ] },
  4: { emoji: '🛡️', title: 'Buz Kalkanı', tag: 'Kış hırsızlara karşı kalkan getirdi.', items: [
    { key: 'kalkan', emoji: '🧊', name: 'Buz Kalkanı', desc: (g) => `Ücretsiz, ${cfg(g, 'market.shield_hours')} saat korur`, limit: 1, price: () => 0, give: (g, u) => shield(g, u), notice: '🧊 **Buz Kalkanı** aktif! Süre boyunca kimse senden `/çal` ile coin çalamaz.' },
    { key: 'kalkan2', art: false, emoji: '🛡️', name: 'Ekstra Kalkan', desc: (g) => `%${cfg(g, 'event.d4_discount')} indirimli, en fazla 2 kez`, limit: 2,
      price: (g) => pct(cfg(g, 'market.shield_price'), cfg(g, 'event.d4_discount')), give: (g, u) => shield(g, u), notice: '🛡️ **Kalkan** süren uzadı!' },
  ] },
  5: { emoji: '🐾', title: 'Kış Evcilleri', tag: 'Sadece bu etkinliğe özel iki pet ve bir hediye sandık.', items: [
    { key: 'sandik', emoji: '⚙️', name: 'Kış Sandığı', desc: 'Ücretsiz, 1 adet (Demir Sandık)', limit: 1, price: () => 0, give: (g, u) => mmo.addChest(g, u, 'demir', 1), notice: '⚙️ **Kış Sandığı** envanterine eklendi! `/sandik` ile aç.' },
    { key: 'sandik2', art: false, emoji: '📦', name: 'Ekstra Kış Sandığı', desc: 'Coin ile, en fazla 10 adet', limit: 10, price: (g) => cfg(g, 'event.d5_chest_price'), give: (g, u) => mmo.addChest(g, u, 'demir', 1), notice: '📦 **Kış Sandığı** envanterine eklendi!' },
    { key: 'pet1', emoji: '🦊', name: 'Kar Tilkisi', desc: '+%15 XP kazancı · sadece bu etkinlikte', limit: 1, price: (g) => cfg(g, 'event.d5_pet1_price'), give: (g, u) => givePet(g, u, 'kar_tilkisi'), notice: '🦊 **Kar Tilkisi** artık senin! `/pet` ile aktif edebilirsin.' },
    { key: 'pet2', emoji: '🐲', name: 'Buz Ejderi', desc: '+%15 Coin kazancı · sadece bu etkinlikte', limit: 1, price: (g) => cfg(g, 'event.d5_pet2_price'), give: (g, u) => givePet(g, u, 'buz_ejderi'), notice: '🐲 **Buz Ejderi** artık senin! `/pet` ile aktif edebilirsin.' },
  ] },
  6: { emoji: '💰', title: 'Altın Yağmuru', tag: 'Gökten altın yağıyor, topla!', items: [
    { key: 'yagmur', emoji: '🪙', name: 'Altın Yağmuru', desc: (g) => `${nf(cfg(g, 'event.d6_coin'))} coin + 1 Kaos Özü`, limit: 1, price: () => 0,
      give: (g, u) => { addCoin(g, u, cfg(g, 'event.d6_coin'), 'event_yagmur'); mmo.addMat(g, u, 'kaos_ozu', 1); }, notice: '💰 Altın yağmuru bereketini getirdi! Coinin ve **Kaos Özü** envanterine eklendi.' },
  ] },
  7: { emoji: '👑', title: 'Büyük Final', tag: 'Kışın sonu: efsaneler bugün belli olur.', items: [
    { key: 'final', emoji: '👑', name: 'Kış Efsanesi', desc: (g) => `Kraliyet Sandığı + ${cfg(g, 'event.d7_min_days')} gün katılana özel rol`, limit: 1, price: () => 0, give: (g, u) => mmo.addChest(g, u, 'kraliyet', 1),
      after: async (i, g, u) => {
        const need = cfg(g, 'event.d7_min_days'), have = daysTaken(claims(g, u));
        let t = '👑 **Kraliyet Sandığı** envanterine eklendi! `/sandik` ile aç.';
        if (have < need) return `${t}\n❄️ **Kış Efsanesi** rolü için en az **${need} gün** fırsat almalıydın (sen ${have} gün aldın).`;
        if (!roleOk(cfg(g, 'event.d7_role'))) return `${t}\n⚠️ Kış Efsanesi rolü henüz tanımlanmamış, bir yöneticiye haber ver.`;
        const ok = await i.member.roles.add(cfg(g, 'event.d7_role')).then(() => true).catch(() => false);
        return ok ? `${t}\n🏆 <@&${cfg(g, 'event.d7_role')}> rolünü kazandın, **Kış Efsanesi** sensin!` : `${t}\n⚠️ Rol verilemedi, bir yöneticiye haber ver.`;
      } },
  ] },
};
// Aynı gruptaki ürünlerden sadece biri alınabilir (örn. 1. gün renklerinden biri)
const LEGACY = { renk: ['renkler'] };
const groupTaken = (dayNo, item, mine) => !!item.group && [...DAYS[dayNo].items.filter(x => x.group === item.group && x.key !== item.key).map(x => x.key), ...(LEGACY[item.group] || [])].some(k => (mine.get(`${dayNo}:${k}`) || 0) > 0);
const itemDesc = (it, g) => (typeof it.desc === 'function' ? it.desc(g) : it.desc);

function shield(g, u) {
  const base = Math.max(Date.now(), Number(get('SELECT expires_at FROM theft_shields WHERE guild_id=? AND user_id=?', g, u)?.expires_at) || 0);
  run(`INSERT INTO theft_shields (guild_id,user_id,expires_at) VALUES (?,?,?) ON CONFLICT (guild_id,user_id) DO UPDATE SET expires_at=excluded.expires_at`, g, u, base + cfg(g, 'market.shield_hours') * 3600 * 1000);
}
function givePet(g, u, key) {
  if (!K.PETS.find(p => p.key === key)) throw new Soft('Bu pet tanımlı değil, bir yöneticiye haber ver.');
  if (get('SELECT 1 AS x FROM pets WHERE guild_id=? AND user_id=? AND pet_key=?', g, u, key)) throw new Soft('Bu pete zaten sahipsin!');
  run('INSERT INTO pets (guild_id,user_id,pet_key,level) VALUES (?,?,?,1)', g, u, key);
  if (!get('SELECT 1 AS x FROM active_pet WHERE guild_id=? AND user_id=?', g, u)) run('INSERT INTO active_pet (guild_id,user_id,pet_key) VALUES (?,?,?)', g, u, key);
}

// ── Satın alma / alma motoru ─────────────────────────────────────────────
async function claimItem(i, dayNo, key) {
  ensureTables();
  const g = i.guildId, u = i.user.id, ck = clock(g);
  if (!cfg(g, 'event.enabled')) throw new Soft('Etkinlik şu an kapalı.');
  if (ck.status !== 'active') throw new Soft(ck.status === 'before' ? 'Etkinlik henüz başlamadı.' : 'Etkinlik sona erdi.');
  if (dayNo > ck.day) throw new Soft(`Bu günün fırsatı ${ts(ck.at(dayNo))} açılacak.`);
  if (dayNo < ck.day && !cfg(g, 'event.late_claim')) throw new Soft('Bu günün fırsatı kaçırıldı, sadece o gün alınabiliyordu.');
  const item = (DAYS[dayNo] || { items: [] }).items.find(x => x.key === key);
  if (!item) throw new Soft('Ürün bulunamadı.');
  if (groupTaken(dayNo, item, claims(g, u))) throw new Soft('Bu günün seçeneklerinden birini zaten seçtin, ikisini birden alamazsın.');
  if (item.check) await item.check(g, i);
  const price = item.price(g);
  ensureGuild(g);
  tx(() => {
    const mine = claims(g, u);
    if ((mine.get(`${dayNo}:${key}`) || 0) >= item.limit) throw new Soft('Bu fırsatı zaten kullandın.');
    if (groupTaken(dayNo, item, mine)) throw new Soft('Bu günün seçeneklerinden birini zaten seçtin, ikisini birden alamazsın.');
    if (price > 0) addCoin(g, u, -price, `event_${key}`);
    if (item.give) item.give(g, u);
    bump(g, u, dayNo, key);
  });
  if (!item.after) return item.notice || '✅ Alındı!';
  try { return (await item.after(i, g, u)) || item.notice || '✅ Alındı!'; }
  catch (e) { // Discord rolü verilemediyse işlemi geri al
    if (!item.give) { if (price > 0) addCoin(g, u, price, `event_${key}_iade`); unbump(g, u, dayNo, key); }
    throw new Soft('Rol verilemedi (botun rolü, verilecek rolün üstünde olmalı). Bir yöneticiye haber ver.');
  }
}

// ── Görünümler ───────────────────────────────────────────────────────────
function dayLine(g, ck, n) {
  const d = DAYS[n];
  if (ck.status === 'ended' || (ck.status === 'active' && n < ck.day)) return `✅ **Gün ${n}** · ${d.emoji} ${d.title}`;
  if (ck.status === 'active' && n === ck.day) return `🎁 **Gün ${n}** · ${d.emoji} ${d.title} **· şimdi açık!**`;
  if (ck.status === 'active' && n === ck.day + 1) return `🔒 **Gün ${n}** · ??? · ${ts(ck.at(n))} açılır`;
  return `🔒 **Gün ${n}** · ???`;
}
function panelEmbed(g) {
  const ck = clock(g), on = cfg(g, 'event.enabled');
  let head;
  if (!on || ck.status === 'unset') head = '🌙 Kış etkinliği şu an **kapalı**. Çok yakında!';
  else if (ck.status === 'before') head = `✨ Etkinlik ${ts(ck.start)} başlıyor!\n${ts(ck.start, 'F')}`;
  else if (ck.status === 'ended') head = '🎉 Kış etkinliği sona erdi. Katılan herkese teşekkürler!';
  else head = `🎁 **Bugünün fırsatı açık!**\n${DAYS[ck.day].emoji} **${DAYS[ck.day].title}** — ${DAYS[ck.day].tag}\n\n⏳ Kapanışa: ${ts(ck.end)}`;
  const list = [1, 2, 3, 4, 5, 6, 7].map(n => dayLine(g, on ? ck : { status: 'before' }, n)).join('\n');
  return new EmbedBuilder().setColor(ck.status === 'active' && ck.day === 7 ? GOLD : ICE).setTitle('❄️ Kış Takvimi ❄️')
    .setDescription(`${head}\n\n${LINE}\n${list}\n${LINE}\n\nHer gün **00:00'da** yeni bir fırsat açılır, kaçırma! Butona bas, bugünün fırsatı sana özel açılır.`)
    .setFooter({ text: '❄️ Jester Kış Takvimi · saatler TSİ' });
}
function panelMessage(g) {
  const ck = clock(g), live = cfg(g, 'event.enabled') && ck.status === 'active';
  const days = [1, 2, 3, 4, 5, 6, 7].filter(n => live && (n <= ck.day));
  const rows = [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ev:today').setLabel('Bugünün Fırsatı').setEmoji('🎁').setStyle(ButtonStyle.Primary).setDisabled(!live),
    new ButtonBuilder().setCustomId('ev:cal').setLabel('Takvimim').setEmoji('📅').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('ev:help').setLabel('Nasıl Çalışır?').setEmoji('📖').setStyle(ButtonStyle.Secondary))];
  if (days.length > 1) rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ev:day').setPlaceholder('📆 Açılmış bir günü gör...')
    .addOptions(days.map(n => ({ label: `Gün ${n} · ${DAYS[n].title}`, value: String(n), emoji: DAYS[n].emoji })))));
  return { embeds: [panelEmbed(g)], components: rows };
}

// ── Görsel panel (resimli) ───────────────────────────────────────────────
const two = (n) => String(Math.max(0, n)).padStart(2, '0');
function artData(g) {
  const ck = clock(g), on = cfg(g, 'event.enabled');
  const base = { title: 'KIŞ TAKVİMİ', sub: '7 GÜN · 7 FIRSAT', footer: 'HER GÜN 00:00 (TSİ) YENİ BİR FIRSAT', nextTimer: null, countdown: null };
  if (!on || ck.status === 'unset') return { ...base, line: 'Çok yakında!', states: Array(7).fill('locked'), cardTitle: 'ÇOK YAKINDA', cardText: 'Her gün yeni bir sürpriz: ücretsiz sandıklar, özel petler ve roller seni bekliyor.', items: [] };
  if (ck.status === 'before') {
    const ms = Math.max(0, ck.start - Date.now());
    return { ...base, line: 'Çok yakında başlıyor!', states: Array(7).fill('locked'), cardTitle: 'ÇOK YAKINDA', cardText: 'Her gün yeni bir sürpriz: ücretsiz sandıklar, özel petler ve roller seni bekliyor.', items: [],
      countdown: { label: 'BAŞLAMASINA KALAN SÜRE', parts: [{ v: two(Math.floor(ms / DAY_MS)), l: 'GÜN' }, { v: two(Math.floor((ms % DAY_MS) / 3600000)), l: 'SA' }, { v: two(Math.floor((ms % 3600000) / 60000)), l: 'DK' }] } };
  }
  if (ck.status === 'ended') return { ...base, line: 'Etkinlik sona erdi, teşekkürler!', states: Array(7).fill('done'), cardTitle: 'TEŞEKKÜRLER', cardText: 'Kış takvimi sona erdi. Bir sonrakinde görüşmek üzere!', items: [] };
  const ms = Math.max(0, ck.end - Date.now()), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  const dd = DAYS[ck.day], upper = (x) => String(x).toLocaleUpperCase('tr-TR');
  return { ...base, line: `Gün ${ck.day} · ${dd.title}`, cardTitle: `GÜN ${ck.day} · ${upper(dd.title)}`, cardText: dd.tag,
    items: dd.items.filter(it => it.art !== false).map(it => ({ name: it.name, free: it.price(g) <= 0, price: it.price(g) > 0 ? `${nf(it.price(g))} coin` : 'ÜCRETSİZ' })), states: [1, 2, 3, 4, 5, 6, 7].map(n => (n < ck.day ? 'done' : n === ck.day ? 'today' : n === ck.day + 1 ? 'next' : 'locked')),
    nextTimer: ck.day < 7 ? `${two(h)}:${two(m)}` : null, countdown: { label: ck.day === 7 ? 'FİNALE KALAN SÜRE' : 'KAPANIŞA KALAN SÜRE', parts: [{ v: two(h), l: 'SA' }, { v: two(m), l: 'DK' }] } };
}
function caption(g) {
  const ck = clock(g), on = cfg(g, 'event.enabled');
  if (!on || ck.status === 'unset') return '🌙 Kış etkinliği şu an **kapalı**. Çok yakında!';
  if (ck.status === 'before') return `✨ Etkinlik ${ts(ck.start)} başlıyor!`;
  if (ck.status === 'ended') return '🎉 Kış etkinliği sona erdi. Katılan herkese teşekkürler!';
  const d = DAYS[ck.day];
  return `🎁 **Bugünün fırsatı açık!** ${d.emoji} **${d.title}**\n*${d.tag}*\n\n⏳ Kapanışa ${ts(ck.end)}${ck.day < 7 ? ` · 🔒 Yarının fırsatı ${ts(ck.at(ck.day + 1), 'R')} açılır` : ''}`;
}
// Resimli panel; resim çizilemezse (kütüphane yoksa) yazılı panele döner
async function panelMessageAsync(g) {
  const text = panelMessage(g);
  let buf = null;
  try { buf = await art.render(artData(g)); } catch { buf = null; }
  if (!buf) return text;
  const file = `kis-takvimi.${buf.ext}`;
  const e = new EmbedBuilder().setColor(ICE).setDescription(caption(g)).setImage(`attachment://${file}`).setFooter({ text: '❄️ Jester Kış Takvimi · saatler TSİ' });
  return { embeds: [e], components: text.components, files: [new AttachmentBuilder(buf.buffer, { name: file })] };
}

const back = () => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('ev:today').setLabel('Bugünün Fırsatı').setEmoji('🎁').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('ev:cal').setLabel('Takvimim').setEmoji('📅').setStyle(ButtonStyle.Secondary));

async function dayPage(i, n, notice) {
  const g = i.guildId, u = i.user.id, ck = clock(g), d = DAYS[n];
  const mine = claims(g, u);
  const bal = await economy.get(`/balance?guildId=${g}&userId=${u}`).then(r => r.balance).catch(() => 0);
  const open = ck.status === 'active' && n === ck.day, late = ck.status === 'active' && n < ck.day && cfg(g, 'event.late_claim');
  const blocks = d.items.map(it => {
    const used = mine.get(`${n}:${it.key}`) || 0, price = it.price(g);
    const other = groupTaken(n, it, mine);
    const state = used >= it.limit ? '✅ Seçtin' : other ? '🚫 Diğer rengi seçtin' : (open || late) ? (price > bal ? '❌ Coinin yetmiyor' : '🔓 Hazır') : ck.status === 'active' && n < ck.day ? '⌛ Kaçırıldı' : '🔒 Kilitli';
    return `${it.emoji} **${it.name}** — ${price > 0 ? `**${nf(price)}** 🪙` : '**Ücretsiz**'}\n└ ${itemDesc(it, g)}\n└ ${it.limit > 1 ? `Hak: ${used}/${it.limit} · ` : ''}${state}`;
  }).join('\n\n');
  const e = new EmbedBuilder().setColor(n === 7 ? GOLD : ICE).setTitle(`${d.emoji} Gün ${n} — ${d.title}`)
    .setDescription(`${notice ? `${notice}\n\n` : ''}*${d.tag}*\n${open ? `⏳ Kapanışa: ${ts(ck.end)}\n` : ''}\n${LINE}\n\n${blocks}\n\n${LINE}\n💰 Bakiyen: **${nf(bal)}** 🪙`)
    .setFooter({ text: '❄️ Jester Kış Takvimi' });
  const btns = d.items.map(it => {
    const used = mine.get(`${n}:${it.key}`) || 0, price = it.price(g);
    return new ButtonBuilder().setCustomId(`ev:claim:${n}:${it.key}`).setLabel(price > 0 ? `${it.name} · ${nf(price)}🪙` : `${it.name} · Al`).setEmoji(it.emoji)
      .setStyle(price > 0 ? ButtonStyle.Primary : ButtonStyle.Success).setDisabled(used >= it.limit || groupTaken(n, it, mine) || !(open || late) || (price > bal));
  });
  const rows = []; for (let x = 0; x < btns.length; x += 3) rows.push(new ActionRowBuilder().addComponents(...btns.slice(x, x + 3)));
  rows.push(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ev:cal').setLabel('Takvimim').setEmoji('📅').setStyle(ButtonStyle.Secondary)));
  return { embeds: [e], components: rows };
}

function calPage(i) {
  const g = i.guildId, u = i.user.id, ck = clock(g), mine = claims(g, u);
  const taken = (n) => [...mine].some(([k, v]) => v > 0 && k.startsWith(`${n}:`));
  const lines = [1, 2, 3, 4, 5, 6, 7].map(n => {
    const d = DAYS[n], got = taken(n);
    if (ck.status === 'active' && n > ck.day) return `🔒 **Gün ${n}** · ??? ${n === ck.day + 1 ? `· ${ts(ck.at(n))} açılır` : ''}`;
    if (ck.status === 'before') return `🔒 **Gün ${n}** · ???`;
    return `${got ? '✅' : (ck.status === 'active' && n === ck.day) ? '🎁' : '⌛'} **Gün ${n}** · ${d.emoji} ${d.title}${got ? '' : (ck.status === 'active' && n === ck.day) ? ' · **bugün, almadın!**' : ' · kaçırıldı'}`;
  }).join('\n');
  const need = cfg(g, 'event.d7_min_days'), have = daysTaken(mine);
  const e = new EmbedBuilder().setColor(ICE).setTitle('📅 Takvimim').setDescription(`${lines}\n\n${LINE}\n🏆 **Kış Efsanesi** için: **${Math.min(have, need)}/${need}** gün\n${have >= need ? '✨ Şartı tamamladın, final gününü bekle!' : 'Her gün bir fırsat al, final günü efsane ol.'}`)
    .setFooter({ text: '❄️ Jester Kış Takvimi' });
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ev:today').setLabel('Bugünün Fırsatı').setEmoji('🎁').setStyle(ButtonStyle.Primary).setDisabled(ck.status !== 'active'));
  return { embeds: [e], components: [row] };
}

function helpPage() {
  const e = new EmbedBuilder().setColor(ICE).setTitle('📖 Nasıl Çalışır?').setDescription([
    '❄️ Etkinlik **7 gün** sürer. Her gün **00:00 (TSİ)** itibarıyla yeni bir fırsat açılır.',
    '🎁 **Bugünün Fırsatı** butonuna bas: o günün ödülleri sana özel açılır. Ücretsiz olanları **Al**, coinli olanları satın al.',
    '🔒 Gelecek günler gizlidir, sürpriz!',
    '⌛ Bir günün fırsatı genelde **sadece o gün** alınabilir. Kaçırırsan bir daha gelmez.',
    '🏆 **Kış Efsanesi** rolü için en az birkaç gün fırsat alıp final gününde (7. gün) rolü kapabilirsin, Takvimim\'den ilerlemeni gör.',
    '🧾 Coinle alınan roller ve ürünler **iade edilmez**.',
    '', 'Coin, envanter ve petlerin sadece sana aittir. Bol şans! ✨'].join('\n')).setFooter({ text: '❄️ Jester Kış Takvimi' });
  return { embeds: [e], components: [back()] };
}

// ── Etkileşim ────────────────────────────────────────────────────────────
const isEventId = (cid) => typeof cid === 'string' && cid.startsWith('ev:');
const isEphemeralMsg = (i) => !!(i.message && i.message.flags && (Number(i.message.flags.bitfield) & 64));

async function handle(i) {
  const [, act, a, b] = i.customId.split(':');
  const g = i.guildId;
  const send = (page) => (isEphemeralMsg(i) ? i.update(page) : i.reply({ ...page, ephemeral: true }));
  try {
    ensureTables();
    const ck = clock(g), on = cfg(g, 'event.enabled');
    if (act === 'help') return await send(helpPage());
    if (act === 'cal') return await send(calPage(i));
    if (act === 'today' || act === 'day') {
      if (!on || ck.status !== 'active') return await i.reply({ content: !on ? '🌙 Kış etkinliği şu an kapalı.' : ck.status === 'before' ? `✨ Etkinlik ${ts(ck.start)} başlıyor!` : '🎉 Kış etkinliği sona erdi.', ephemeral: true });
      const n = act === 'day' ? Number(i.values[0]) : ck.day;
      if (n > ck.day) return await i.reply({ content: `🔒 Bu gün ${ts(ck.at(n))} açılacak!`, ephemeral: true });
      return await send(await dayPage(i, n));
    }
    if (act === 'claim') {
      let notice;
      try { notice = await claimItem(i, Number(a), b); }
      catch (err) { return await i.reply({ content: err instanceof Soft ? `⚠️ ${err.message}` : friendlyError(err), ephemeral: true }); }
      return await i.update(await dayPage(i, Number(a), `✅ ${notice}`));
    }
  } catch (err) {
    const payload = { content: friendlyError(err), ephemeral: true };
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
  }
}

// ── Panel kurma ve otomatik yenileme ─────────────────────────────────────
async function postPanel(channel, g) {
  ensureTables();
  const msg = await channel.send(await panelMessageAsync(g));
  run('INSERT OR IGNORE INTO event_panels (guild_id,channel_id,message_id) VALUES (?,?,?)', g, channel.id, msg.id);
  return msg;
}
const lastSig = new Map();
async function refreshAll(client) {
  ensureTables();
  for (const p of all('SELECT guild_id, channel_id, message_id FROM event_panels')) {
    try {
      const sig = JSON.stringify({ ...artData(p.guild_id), countdown: null, nextTimer: null }) + Math.floor(Date.now() / 300000) + (art.available() ? 'img' : 'txt');
      if (lastSig.get(p.message_id) === sig) continue;
      const ch = await client.channels.fetch(p.channel_id), msg = await ch.messages.fetch(p.message_id);
      const fresh = await panelMessageAsync(p.guild_id);
      await msg.edit(fresh.files ? { ...fresh, attachments: [] } : fresh);
      lastSig.set(p.message_id, sig);
    } catch (e) {
      if (e && (e.code === 10003 || e.code === 10008 || e.code === 50001)) run('DELETE FROM event_panels WHERE guild_id=? AND channel_id=? AND message_id=?', p.guild_id, p.channel_id, p.message_id);
    }
  }
}
let ticker = null;
function ensureTicker(client) {
  if (ticker || !client) return;
  refreshAll(client).catch(() => {});
  ticker = setInterval(() => refreshAll(client).catch(() => {}), 60 * 1000);
  if (ticker.unref) ticker.unref();
}

module.exports = { isEventId, handle, panelMessage, panelMessageAsync, postPanel, ensureTicker, refreshAll };