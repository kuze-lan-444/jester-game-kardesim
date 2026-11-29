'use strict';
// lib/gather-panel.js — Madencilik / Odunculuk ORTAK paneli
// Panel mesajı herkese açıktır ve tektir; butona basan kişinin verisi (coin, enerji, çanta) kullanılır,
// sonuçlar sadece basan kişiye görünen (ephemeral) mesajla gösterilir.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { gameCore } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { card, bar, nf } = require('./ui');
const { cfg } = require('../services/config');
const { FOODS } = require('../services/gather');

const KINDS = {
  mining: { p: 'mining', api: '/mining', act: 'dig', itemsKey: 'ores', invKey: 'ore', title: 'Madencilik', emoji: '⛏️', color: 0x7F8C8D,
    actLabel: 'Kaz', workerWord: 'Madenci', craftDrops: true },
  wood: { p: 'wood', api: '/woodcutting', act: 'chop', itemsKey: 'logs', invKey: 'wood', title: 'Odunculuk', emoji: '🪓', color: 0x27AE60,
    actLabel: 'Kes', workerWord: 'Oduncu', craftDrops: false },
};
const id = (kind, action, extra) => `gp:${kind}:${action}${extra ? ':' + extra : ''}`;
const isPanelId = (cid) => typeof cid === 'string' && cid.startsWith('gp:');

// ── Panel mesajı (fiyatlar sunucu ayarlarından canlı okunur) ───────────────
function panelEmbed(g, kind) {
  const k = KINDS[kind], C = (key) => cfg(g, `${k.p}.${key}`);
  const foodPrice = (f) => Math.round(f.price * C('food_pct') / 100);
  const prices = [
    `👷 **${k.workerWord} Al** — ${nf(C('worker_price'))} coin × mevcut ${k.workerWord.toLowerCase()} sayın`,
    `🔋 **Enerji Kapasitesi** — ${nf(C('cap_price'))} coin × (yükseltme sayın + 1) · her yükseltme **+${C('energy_per_tier')}** enerji`,
    `⚡ **Enerji Doldur** — eksik her enerji için ${nf(C('fill_cost'))} coin`,
    ...Object.values(FOODS).map(f => `${f.emoji} **${f.name}** — ${nf(foodPrice(f))} coin → +${f.energy} enerji`),
  ].join('\n');
  const rules = [
    `⏱️ Bekleme: **${C('cooldown_s')} sn**`,
    `🔄 Enerji yenilenme: **${C('regen_min')} dk / 1 enerji**`,
    `👷 En fazla ${k.workerWord.toLowerCase()}: **${C('max_workers')}** · 🔋 En fazla yükseltme: **${C('max_cap_tier')}**`,
    `💰 Satış çarpanı: **%${C('sell_pct')}** · ✨ XP çarpanı: **%${C('xp_pct')}**`,
  ].join('\n');
  const e = new EmbedBuilder().setColor(k.color).setTitle(`${k.emoji} ${k.title} Merkezi`)
    .setDescription('Bu panel **herkes için ortak**. Butona bas: coin, enerji ve çantan **sana özel** işlenir, sonucu sadece **sen** görürsün.'
      + (C('enabled') ? '' : '\n\n🔒 **Bu sistem şu an yönetici tarafından kapatıldı.**')
      + (k.craftDrops ? '\n🔧 Kazarken düşen **craft malzemeleri** `/craft` içinde silah ve zırh üretiminde kullanılır.' : ''))
    .addFields({ name: '💰 Fiyatlar', value: prices.slice(0, 1024) }, { name: '⚙️ Kurallar', value: rules.slice(0, 1024) })
    .setFooter({ text: '🃏 Jester Game' });
  return e;
}

function panelMessage(g, kind) {
  const k = KINDS[kind], C = (key) => cfg(g, `${k.p}.${key}`);
  const btn = (action, label, emoji, style, extra) => new ButtonBuilder().setCustomId(id(kind, action, extra)).setLabel(label.slice(0, 80)).setEmoji(emoji).setStyle(style);
  const foodPrice = (f) => Math.round(f.price * C('food_pct') / 100);
  const rows = [
    new ActionRowBuilder().addComponents(
      btn('act', k.actLabel, k.emoji, ButtonStyle.Primary),
      btn('sell', 'Sat', '💰', ButtonStyle.Success),
      btn('inv', 'Çanta', '🎒', ButtonStyle.Secondary),
      btn('status', 'Durumum', '📊', ButtonStyle.Secondary),
      btn('top', 'Sıralama', '🏆', ButtonStyle.Secondary),
    ),
    new ActionRowBuilder().addComponents(
      btn('worker', `${k.workerWord} Al`, '👷', ButtonStyle.Secondary),
      btn('cap', 'Kapasite Yükselt', '🔋', ButtonStyle.Secondary),
      btn('fill', 'Enerjiyi Doldur', '⚡', ButtonStyle.Secondary),
    ),
    new ActionRowBuilder().addComponents(...Object.entries(FOODS).map(([key, f]) =>
      btn('food', `${f.name} +${f.energy}⚡ · ${nf(foodPrice(f))}🪙`, f.emoji, ButtonStyle.Secondary, key))),
  ];
  return { embeds: [panelEmbed(g, kind)], components: rows };
}

// Fiyat/ayar değiştiyse panel mesajını sessizce güncelle (sadece fark varsa)
async function refreshPanel(i, kind) {
  try {
    const old = i.message && i.message.embeds && i.message.embeds[0];
    const fresh = panelEmbed(i.guildId, kind);
    const sig = (fields, desc) => JSON.stringify([desc, (fields || []).map(f => [f.name, f.value])]);
    if (!old || sig(old.fields, old.description) !== sig(fresh.data.fields, fresh.data.description)) {
      await i.message.edit(panelMessage(i.guildId, kind));
    }
  } catch { /* yetki yoksa sorun değil */ }
}

// ── Buton işleyici ─────────────────────────────────────────────────────────
async function handleButton(i) {
  const [, kind, action, extra] = i.customId.split(':');
  const k = KINDS[kind];
  if (!k) return;
  const g = i.guildId, u = i.user.id, q = `guildId=${g}&userId=${u}`, body = { guildId: g, userId: u };
  const say = (payload) => i.reply({ ...payload, ephemeral: true });
  const title = `${k.emoji} ${k.title}`;

  try {
    if (action === 'act') {
      const r = await gameCore.post(`${k.api}/${k.act}`, body);
      const counts = new Map();
      for (const it of r[k.itemsKey]) { const key = `${it.emoji} ${it.name}`; counts.set(key, (counts.get(key) || 0) + 1); }
      let text = [...counts].map(([n, c]) => `${n} ×${c}`).join('\n') || 'Hiçbir şey çıkmadı.';
      if (r.mats && r.mats.length) text += `\n\n🔧 **Craft malzemesi düştü:** ${r.mats.map(m => `${m.emoji} ${m.name} ×${m.qty}`).join(', ')}`;
      text += `\n\n✨ +${r.xpGained} XP${r.leveled ? `\n🎉 **Seviye ${r.newLevel}** oldun!` : ''}\n💡 Satmak için **Sat** butonuna bas.`;
      await say({ embeds: [card(i, { title, description: text, color: k.color })] });
    } else if (action === 'sell') {
      const r = await gameCore.post(`${k.api}/sell`, body);
      await say({ embeds: [card(i, { title: `${title} — Satış`, description: `💰 **${nf(r.total)}** coin kazandın!\n🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })] });
    } else if (action === 'inv') {
      const r = await gameCore.get(`${k.api}/inventory?${q}`);
      const items = r.inventory.map(x => `${x[k.invKey]} ×${x.amount}`).join('\n') || '*Boş*';
      const fields = [{ name: `${k.emoji} Çanta`, value: items.slice(0, 1024) }];
      if (k.craftDrops) {
        const m = await gameCore.get(`/mmo-equipment/materials?${q}`);
        fields.push({ name: '🔧 Craft Malzemeleri', value: (m.materials.map(x => `${x.emoji || ''} ${x.name || x.key} ×${x.quantity}`).join('\n') || '*Yok*').slice(0, 1024) });
      }
      await say({ embeds: [card(i, { title: `${title} — Çantan`, fields, color: k.color })] });
    } else if (action === 'status') {
      const s = await gameCore.get(`${k.api}/status?${q}`);
      const next = (v) => (v === null ? 'Maksimum' : `${nf(v)} coin`);
      await say({ embeds: [card(i, { title: `${title} — Durumun`, color: k.color, fields: [
        { name: 'Seviye', value: `${s.level} · ${s.rank}\n${bar(s.xp, s.xpNeeded)} ${nf(s.xp)}/${nf(s.xpNeeded)} XP` },
        { name: 'Enerji', value: `${bar(s.energy, s.maxEnergy, 10, '🟨')} ${s.energy}/${s.maxEnergy}` },
        { name: k.workerWord, value: `${s.workers}`, inline: true },
        { name: 'Toplam', value: nf(s.total), inline: true },
        { name: 'Çanta', value: `${s.inventoryCount} adet · ~${nf(s.inventoryValue)} coin`, inline: true },
        { name: 'Sıradaki fiyatlar', value: `👷 ${next(s.nextWorkerPrice)}\n🔋 ${next(s.nextCapPrice)}`, inline: true },
        { name: 'Bekleme', value: s.cooldownMs > 0 ? `${Math.ceil(s.cooldownMs / 1000)} sn` : '✅ Hazır', inline: true },
      ] })] });
    } else if (action === 'top') {
      const r = await gameCore.get(`${k.api}/leaderboard?guildId=${g}&limit=10`);
      const medals = ['🥇', '🥈', '🥉'];
      const lines = r.leaderboard.map((x, n) => `${medals[n] || `**${n + 1}.**`} <@${x.userId}> — Seviye ${x.level} (${nf(x.xp)} XP)`).join('\n') || 'Henüz kimse yok.';
      await say({ embeds: [card(i, { title: `${title} — Sıralama`, description: lines, color: 0xF1C40F })] });
    } else if (action === 'worker') {
      const r = await gameCore.post(`${k.api}/buy-worker`, body);
      await say({ embeds: [card(i, { title, description: `👷 Artık **${r.workers}** ${k.workerWord.toLowerCase()}n var!\n💸 -${nf(r.cost)} coin · 🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })] });
    } else if (action === 'cap') {
      const r = await gameCore.post(`${k.api}/buy-energy-cap`, body);
      await say({ embeds: [card(i, { title, description: `🔋 Enerji kapasiten **${r.maxEnergy}** oldu!\n💸 -${nf(r.cost)} coin · 🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })] });
    } else if (action === 'fill') {
      const r = await gameCore.post(`${k.api}/buy-energy-fill`, body);
      await say({ embeds: [card(i, { title, description: `⚡ Enerjin doldu: **${r.energy}/${r.maxEnergy}**\n💸 -${nf(r.cost)} coin · 🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })] });
    } else if (action === 'food') {
      const r = await gameCore.post(`${k.api}/buy-food`, { ...body, foodKey: extra });
      const f = FOODS[extra];
      await say({ embeds: [card(i, { title, description: `${f ? f.emoji : '🍽️'} Yedin! Enerjin: **${r.energy}/${r.maxEnergy}**\n💸 -${nf(r.cost)} coin · 🏦 Bakiye: **${nf(r.balance)}**`, color: 0x2ECC71 })] });
    }
  } catch (err) {
    await say({ content: friendlyError(err) }).catch(() => {});
  }
  await refreshPanel(i, kind);
}

module.exports = { KINDS, isPanelId, panelMessage, handleButton };