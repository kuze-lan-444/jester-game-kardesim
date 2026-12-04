'use strict';
// lib/roles-panel.js — /rollerim: botun verdiği rolleri kapat / aç (rol sende kalır, sadece görünmez olur)
const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { economy } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { cfg } = require('../services/config');
const levelRoles = require('../services/levelroles');
const T = require('./role-toggle');

const SRC = { color: '🎨 Renk', market: '🎭 Market', level: '📈 Seviye', event: '❄️ Etkinlik', gather: '⛏️ Madencilik/Odunculuk', other: '🏷️ Diğer' };
const EVENT_KEYS = ['event.d1_role_blue', 'event.d1_role_white', 'event.d3_role', 'event.d7_role'];
const GATHER_KEYS = ['mining.role_id', 'wood.role_id'];
const isRoleMsg = (cid) => typeof cid === 'string' && cid.startsWith('rr:');

// Seviye rolleri: oyuncular bunlara karışamaz (kapatılamaz, listede görünmez)
const levelIds = (g) => { try { return new Set(levelRoles.list(g).map(r => String(r.roleId))); } catch { return new Set(); } };

// Botun yönettiği roller: market, renk, seviye, etkinlik ve madencilik/odunculuk rolleri
async function botRoles(g) {
  const map = new Map(), add = (id, src) => { if (/^\d{15,22}$/.test(String(id || '')) && !map.has(String(id))) map.set(String(id), src); };
  try { for (const r of (await economy.get(`/market/color-roles?guildId=${g}`)).roles) add(r.role_id, 'color'); } catch { /* yok say */ }
  try { for (const r of (await economy.get(`/market/roles?guildId=${g}`)).roles) add(r.role_id, 'market'); } catch { /* yok say */ }
  EVENT_KEYS.forEach(k => add(cfg(g, k), 'event'));
  GATHER_KEYS.forEach(k => add(cfg(g, k), 'gather'));
  return map;
}

async function page(i, notice) {
  const g = i.guildId, u = i.user.id;
  const member = await i.guild.members.fetch({ user: u, force: true }).catch(() => i.member);
  const lock = levelIds(g), sources = await botRoles(g);
  for (const id of lock) sources.delete(id);
  const dis = new Map(T.list(g, u).map(r => [r.role_id, r.source]));
  const rows = [];
  for (const [id, src] of sources) {
    const role = i.guild.roles.cache.get(id); if (!role) continue;
    const has = member.roles.cache.has(id), off = dis.has(id);
    if (has && off) T.unmark(g, u, id); // bot tekrar vermiş, kayıt temizlendi
    if (has) rows.push({ id, role, src, active: true }); else if (off) rows.push({ id, role, src, active: false });
  }
  for (const [id, src] of dis) if (!sources.has(id) && !lock.has(id)) { const role = i.guild.roles.cache.get(id); if (role && !member.roles.cache.has(id)) rows.push({ id, role, src: src || 'other', active: false }); }
  rows.sort((a, b) => Number(b.active) - Number(a.active) || a.role.name.localeCompare(b.role.name, 'tr'));
  const line = (x) => `<@&${x.id}> · ${SRC[x.src] || SRC.other}`;
  const act = rows.filter(x => x.active), off = rows.filter(x => !x.active);
  const e = new EmbedBuilder().setColor(0x9B59B6).setTitle('🎭 Rollerim')
    .setDescription(`${notice ? `${notice}\n\n` : ''}Botun sana verdiği rolleri (seviye rolleri hariç) buradan **kapatıp açabilirsin**. Kapattığın rol sende **kayıtlı kalır**, istediğin an tekrar açarsın, yeniden satın almana gerek yok.\n\n` + (rows.length ? '' : '*Botun verdiği bir rolün yok. Marketten ya da etkinliklerden rol alınca burada görünür.*'))
    .setFooter({ text: '🃏 Jester Game · menüden bir rol seç: açıksa kapanır, kapalıysa açılır' });
  if (act.length) e.addFields({ name: `🟢 Aktif (${act.length})`, value: act.map(line).join('\n').slice(0, 1024) });
  if (off.length) e.addFields({ name: `⏸️ Devre dışı (${off.length})`, value: off.map(line).join('\n').slice(0, 1024) });
  const components = rows.length ? [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('rr:toggle').setPlaceholder('🎭 Bir rol seç: aç / kapat...')
    .addOptions(rows.slice(0, 25).map(x => ({ label: x.role.name.slice(0, 100), value: x.id, emoji: x.active ? '🟢' : '⏸️', description: (x.active ? 'Şu an aktif · seçersen KAPANIR' : 'Şu an kapalı · seçersen AÇILIR').slice(0, 100) }))))] : [];
  return { embeds: [e], components };
}

async function handle(i) {
  const g = i.guildId, u = i.user.id;
  try {
    const id = i.values[0], sources = await botRoles(g);
    if (levelIds(g).has(String(id))) return await i.update(await page(i, '🔒 Seviye rolleri yönetim tarafından verilir, kapatılamaz.'));
    const member = await i.guild.members.fetch({ user: u, force: true }).catch(() => i.member);
    const known = sources.has(id) || T.isDisabled(g, u, id);
    if (!known) return await i.update(await page(i, '⚠️ Bu rol botun yönettiği bir rol değil.'));
    const has = member.roles.cache.has(id);
    if (has) { // KAPAT: önce kaydet, sonra rolü al
      T.mark(g, u, id, sources.get(id));
      const ok = await member.roles.remove(id).then(() => true).catch(() => false);
      if (!ok) { T.unmark(g, u, id); return await i.update(await page(i, '⚠️ Rol kapatılamadı. Botun rolü bu rolün **üstünde** olmalı, bir yöneticiye haber ver.')); }
      return await i.update(await page(i, `⏸️ <@&${id}> **devre dışı bırakıldı.** Tekrar açmak için menüden seç.`));
    }
    if (!T.isDisabled(g, u, id)) return await i.update(await page(i, '⚠️ Bu role sahip değilsin.'));
    const ok = await member.roles.add(id).then(() => true).catch(() => false); // AÇ
    if (!ok) return await i.update(await page(i, '⚠️ Rol açılamadı. Botun rolü bu rolün **üstünde** olmalı, bir yöneticiye haber ver.'));
    T.unmark(g, u, id);
    return await i.update(await page(i, `🟢 <@&${id}> **tekrar aktif.**`));
  } catch (err) {
    const payload = { content: friendlyError(err), ephemeral: true };
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
  }
}
module.exports = { isRoleMsg, page, handle };