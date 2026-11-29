'use strict';
// lib/craft-panel.js — Demirci / Craft Atölyesi (silah, zırh, malzeme, yumurta ve sandık üretimi)
// Her ürünün gereken malzemeleri ve oyuncunun elindeki miktar görünür; malzeme yeterliyse butonla üretilir.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const { gameCore, economy } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { nf } = require('./ui');
const C = require('../services/mmo-constants');

const M = '/mmo-equipment';
const COLOR = 0xE67E22;
const MATS = [...C.CRAFT_MATERIALS, ...C.ADVANCED_CRAFT_MATERIALS];
const mat = (k) => MATS.find(m => m.key === k) || { key: k, name: k, emoji: '▫️', sellValue: 0 };
const STAT = { attack: 'Saldırı', critical: 'Kritik', magic: 'Büyü', speed: 'Hız', defense: 'Savunma', hp: 'Can', mana: 'Mana' };
const ids = (i) => ({ g: i.guildId, u: i.user.id, q: `guildId=${i.guildId}&userId=${i.user.id}` });

const isCraftId = (cid) => typeof cid === 'string' && cid.startsWith('cf:');
const isEphemeralMsg = (i) => !!(i.message && i.message.flags && (Number(i.message.flags.bitfield) & 64));

async function haveMap(i) {
  const r = await gameCore.get(`${M}/materials?${ids(i).q}`);
  return new Map(r.materials.map(x => [x.key, x.quantity]));
}
const enough = (recipe, have) => Object.entries(recipe).every(([k, q]) => (have.get(k) || 0) >= q);
const needText = (recipe, have) => Object.entries(recipe).map(([k, q]) => {
  const m = mat(k), h = have.get(k) || 0;
  return `${m.emoji} ${m.name} **${nf(h)}/${nf(q)}** ${h >= q ? '✅' : '❌'}`;
}).join(' · ');

const CATS = {
  weapon: { emoji: '⚔️', label: 'Silahlar' },
  armor: { emoji: '🛡️', label: 'Zırhlar' },
  mat: { emoji: '🔮', label: 'Gelişmiş Malzeme' },
  box: { emoji: '🥚', label: 'Yumurta & Sandık Üretimi' },
  inv: { emoji: '🎒', label: 'Malzemelerim' },
  gear: { emoji: '🧰', label: 'Ekipmanlarım' },
};
const catMenu = (current) => new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('cf:cat').setPlaceholder('⚒️ Kategori seç...')
  .addOptions(Object.entries(CATS).map(([k, c]) => ({ label: c.label, value: k, emoji: c.emoji, default: k === current }))));
const embed = (title, desc, color = COLOR) => new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(desc).slice(0, 4000)).setFooter({ text: '🃏 Jester Demirci' });

// ── Ortak panel mesajı ───────────────────────────────────────────────────
function panelMessage() {
  const e = embed('⚒️ Jester Demirci', 'Silah, zırh ve eşya üretimi **tek yerde**. Menüden kategori seç; her ürünün **gereken malzemelerini** ve **elindeki miktarı** görürsün (✅ yeterli, ❌ eksik).\nMalzemen yeterliyse **butona basıp üret**.\n\n⛏️ Malzemeler madencilik panelinde kazarken ve sandıklardan düşer.\nEnvanterin sana özeldir, sonuçları sadece sen görürsün.')
    .addFields({ name: 'Kategoriler', value: Object.values(CATS).map(c => `${c.emoji} ${c.label}`).join('\n') });
  return { embeds: [e], components: [catMenu(null)] };
}

// ── Silah / zırh ─────────────────────────────────────────────────────────
function homePage(kind) {
  const isW = kind === 'w';
  const list = isW ? C.WEAPON_TYPES : C.ARMOR_SLOTS;
  const lines = list.map(t => `${t.emoji} **${t.name}** — ${STAT[t.stat] || t.stat}${!isW && t.tier ? ` · slot sınıfı ${t.tier}` : ''}`).join('\n');
  const tiers = (isW ? C.WEAPON_TIERS : C.ARMOR_TIERS).map(t => `${t.emoji} ${t.name} [${t.grade}]`).join(' › ');
  const e = embed(isW ? '⚔️ Silahlar' : '🛡️ Zırhlar', `Aşağıdaki menüden bir ${isW ? 'silah türü' : 'zırh parçası'} seç, tüm seviyelerin tarifini gör.\n\n**Seviyeler:** ${tiers}\n💰 Deri ve Demir **coin ile satın alınır**, üst seviyeler **malzeme** ister.\n\n${lines}`);
  const sel = new StringSelectMenuBuilder().setCustomId(isW ? 'cf:wsel' : 'cf:asel').setPlaceholder(isW ? '⚔️ Silah türü seç...' : '🛡️ Zırh parçası seç...')
    .addOptions(list.map(t => ({ label: t.name, value: t.key, emoji: t.emoji, description: STAT[t.stat] || t.stat })));
  return { embeds: [e], components: [new ActionRowBuilder().addComponents(sel), catMenu(isW ? 'weapon' : 'armor')] };
}

async function tierPage(i, kind, subKey, notice) {
  const isW = kind === 'w', { q } = ids(i);
  const [have, bal] = await Promise.all([haveMap(i), economy.get(`/balance?${q}`)]);
  const list = isW ? C.WEAPON_TYPES : C.ARMOR_SLOTS;
  const sub = list.find(t => t.key === subKey);
  if (!sub) return homePage(kind);
  const tiers = isW ? C.WEAPON_TIERS : C.ARMOR_TIERS;
  const blocks = [], buttons = [];
  for (const t of tiers) {
    const buy = t.canBuy && t.price > 0;
    const ok = buy ? bal.balance >= t.price : enough(t.craft, have);
    const power = isW ? `⚔️ Güç **${C.getWeaponBattlePower(`${subKey}_${t.key}`, 0)}**` : `🛡️ Savunma **${C.getArmorBattlePower(t.key, 0, subKey)}**`;
    blocks.push(`${t.emoji} **${t.name}** [${t.grade}] — ${power}\n└ ${buy ? `💰 **${nf(t.price)}** coin ${ok ? '✅' : '❌'} *(coin ile satın alınır)*` : needText(t.craft, have)}`);
    buttons.push(new ButtonBuilder().setCustomId(`cf:mk:${kind}:${subKey}:${t.key}`).setLabel(`${t.name} · ${buy ? `${nf(t.price)}🪙` : 'Üret'}`.slice(0, 80))
      .setEmoji(t.emoji).setStyle(ok ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!ok));
  }
  const rows = [];
  for (let n = 0; n < buttons.length; n += 5) rows.push(new ActionRowBuilder().addComponents(...buttons.slice(n, n + 5)));
  rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId(isW ? 'cf:wsel' : 'cf:asel').setPlaceholder(isW ? '⚔️ Başka silah türü...' : '🛡️ Başka zırh parçası...')
    .addOptions(list.map(t => ({ label: t.name, value: t.key, emoji: t.emoji, default: t.key === subKey })))));
  rows.push(catMenu(isW ? 'weapon' : 'armor'));
  const e = embed(`${sub.emoji} ${sub.name}`, `${notice ? `${notice}\n\n` : ''}🏦 Cüzdan: **${nf(bal.balance)}** 🪙 · Hedef stat: **${STAT[sub.stat] || sub.stat}**\n\n${blocks.join('\n\n')}`);
  return { embeds: [e], components: rows };
}

// ── Gelişmiş malzeme / yumurta / sandık üretimi ──────────────────────────
async function matPage(i, notice) {
  const have = await haveMap(i);
  const list = C.ADVANCED_CRAFT_MATERIALS;
  const body = list.map(m => `${m.emoji} **${m.name}** — satış değeri ${nf(m.sellValue)}🪙\n└ ${needText(m.craft, have)}`).join('\n\n');
  const row = new ActionRowBuilder().addComponents(...list.map(m => new ButtonBuilder().setCustomId(`cf:mt:${m.key}`).setLabel(`${m.name} Üret`).setEmoji(m.emoji)
    .setStyle(enough(m.craft, have) ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!enough(m.craft, have))));
  return { embeds: [embed('🔮 Gelişmiş Malzeme', `${notice ? `${notice}\n\n` : ''}Bu malzemeler **+5 ve üzeri ekipman geliştirmede** kullanılır.\n\n${body}`)], components: [row, catMenu('mat')] };
}

async function boxPage(i, notice) {
  const have = await haveMap(i);
  const eggs = C.PET_EGG_TYPES.filter(e => C.CRAFT_EGG_RECIPES[e.key]);
  const chests = C.MMORPG_CHESTS.filter(c => C.CRAFT_SANDIK_RECIPES[c.key]);
  const eg = eggs.map(e => `${e.emoji} **${e.name}**\n└ ${needText(C.CRAFT_EGG_RECIPES[e.key], have)}`).join('\n');
  const ch = chests.map(c => `${c.emoji} **${c.name}**\n└ ${needText(C.CRAFT_SANDIK_RECIPES[c.key], have)}`).join('\n');
  const btn = (id, o, label) => new ButtonBuilder().setCustomId(id).setLabel(label.slice(0, 80)).setEmoji(o.emoji)
    .setStyle(enough(id.startsWith('cf:eg') ? C.CRAFT_EGG_RECIPES[o.key] : C.CRAFT_SANDIK_RECIPES[o.key], have) ? ButtonStyle.Success : ButtonStyle.Secondary)
    .setDisabled(!enough(id.startsWith('cf:eg') ? C.CRAFT_EGG_RECIPES[o.key] : C.CRAFT_SANDIK_RECIPES[o.key], have));
  return { embeds: [embed('🥚 Yumurta & Sandık Üretimi', `${notice ? `${notice}\n\n` : ''}Üretilen yumurta ve sandıklar envanterine eklenir. Çatlatmak için \`/yumurta\`, açmak için \`/sandik\`.\n\n**Yumurtalar**\n${eg}\n\n**Sandıklar**\n${ch}`)],
    components: [new ActionRowBuilder().addComponents(...eggs.map(e => btn(`cf:eg:${e.key}`, e, e.name))), new ActionRowBuilder().addComponents(...chests.map(c => btn(`cf:ch:${c.key}`, c, c.name))), catMenu('box')] };
}

// ── Envanter görünümleri ─────────────────────────────────────────────────
async function invPage(i) {
  const r = await gameCore.get(`${M}/materials?${ids(i).q}`);
  const lines = r.materials.sort((a, b) => (mat(a.key).tier || 0) - (mat(b.key).tier || 0))
    .map(m => `${mat(m.key).emoji} **${mat(m.key).name}** ×${nf(m.quantity)} · ${nf((mat(m.key).sellValue || 0) * m.quantity)}🪙`).join('\n');
  return { embeds: [embed('🎒 Malzemelerim', lines || 'Henüz malzemen yok. Madencilik panelinde kazarken ve sandıklardan malzeme düşer.')], components: [catMenu('inv')] };
}

async function gearPage(i) {
  const { q } = ids(i);
  const [w, a] = await Promise.all([gameCore.get(`${M}/weapons?${q}`), gameCore.get(`${M}/armors?${q}`)]);
  const ws = w.owned.map(x => ({ ...x, p: C.getWeaponBattlePower(x.weapon_key, x.enhancement) })).sort((x, y) => y.p - x.p);
  const as = a.owned.map(x => ({ ...x, p: C.getArmorBattlePower(x.armor_key, x.enhancement, x.slot) })).sort((x, y) => y.p - x.p);
  const wl = ws.slice(0, 12).map((x, n) => `${n === 0 ? '⭐' : '▫️'} #${x.id} ${C.getWeaponName(x.weapon_key)}${x.enhancement ? ` **+${x.enhancement}**` : ''} · ⚔️ ${x.p}`).join('\n') || '*Yok*';
  const al = as.slice(0, 15).map((x, n) => `${n === 0 ? '⭐' : '▫️'} #${x.id} ${C.getArmorName(x.slot, x.armor_key)}${x.enhancement ? ` **+${x.enhancement}**` : ''} · 🛡️ ${x.p}`).join('\n') || '*Yok*';
  const e = embed('🧰 Ekipmanlarım', 'En güçlü ekipmanın savaşta otomatik kullanılır (⭐). Geliştirmek ve parçalamak için ürün **ID**\'sini kullan.')
    .addFields({ name: `⚔️ Silahlar (${ws.length})`, value: wl.slice(0, 1024) }, { name: `🛡️ Zırhlar (${as.length})`, value: al.slice(0, 1024) });
  return { embeds: [e], components: [catMenu('gear')] };
}

async function catPage(i, cat, notice) {
  if (cat === 'weapon') return homePage('w');
  if (cat === 'armor') return homePage('a');
  if (cat === 'mat') return matPage(i, notice);
  if (cat === 'box') return boxPage(i, notice);
  if (cat === 'inv') return invPage(i);
  return gearPage(i);
}

// ── Etkileşim işleyici ──────────────────────────────────────────────────
async function handle(i) {
  const [, act, a, b, c] = i.customId.split(':');
  const { g, u } = ids(i);
  const send = async (page) => (isEphemeralMsg(i) ? i.update(page) : i.reply({ ...page, ephemeral: true }));
  const fail = async (err) => {
    const payload = { content: friendlyError(err), ephemeral: true };
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
  };
  try {
    if (act === 'cat') return await send(await catPage(i, i.values[0]));
    if (act === 'wsel') return await i.update(await tierPage(i, 'w', i.values[0]));
    if (act === 'asel') return await i.update(await tierPage(i, 'a', i.values[0]));

    let notice, back;
    try {
      if (act === 'mk' && a === 'w') {
        const r = await gameCore.post(`${M}/weapons/craft`, { guildId: g, userId: u, weaponType: b, tierKey: c });
        notice = `✅ ${C.getWeaponName(r.weaponKey)} hazır! (ID #${r.id})`; back = () => tierPage(i, 'w', b, notice);
      } else if (act === 'mk' && a === 'a') {
        const r = await gameCore.post(`${M}/armors/craft`, { guildId: g, userId: u, tierKey: c, slotKey: b });
        notice = `✅ ${C.getArmorName(b, c)} hazır! (ID #${r.id})`; back = () => tierPage(i, 'a', b, notice);
      } else if (act === 'mt') {
        const r = await gameCore.post(`${M}/materials/craft`, { guildId: g, userId: u, matKey: a });
        notice = `✅ ${r.material.emoji} **${r.material.name}** üretildi!`; back = () => matPage(i, notice);
      } else if (act === 'eg') {
        const r = await gameCore.post(`${M}/eggs/craft`, { guildId: g, userId: u, eggType: a });
        notice = `✅ ${r.egg.emoji} **${r.egg.name}** üretildi!`; back = () => boxPage(i, notice);
      } else if (act === 'ch') {
        const r = await gameCore.post(`${M}/chests/craft`, { guildId: g, userId: u, chestType: a });
        notice = `✅ ${r.chest.emoji} **${r.chest.name}** üretildi!`; back = () => boxPage(i, notice);
      } else return;
    } catch (err) { return await fail(err); }
    return await i.update(await back());
  } catch (err) { await fail(err); }
}

module.exports = { isCraftId, panelMessage, handle, CATS };
