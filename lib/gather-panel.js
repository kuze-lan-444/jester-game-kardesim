'use strict';
// lib/gather-panel.js — Madencilik / Odunculuk ORTAK paneli (sade: 6 buton + Nasıl Oynanır)
// Panel herkese açık tek mesajdır. Butona basan kişinin verisi kullanılır, sonuçlar sadece ona görünür (ephemeral).
// Satın alma işlemleri (işçi, enerji, yemek) panelde değil, "Market" butonunun açtığı özel sayfadadır.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { gameCore, economy } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { card, bar, nf } = require('./ui');
const { cfg } = require('../services/config');
const T = require('./role-toggle');
const { FOODS, RANKS } = require('../services/gather');

const KINDS = {
  mining: { p: 'mining', api: '/mining', act: 'dig', itemsKey: 'ores', invKey: 'ore', title: 'Madencilik Oyunu', emoji: '⛏️', color: 0x7F8C8D,
    send: 'Madene Gönder', tagline: 'Madene işçi gönder, maden çıkar, envanterini sat!', place: 'madene', craftDrops: true },
  wood: { p: 'wood', api: '/woodcutting', act: 'chop', itemsKey: 'logs', invKey: 'wood', title: 'Odunculuk Oyunu', emoji: '🪓', color: 0x27AE60,
    send: 'Ormana Gönder', tagline: 'Ormana işçi gönder, odun kes, envanterini sat!', place: 'ormana', craftDrops: false },
};
const id = (kind, action, extra) => `gp:${kind}:${action}${extra ? ':' + extra : ''}`;
const isPanelId = (cid) => typeof cid === 'string' && cid.startsWith('gp:');
const isEphemeralMsg = (i) => !!(i.message && i.message.flags && (Number(i.message.flags.bitfield) & 64));
const foodPrice = (g, k, f) => Math.round(f.price * cfg(g, `${k.p}.food_pct`) / 100);

// ── Herkese açık panel mesajı ──────────────────────────────────────────────
function panelEmbed(g, kind) {
  const k = KINDS[kind], C = (key) => cfg(g, `${k.p}.${key}`);
  const lines = [
    `**${k.tagline}**`, '',
    '🔒 Tüm oyun verilerin yalnızca sana görünür.',
    `⏱️ **${k.send}:** ${C('cooldown_s')} saniyede bir | Diğer butonlar: bekleme süresi yok.`,
    `⚡ Enerji her **${C('regen_min')} dakikada bir** 1 adet yenilenir.`,
    '💸 İşçi, enerji ve yemek fiyatları **Market** butonunda.',
    k.craftDrops ? '🔧 Madenlerde **craft malzemesi** de düşer, `/craft` içinde kullanılır.' : null,
    C('enabled') ? null : '\n🔒 **Bu sistem şu an yönetici tarafından kapatıldı.**',
  ].filter((x) => x !== null).join('\n');
  return new EmbedBuilder().setColor(k.color).setTitle(`${k.emoji} ${k.title}`).setDescription(lines)
    .addFields(
      { name: `${k.emoji} ${k.send}`, value: `İşçilerini ${k.place} yolla, ${k.p === 'mining' ? 'maden' : 'odun'} çıkar`, inline: true },
      { name: '⚡ Enerji', value: 'Enerji durumunu kontrol et', inline: true },
      { name: '🎒 Envanter', value: `Çıkardığın ${k.p === 'mining' ? 'madenleri' : 'odunları'} gör`, inline: true },
      { name: '💰 Sat', value: 'Tüm envanteri coin\'e çevir', inline: true },
      { name: '🛒 Market', value: 'İşçi, enerji ve yemek satın al', inline: true },
      { name: '📊 Profil', value: `${k.p === 'mining' ? 'Madencilik' : 'Odunculuk'} istatistiklerini gör`, inline: true })
    .setFooter({ text: `Başlangıç enerjisi: ${C('base_energy')} | Rütbeler: ${RANKS.map(([lv, n]) => `${n}(Lv${lv})`).join(' • ')}` });
}

function panelMessage(g, kind) {
  const k = KINDS[kind];
  const btn = (action, label, emoji, style) => new ButtonBuilder().setCustomId(id(kind, action)).setLabel(label).setEmoji(emoji).setStyle(style);
  return { embeds: [panelEmbed(g, kind)], components: [
    new ActionRowBuilder().addComponents(btn('act', k.send, k.emoji, ButtonStyle.Primary), btn('energy', 'Enerji', '⚡', ButtonStyle.Secondary), btn('inv', 'Envanter', '🎒', ButtonStyle.Secondary)),
    new ActionRowBuilder().addComponents(btn('sell', 'Sat', '💰', ButtonStyle.Success), btn('market', 'Market', '🛒', ButtonStyle.Secondary), btn('profile', 'Profil', '📊', ButtonStyle.Secondary)),
    new ActionRowBuilder().addComponents(btn('help', 'Nasıl Oynanır?', '📖', ButtonStyle.Secondary)),
  ] };
}

// Ayar (bekleme/enerji süresi) değiştiyse panel mesajını sessizce güncelle
async function refreshPanel(i, kind) {
  try {
    const old = i.message && i.message.embeds && i.message.embeds[0];
    const fresh = panelEmbed(i.guildId, kind);
    const sig = (desc, foot) => JSON.stringify([desc, foot]);
    if (old && sig(old.description, old.footer && old.footer.text) !== sig(fresh.data.description, fresh.data.footer.text) && !isEphemeralMsg(i)) {
      await i.message.edit(panelMessage(i.guildId, kind));
    }
  } catch { /* yetki yoksa sorun değil */ }
}

// Madencilik/odunculuk seviyesi ayarlanan seviyeye ulaşınca rol ver (/setup → Madencilik/Odunculuk)
async function grantRole(i, kind, level) {
  const k = KINDS[kind], g = i.guildId;
  const need = cfg(g, `${k.p}.role_level`), roleId = String(cfg(g, `${k.p}.role_id`) || '');
  if (!need || !roleId || level < need || !i.member || i.member.roles.cache.has(roleId) || T.isDisabled(g, i.user.id, roleId)) return '';
  const ok = await i.member.roles.add(roleId).then(() => true).catch(() => false);
  return ok ? `\n\n🎖️ **${k.title.replace(' Oyunu', '')} seviyen ${need}'e ulaştı, <@&${roleId}> rolünü kazandın!**` : '';
}

// ── Sayfalar (hepsi sadece basan kişiye görünür) ────────────────────────────
const nav = (kind, ...pairs) => new ActionRowBuilder().addComponents(...pairs.map(([action, label, emoji, style]) =>
  new ButtonBuilder().setCustomId(id(kind, action)).setLabel(label).setEmoji(emoji).setStyle(style || ButtonStyle.Secondary)));

async function shopPage(i, kind, notice) {
  const k = KINDS[kind], g = i.guildId, u = i.user.id, q = `guildId=${g}&userId=${u}`, C = (key) => cfg(g, `${k.p}.${key}`);
  const [s, bal] = await Promise.all([gameCore.get(`${k.api}/status?${q}`), economy.get(`/balance?${q}`)]);
  const coin = bal.balance, missing = s.maxEnergy - s.energy, fillCost = missing * C('fill_cost');
  const tier = Math.round((s.maxEnergy - C('base_energy')) / C('energy_per_tier'));
  const foods = Object.entries(FOODS);
  const desc = [
    notice ? `${notice}\n` : null,
    '👷 **İşçi Satın Al**',
    s.nextWorkerPrice === null ? `En üst seviyedesin: **${s.workers}** işçi (en fazla ${C('max_workers')})` : `Fiyat: **${nf(s.nextWorkerPrice)} coin** | Mevcut: **${s.workers}** işçi (en fazla ${C('max_workers')})`,
    '',
    `⚡ **Enerji Doldur** — ${nf(C('fill_cost'))} coin/enerji (tam doldurur)`,
    `Mevcut: ${s.energy}/${s.maxEnergy} | Eksik: ${missing} enerji = **${nf(fillCost)} coin**`,
    '',
    `🔋 **Enerji Kapasitesi** — ${s.nextCapPrice === null ? 'en üst seviye' : `${nf(s.nextCapPrice)} coin`} / +${C('energy_per_tier')} max enerji`,
    `Mevcut max: **${s.maxEnergy}** | Kalan yükseltme: **${Math.max(0, C('max_cap_tier') - tier)}**`,
    '',
    ...foods.map(([, f]) => `${f.emoji} **${f.name}** — ${nf(foodPrice(g, k, f))} coin (+${f.energy} enerji)`),
    '',
    `💰 Bakiye: **${nf(coin)} coin**`,
  ].filter((x) => x !== null).join('\n');
  const b = (action, label, emoji, style, disabled, extra) => new ButtonBuilder().setCustomId(id(kind, action, extra)).setLabel(label.slice(0, 80)).setEmoji(emoji).setStyle(style).setDisabled(!!disabled);
  const row1 = new ActionRowBuilder().addComponents(
    b('worker', 'İşçi Al', '👷', ButtonStyle.Primary, s.nextWorkerPrice === null || coin < s.nextWorkerPrice),
    b('fill', 'Enerji Doldur', '⚡', ButtonStyle.Secondary, missing <= 0 || coin < fillCost),
    b('cap', `Kapasite +${C('energy_per_tier')}`, '🔋', ButtonStyle.Secondary, s.nextCapPrice === null || coin < s.nextCapPrice));
  const row2 = new ActionRowBuilder().addComponents(...foods.map(([key, f]) =>
    b('food', `${f.name} ${nf(foodPrice(g, k, f))}🪙`, f.emoji, ButtonStyle.Success, missing <= 0 || coin < foodPrice(g, k, f), key)));
  return { embeds: [card(i, { title: `🛒 ${k.p === 'mining' ? 'Madencilik' : 'Odunculuk'} Marketi`, description: desc, color: 0xF1C40F })], components: [row1, row2] };
}

async function profilePage(i, kind) {
  const k = KINDS[kind], q = `guildId=${i.guildId}&userId=${i.user.id}`;
  const s = await gameCore.get(`${k.api}/status?${q}`);
  const next = (v) => (v === null ? 'Maksimum' : `${nf(v)} coin`);
  const gift = await grantRole(i, kind, s.level);
  return { embeds: [card(i, { title: `📊 ${k.title.replace(' Oyunu', '')} Profilin`, color: k.color, description: gift ? gift.trim() : undefined, fields: [
    { name: 'Seviye', value: `${s.level} · ${s.rank}\n${bar(s.xp, s.xpNeeded)} ${nf(s.xp)}/${nf(s.xpNeeded)} XP` },
    { name: 'Enerji', value: `${bar(s.energy, s.maxEnergy, 10, '🟨')} ${s.energy}/${s.maxEnergy}` },
    { name: 'İşçi', value: `${s.workers}`, inline: true },
    { name: 'Toplam', value: nf(s.total), inline: true },
    { name: 'Envanter', value: `${s.inventoryCount} adet · ~${nf(s.inventoryValue)} coin`, inline: true },
    { name: 'Sıradaki fiyatlar', value: `👷 ${next(s.nextWorkerPrice)}\n🔋 ${next(s.nextCapPrice)}`, inline: true },
    { name: 'Bekleme', value: s.cooldownMs > 0 ? `${Math.ceil(s.cooldownMs / 1000)} sn` : '✅ Hazır', inline: true },
  ] })], components: [nav(kind, ['top', 'Sıralama', '🏆'], ['market', 'Market', '🛒'])] };
}

async function energyPage(i, kind) {
  const k = KINDS[kind], g = i.guildId, q = `guildId=${g}&userId=${i.user.id}`;
  const s = await gameCore.get(`${k.api}/status?${q}`);
  const regen = cfg(g, `${k.p}.regen_min`), left = Math.max(0, s.maxEnergy - s.energy);
  return { embeds: [card(i, { title: '⚡ Enerjin', color: 0xF1C40F,
    description: `${bar(s.energy, s.maxEnergy, 10, '🟨')} **${s.energy}/${s.maxEnergy}**\n\nHer **${regen} dakikada** 1 enerji yenilenir.${left ? `\nTam dolması için yaklaşık **${nf(left * regen)} dakika**.` : '\n✅ Enerjin dolu!'}\nHemen doldurmak için **Market**'ten yemek ye ya da enerjiyi doldur.` })],
  components: [nav(kind, ['market', 'Market', '🛒', ButtonStyle.Primary], [ 'act', k.send, k.emoji, ButtonStyle.Success])] };
}

async function helpPage(i, kind) {
  const k = KINDS[kind], g = i.guildId, C = (key) => cfg(g, `${k.p}.${key}`);
  const thing = k.p === 'mining' ? 'maden' : 'odun';
  return { embeds: [card(i, { title: '📖 Nasıl Oynanır?', color: k.color, description: [
    `1️⃣ **${k.send}:** işçilerin ${thing} çıkarır. Her gönderişte **1 enerji** harcanır, ${C('cooldown_s')} saniye beklersin. İşçi sayın kadar ${thing} kazanırsın.`,
    `2️⃣ **Envanter:** çıkardıkların burada birikir.`,
    `3️⃣ **Sat:** tüm envanteri tek tuşla coin'e çevirir.`,
    `4️⃣ **Market:** daha çok kazanmak için **işçi** al, enerji bitince **yemek** ye ya da **enerjiyi doldur**, **kapasiteni** büyüt.`,
    `5️⃣ **Seviye:** çalıştıkça XP kazanırsın. Seviye yükseldikçe daha değerli ${k.p === 'mining' ? 'madenler' : 'ağaçlar'} çıkar.`,
    k.craftDrops ? '6️⃣ **Craft:** kazarken düşen malzemelerle `/craft` içinde silah ve zırh üretirsin.' : null,
    '', `🏅 Rütbeler: ${RANKS.map(([lv, n]) => `${n}(Lv${lv})`).join(' • ')}`,
  ].filter((x) => x !== null).join('\n') })], components: [nav(kind, ['act', k.send, k.emoji, ButtonStyle.Primary], ['market', 'Market', '🛒'])] };
}

// ── Buton işleyici ─────────────────────────────────────────────────────────
async function handleButton(i) {
  const [, kind, action, extra] = i.customId.split(':');
  const k = KINDS[kind];
  if (!k) return;
  const g = i.guildId, u = i.user.id, q = `guildId=${g}&userId=${u}`, body = { guildId: g, userId: u };
  // Panelden gelen tıklama yeni gizli mesaj açar, gizli mesajın içindeki tıklama aynı mesajı günceller
  const send = (page) => (isEphemeralMsg(i) ? i.update(page) : i.reply({ ...page, ephemeral: true }));
  const title = `${k.emoji} ${k.title.replace(' Oyunu', '')}`;

  try {
    if (action === 'act') {
      const r = await gameCore.post(`${k.api}/${k.act}`, body);
      const counts = new Map();
      for (const it of r[k.itemsKey]) { const key = `${it.emoji} ${it.name}`; counts.set(key, (counts.get(key) || 0) + 1); }
      let text = [...counts].map(([n, c]) => `${n} ×${c}`).join('\n') || 'Hiçbir şey çıkmadı.';
      if (r.mats && r.mats.length) text += `\n\n🔧 **Craft malzemesi düştü:** ${r.mats.map(m => `${m.emoji} ${m.name} ×${m.qty}`).join(', ')}`;
      text += `\n\n✨ +${r.xpGained} XP${r.leveled ? `\n🎉 **Seviye ${r.newLevel}** oldun!` : ''}`;
      text += await grantRole(i, kind, r.newLevel);
      await send({ embeds: [card(i, { title, description: text, color: k.color })], components: [nav(kind, ['act', 'Tekrar Gönder', k.emoji, ButtonStyle.Primary], ['sell', 'Sat', '💰', ButtonStyle.Success], ['energy', 'Enerji', '⚡'])] });
    } else if (action === 'sell') {
      const r = await gameCore.post(`${k.api}/sell`, body);
      await send({ embeds: [card(i, { title: `${title} — Satış`, description: `💰 **${nf(r.total)}** coin kazandın!\n🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })], components: [nav(kind, ['act', k.send, k.emoji, ButtonStyle.Primary], ['market', 'Market', '🛒'])] });
    } else if (action === 'inv') {
      const r = await gameCore.get(`${k.api}/inventory?${q}`);
      const fields = [{ name: `${k.emoji} Envanter`, value: (r.inventory.map(x => `${x[k.invKey]} ×${x.amount}`).join('\n') || '*Boş*').slice(0, 1024) }];
      if (k.craftDrops) {
        const m = await gameCore.get(`/mmo-equipment/materials?${q}`);
        fields.push({ name: '🔧 Craft Malzemeleri', value: (m.materials.map(x => `${x.emoji || ''} ${x.name || x.key} ×${x.quantity}`).join('\n') || '*Yok*').slice(0, 1024) });
      }
      await send({ embeds: [card(i, { title: `${title} — Envanterin`, fields, color: k.color })], components: [nav(kind, ['sell', 'Hepsini Sat', '💰', ButtonStyle.Success], ['act', k.send, k.emoji, ButtonStyle.Primary])] });
    } else if (action === 'energy') await send(await energyPage(i, kind));
    else if (action === 'market') await send(await shopPage(i, kind));
    else if (action === 'profile') await send(await profilePage(i, kind));
    else if (action === 'help') await send(await helpPage(i, kind));
    else if (action === 'top') {
      const r = await gameCore.get(`${k.api}/leaderboard?guildId=${g}&limit=10`);
      const medals = ['🥇', '🥈', '🥉'];
      const lines = r.leaderboard.map((x, n) => `${medals[n] || `**${n + 1}.**`} <@${x.userId}> — Seviye ${x.level} (${nf(x.xp)} XP)`).join('\n') || 'Henüz kimse yok.';
      await send({ embeds: [card(i, { title: `${title} — Sıralama`, description: lines, color: 0xF1C40F })], components: [nav(kind, ['profile', 'Profilime Dön', '📊'])] });
    } else if (['worker', 'cap', 'fill', 'food'].includes(action)) {
      let notice;
      if (action === 'worker') { const r = await gameCore.post(`${k.api}/buy-worker`, body); notice = `✅ Artık **${r.workers}** işçin var! (-${nf(r.cost)} coin)`; }
      if (action === 'cap') { const r = await gameCore.post(`${k.api}/buy-energy-cap`, body); notice = `✅ Enerji kapasiten **${r.maxEnergy}** oldu! (-${nf(r.cost)} coin)`; }
      if (action === 'fill') { const r = await gameCore.post(`${k.api}/buy-energy-fill`, body); notice = `✅ Enerjin doldu: **${r.energy}/${r.maxEnergy}** (-${nf(r.cost)} coin)`; }
      if (action === 'food') { const r = await gameCore.post(`${k.api}/buy-food`, { ...body, foodKey: extra }); const f = FOODS[extra]; notice = `${f ? f.emoji : '🍽️'} Yedin! Enerjin: **${r.energy}/${r.maxEnergy}** (-${nf(r.cost)} coin)`; }
      await send(await shopPage(i, kind, notice));
    }
  } catch (err) {
    const payload = { content: friendlyError(err), ephemeral: true };
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
  }
  await refreshPanel(i, kind);
}

module.exports = { KINDS, isPanelId, panelMessage, handleButton };