'use strict';
// lib/market-panel.js — TEK MARKET: pet, yumurta, sandık, antika, relik, yüzük, kalkan, XP boost, roller.
// Panel herkese ortaktır; satın alma işlemi basan kişinin coin'i ve envanteri üzerinden yapılır.
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');
const { gameCore, economy } = require('./service-clients');
const { friendlyError } = require('./safe-execute');
const { nf } = require('./ui');
const { get } = require('./db');
const { cfg } = require('../services/config');
const T = require('./role-toggle');
const K = require('../services/pet-constants');
const C = require('../services/mmo-constants');

const PA = '/pets-relics-antiques';
const PET_LABEL = { xp: 'XP kazanımı', coin: 'Coin kazanımı', daily: 'Günlük ödül' };
const CHEST_EGG = { ahsap: 'siradan', demir: 'nadir', altin: 'altin', elmas: 'kristal', kraliyet: 'kraliyet' };
const ids = (i) => ({ g: i.guildId, u: i.user.id, q: `guildId=${i.guildId}&userId=${i.user.id}` });
// ── Rol önizleme: rol kısa süre verilir, kişi isminin gerçek görünümünü (gradyan dahil) sohbette görür ──
const PREVIEW_MS = 15000;
const previews = new Map(); // "guild:user" -> { roleId, timer }
const pk = (i) => `${i.guildId}:${i.user.id}`;
const ownsRole = (i, id) => { const p = previews.get(pk(i)); return (i.member.roles.cache.has(id) && !(p && p.roleId === id)) || T.isDisabled(i.guildId, i.user.id, id); };
async function cancelPreview(i, removeRole) {
  const k = pk(i), p = previews.get(k);
  if (!p) return;
  clearTimeout(p.timer); previews.delete(k);
  if (removeRole) await i.member.roles.remove(p.roleId).catch(() => {});
}
async function startPreview(i, id) {
  if (ownsRole(i, id)) return 'ℹ️ Bu role zaten sahipsin.';
  await cancelPreview(i, true);
  const ok = await i.member.roles.add(id).then(() => true).catch(() => false);
  if (!ok) return '⚠️ Rol önizleme için verilemedi. Botun rolü bu rolün **üstünde** olmalı.';
  const timer = setTimeout(() => { previews.delete(pk(i)); i.member.roles.remove(id).catch(() => {}); }, PREVIEW_MS);
  previews.set(pk(i), { roleId: id, timer });
  return `🎨 Rol sana **${PREVIEW_MS / 1000} saniyeliğine** verildi. Sohbette isminin rengine bak! Süre bitince otomatik alınır, beğendiysen **Satın Al**.`;
}
const hex = (n) => `#${Number(n).toString(16).padStart(6, '0').toUpperCase()}`;
const roleName = (i, id) => (i.guild && i.guild.roles && i.guild.roles.cache.get(id) ? i.guild.roles.cache.get(id).name : 'Rol');

// Her kategori: load(i) → { intro, items:[{key,emoji,name,price,lines,owned}] }, buy(i,key) → bildirim metni
const CATS = {
  pet: { emoji: '🐾', label: 'Petler', color: 0xF39C12,
    async load(i) {
      const { g, u, q } = ids(i);
      const { catalog, owned } = await gameCore.get(`${PA}/pets?${q}`);
      const have = new Set(owned.map(p => p.key));
      return { intro: `Aktif petinin bonusu otomatik uygulanır. Her seviyede **+%${K.PET_BONUS_PER_LEVEL}**, en fazla Lv.${K.PET_MAX_LEVEL}.\nAktif pet seçmek ve geliştirmek için \`/pet\` ve \`/gelistir\`.`,
        items: catalog.filter(p => !p.event).map(p => ({ key: p.key, emoji: p.emoji, name: p.name, price: p.price, owned: have.has(p.key), lines: [`+%${p.bonusBase} ${PET_LABEL[p.bonusType] || p.bonusType}`] })) };
    },
    async buy(i, key) { const { g, u } = ids(i); const r = await gameCore.post(`${PA}/pets/buy`, { guildId: g, userId: u, petKey: key }); return `${r.pet.emoji} **${r.pet.name}** satın alındı! Bakiye: ${nf(r.balance)}`; } },

  egg: { emoji: '🥚', label: 'Yumurtalar', color: 0x1ABC9C,
    async load(i) {
      const { q } = ids(i);
      const { catalog, owned } = await gameCore.get(`/mmo-equipment/eggs?${q}`);
      const qty = new Map(owned.map(e => [e.key, e.quantity]));
      return { intro: 'Yumurtayı aldıktan sonra `/yumurta` ile çatlat. Yumurta ne kadar nadirse daha güçlü pet çıkar. Aynı pet tekrar çıkarsa **shard** hediye edilir.',
        items: catalog.map(e => ({ key: e.key, emoji: e.emoji, name: e.name, price: e.price,
          lines: [`Çıkabilecekler: ${C.MMORPG_PETS.filter(p => p.eggPools.includes(e.key)).map(p => p.emoji).join(' ')}`, ...(qty.get(e.key) ? [`Envanterde: ×${qty.get(e.key)}`] : [])] })) };
    },
    async buy(i, key) { const { g, u } = ids(i); const r = await gameCore.post('/mmo-equipment/eggs/buy', { guildId: g, userId: u, eggType: key }); return `${r.egg.emoji} **${r.egg.name}** satın alındı! Bakiye: ${nf(r.balance)}`; } },

  chest: { emoji: '📦', label: 'Sandıklar', color: 0x8B4513,
    async load(i) {
      const { q } = ids(i);
      const { catalog, owned } = await gameCore.get(`/mmo-equipment/chests?${q}`);
      const qty = new Map(owned.map(e => [e.key, e.quantity]));
      return { intro: 'Sandığı aldıktan sonra `/sandik` ile aç. İçinden **craft malzemesi**, **yumurta** ya da nadir **gelişmiş malzeme** çıkar.',
        items: catalog.map(c => { const egg = C.PET_EGG_TYPES.find(e => e.key === CHEST_EGG[c.key]);
          return { key: c.key, emoji: c.emoji, name: c.name, price: c.price,
            lines: [`%55 craft malzemesi · %30 ${egg ? `${egg.emoji} ${egg.name}` : 'yumurta'} · %15 gelişmiş malzeme`, ...(qty.get(c.key) ? [`Envanterde: ×${qty.get(c.key)}`] : [])] }; }) };
    },
    async buy(i, key) { const { g, u } = ids(i); const r = await gameCore.post('/mmo-equipment/chests/buy', { guildId: g, userId: u, chestType: key }); return `${r.chest.emoji} **${r.chest.name}** satın alındı! Bakiye: ${nf(r.balance)}`; } },

  antique: { emoji: '🏺', label: 'Antikalar (günlük)', color: 0xB8860B,
    async load(i) {
      const { g, q } = ids(i);
      const [{ antiques }, inv] = await Promise.all([gameCore.get(`${PA}/antiques/market?guildId=${g}`), gameCore.get(`${PA}/antiques/inventory?${q}`)]);
      const have = new Set(inv.owned.map(a => a.key));
      return { intro: 'Markette her gün **2 antika** satılır, gece yarısı yenilenir. Antika; XP, coin ve günlük ödül bonusu verir.',
        items: antiques.map(a => ({ key: a.key, emoji: a.emoji, name: a.name, price: a.price, owned: have.has(a.key),
          lines: [`+%${a.xpBonus} XP · +%${a.coinBonus} Coin${a.dailyBonus ? ` · +%${a.dailyBonus} Günlük` : ''}`, `Nadirlik: ${a.rarity}`] })) };
    },
    async buy(i, key) { const { g, u } = ids(i); const r = await gameCore.post(`${PA}/antiques/buy`, { guildId: g, userId: u, antiqueKey: key }); return `${r.antique.emoji} **${r.antique.name}** satın alındı! Bakiye: ${nf(r.balance)}`; } },

  relic: { emoji: '🏅', label: 'Relikler', color: 0xE67E22,
    async load(i) {
      const { q } = ids(i);
      const { relics } = await gameCore.get(`${PA}/relics?${q}`);
      return { intro: 'Relikler kalıcı bonus verir. **Ejder** parçalarının hepsini toplarsan set bonusu aktif olur.',
        items: relics.map(r => ({ key: r.key, emoji: r.emoji, name: r.name, price: r.price, owned: r.owned, lines: [r.description] })) };
    },
    async buy(i, key) { const { g, u } = ids(i); const r = await gameCore.post(`${PA}/relics/buy`, { guildId: g, userId: u, relicKey: key }); return `${r.relic.emoji} **${r.relic.name}** satın alındı! Bakiye: ${nf(r.balance)}`; } },

  ring: { emoji: '💍', label: 'Evlilik Yüzüğü', color: 0xFF69B4,
    async load(i) {
      const { g, q } = ids(i);
      const st = await economy.get(`/marriage/status?${q}`);
      return { intro: 'Yüzüğü aldıktan sonra `/evlen` ile teklif et. Evlenince yüzük harcanır.',
        items: [{ key: 'yuzuk', emoji: '💍', name: 'Evlilik Yüzüğü', price: cfg(g, 'marriage.ring_price'), owned: !!(st.hasRing || st.marriage), lines: [st.marriage ? 'Zaten evlisin.' : st.hasRing ? 'Yüzüğün hazır, `/evlen` kullan.' : 'Evlilik teklifi için gerekli'] }] };
    },
    async buy(i) { const { g, u } = ids(i); const r = await economy.post('/marriage/buy-ring', { guildId: g, userId: u }); return `💍 Yüzük satın alındı! Bakiye: ${nf(r.balance)}`; } },

  shield: { emoji: '🛡️', label: 'Hırsızlık Kalkanı', color: 0x3498DB,
    async load(i) {
      const { g } = ids(i);
      return { intro: 'Kalkan aktifken kimse senden `/çal` ile coin çalamaz.',
        items: [{ key: 'kalkan', emoji: '🛡️', name: 'Hırsızlık Kalkanı', price: cfg(g, 'market.shield_price'), lines: [`${cfg(g, 'market.shield_hours')} saat boyunca korur`] }] };
    },
    async buy(i) { const { g, u } = ids(i); const r = await economy.post('/theft/shield-buy', { guildId: g, userId: u }); return `🛡️ Kalkan aktif! <t:${Math.floor(r.expiresAt / 1000)}:R> sona erer. Bakiye: ${nf(r.balance)}`; } },

  xpboost: { emoji: '⚡', label: 'XP Boost', color: 0xF1C40F,
    async load(i) {
      const { g, u } = ids(i);
      const owned = !!get('SELECT 1 AS x FROM xp_boosts WHERE guild_id=? AND user_id=?', g, u);
      return { intro: 'Bir kez al, **kalıcı olarak** her XP kazancın artsın.',
        items: [{ key: 'xpboost', emoji: '⚡', name: 'Kalıcı XP Boost', price: cfg(g, 'market.xpboost_price'), owned, lines: ['Kalıcı +%50 XP'] }] };
    },
    async buy(i) { const { g, u } = ids(i); const r = await economy.post('/boosts/buy', { guildId: g, userId: u }); return `⚡ XP Boost aktif! Bakiye: ${nf(r.balance)}`; } },

  role: { emoji: '🎭', label: 'Roller', color: 0x9B59B6, pick: true, removeRoute: '/market/roles/remove',
    async load(i) {
      const { g } = ids(i);
      const { roles } = await economy.get(`/market/roles?guildId=${g}`);
      return { intro: roles.length ? 'Satın aldığın rol hemen verilir.' : 'Henüz satılık rol yok. Yönetici `/market-yonet` ile ekleyebilir.',
        items: roles.map(r => ({ key: r.role_id, emoji: r.is_premium ? '👑' : '🎭', name: roleName(i, r.role_id), price: r.price, owned: ownsRole(i, r.role_id), lines: [`<@&${r.role_id}>`] })) };
    },
    async buy(i, key) {
      const { g, u } = ids(i);
      await cancelPreview(i, false);
      const r = await economy.post('/market/roles/buy', { guildId: g, userId: u, roleId: key });
      const ok = await i.member.roles.add(key).then(() => true).catch(() => false);
      return `🎭 <@&${key}> satın alındı! Bakiye: ${nf(r.balance)}${ok ? '' : '\n⚠️ Rol verilemedi, botun rolü bu rolün üstünde olmalı. Bir yöneticiye haber ver.'}`;
    } },

  color: { emoji: '🎨', label: 'Renk Rolleri', color: 0xE91E63, pick: true, removeRoute: '/market/color-roles/remove',
    async load(i) {
      const { g } = ids(i);
      const { roles } = await economy.get(`/market/color-roles?guildId=${g}`);
      return { intro: roles.length ? 'Renk rolü satın al, isminin rengi değişsin.' : 'Henüz renk rolü yok. Yönetici `/renkrolekle` ile ekleyebilir.',
        items: roles.map(r => ({ key: r.role_id, emoji: '🎨', name: roleName(i, r.role_id), price: r.price, owned: ownsRole(i, r.role_id), lines: [`<@&${r.role_id}>`] })) };
    },
    async buy(i, key) {
      const { g, u } = ids(i);
      await cancelPreview(i, false);
      const r = await economy.post('/market/color-roles/buy', { guildId: g, userId: u, roleId: key });
      const ok = await i.member.roles.add(key).then(() => true).catch(() => false);
      return `🎨 <@&${key}> satın alındı! Bakiye: ${nf(r.balance)}${ok ? '' : '\n⚠️ Rol verilemedi, botun rolü bu rolün üstünde olmalı.'}`;
    } },
};

const isAdmin = (i) => !!(i.memberPermissions && (i.memberPermissions.has('Administrator') || i.memberPermissions.has('ManageGuild')));
const isMarketId = (cid) => typeof cid === 'string' && cid.startsWith('mk:');
const isEphemeralMsg = (i) => !!(i.message && i.message.flags && (Number(i.message.flags.bitfield) & 64));
const catMenu = (current) => new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('mk:cat').setPlaceholder('🛒 Kategori seç...')
  .addOptions(Object.entries(CATS).map(([k, c]) => ({ label: c.label, value: k, emoji: c.emoji, default: k === current }))));

// Ortak panel mesajı (yönetici /setup ile kanala kurar, ya da /market ile kişiye açılır)
function panelMessage() {
  const e = new EmbedBuilder().setColor(0xF1C40F).setTitle('🛒 Jester Market')
    .setDescription('Bütün satın alımlar **tek yerde**. Menüden kategori seç, ürünleri ve fiyatlarını gör, **butona basarak** satın al.\nCoin ve envanterin **sana özeldir**, sonuçları sadece sen görürsün.')
    .addFields({ name: 'Kategoriler', value: Object.values(CATS).map(c => `${c.emoji} ${c.label}`).join('\n') })
    .setFooter({ text: '🃏 Jester Game' });
  return { embeds: [e], components: [catMenu(null), new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('mk:bal').setLabel('Bakiyem').setEmoji('💰').setStyle(ButtonStyle.Secondary))] };
}

async function categoryPage(i, catKey, notice, pageNo = 0) {
  const cat = CATS[catKey];
  const data = await cat.load(i);
  let list = data.items;
  if (cat.pick) list = [...list].sort((x, y) => x.price - y.price || String(x.name).localeCompare(String(y.name), 'tr'));
  const SIZE = cat.pick ? 10 : 20;
  const pages = Math.max(1, Math.ceil(list.length / SIZE));
  const page = Math.min(Math.max(0, Number(pageNo) || 0), pages - 1);
  const items = list.slice(page * SIZE, (page + 1) * SIZE);
  const body = items.map(it => `${it.emoji} **${it.name}** — **${nf(it.price)}** 🪙${it.owned ? ' ✅ *sende var*' : ''}\n${it.lines.map(l => `└ ${l}`).join('\n')}`).join('\n\n') || '*Bu kategoride ürün yok.*';
  const e = new EmbedBuilder().setColor(cat.color).setTitle(`${cat.emoji} ${cat.label}${pages > 1 ? ` · Sayfa ${page + 1}/${pages}` : ''}`)
    .setDescription(cat.pick
      ? `${notice ? `${notice}\n\n` : ''}${data.intro ? `${data.intro}\n` : ''}\nBir ürün seçmek için aşağıdaki menüyü kullan.`.slice(0, 4000)
      : `${notice ? `${notice}\n\n` : ''}${data.intro ? `${data.intro}\n\n` : ''}${body}`.slice(0, 4000))
    .setFooter({ text: `🃏 Jester Market · ${list.length} ürün · fiyatlar anlık` });
  // Roller ve renkler: düzenli 3 sütunlu ızgara (üst üste uzun liste yerine)
  if (cat.pick && items.length) e.addFields(items.map(it => ({
    name: `${it.emoji} ${it.name}`.slice(0, 256),
    value: `${it.lines[0] || ''}\n**${nf(it.price)}** 🪙${it.owned ? ' ✅' : ''}`.slice(0, 1024), inline: true })));
  const rows = [];
  if (cat.pick) {
    if (items.length) rows.push(new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId(`mk:pick:${catKey}:${page}`)
      .setPlaceholder('🎨 Bir ürün seç: önizle ve satın al...').addOptions(items.map(it => ({ label: `${it.owned ? '✅ ' : ''}${it.name}`.slice(0, 100), description: `${nf(it.price)} coin`, value: String(it.key) })))));
    if (pages > 1) rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`mk:page:${catKey}:${page - 1}`).setLabel('Önceki').setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
      new ButtonBuilder().setCustomId(`mk:noop:${catKey}`).setLabel(`${page + 1} / ${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
      new ButtonBuilder().setCustomId(`mk:page:${catKey}:${page + 1}`).setLabel('Sonraki').setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)));
  } else for (let n = 0; n < items.length; n += 5) {
    rows.push(new ActionRowBuilder().addComponents(...items.slice(n, n + 5).map(it => new ButtonBuilder().setCustomId(`mk:buy:${catKey}:${it.key}`)
      .setLabel(`${it.name} · ${nf(it.price)}🪙`.slice(0, 80)).setEmoji(it.emoji).setStyle(ButtonStyle.Success).setDisabled(!!it.owned))));
  }
  rows.push(catMenu(catKey));
  return { embeds: [e], components: rows };
}

// Rol detayı: gerçek renk bilgisi, önizleme (Dene) ve satın alma
async function detailPage(i, catKey, key, notice, pageNo = 0) {
  const cat = CATS[catKey];
  const data = await cat.load(i);
  const item = data.items.find(x => String(x.key) === String(key));
  if (!item) return categoryPage(i, catKey, '⚠️ Bu ürün artık markette yok.', pageNo);
  const role = (i.guild.roles.cache.get(key)) || await i.guild.roles.fetch(key).catch(() => null);
  const cs = (role && role.colors) || {};
  const sec = cs.secondaryColor ?? cs.secondary_color, ter = cs.tertiaryColor ?? cs.tertiary_color;
  const colorLine = role ? [hex(role.color || 0), sec ? `→ ${hex(sec)}` : '', ter ? `→ ${hex(ter)}` : ''].filter(Boolean).join(' ') : '—';
  const e = new EmbedBuilder().setColor((role && role.color) || 0x95A5A6).setTitle(`${item.emoji} ${item.name}`)
    .setDescription(`${notice ? `${notice}\n\n` : ''}**Önizleme:** <@&${key}>\n💰 Fiyat: **${nf(item.price)}** 🪙${item.owned ? '\n✅ *Bu role zaten sahipsin*' : ''}\n\n🎨 **Dene** butonuna basınca rol sana **${PREVIEW_MS / 1000} saniyeliğine** verilir; isminin sohbette gerçekte nasıl göründüğünü görürsün. Satın almazsan otomatik geri alınır.`)
    .addFields({ name: sec ? '🌈 Gradyan renk' : 'Renk', value: `\`${colorLine}\``, inline: true })
    .setFooter({ text: '🃏 Jester Market' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`mk:try:${catKey}:${key}:${pageNo}`).setLabel('Dene').setEmoji('🎨').setStyle(ButtonStyle.Primary).setDisabled(!!item.owned),
    new ButtonBuilder().setCustomId(`mk:buy:${catKey}:${key}:${pageNo}`).setLabel(`Satın Al · ${nf(item.price)}🪙`.slice(0, 80)).setEmoji('🛒').setStyle(ButtonStyle.Success).setDisabled(!!item.owned),
    new ButtonBuilder().setCustomId(`mk:back:${catKey}:${pageNo}`).setLabel('Listeye Dön').setEmoji('⬅️').setStyle(ButtonStyle.Secondary));
  // Sadece yöneticilere görünür: ürünü marketten kaldır (rol Discord'dan silinmez)
  if (cat.removeRoute && isAdmin(i)) row.addComponents(new ButtonBuilder().setCustomId(`mk:del:${catKey}:${key}:${pageNo}`).setLabel('Marketten Kaldır').setEmoji('🗑️').setStyle(ButtonStyle.Danger));
  return { embeds: [e], components: [row] };
}

async function handle(i) {
  const [, act, catKey, key, pg] = i.customId.split(':');
  const fail = async (err) => {
    const payload = { content: friendlyError(err), ephemeral: true };
    if (i.replied || i.deferred) await i.followUp(payload).catch(() => {}); else await i.reply(payload).catch(() => {});
  };
  try {
    if (act === 'cat') {
      const page = await categoryPage(i, i.values[0]);
      return isEphemeralMsg(i) ? await i.update(page) : await i.reply({ ...page, ephemeral: true });
    }
    if (act === 'noop') return await i.deferUpdate();
    if (act === 'del' || act === 'delok') {
      const cat = CATS[catKey];
      if (!cat || !cat.removeRoute) return;
      if (!isAdmin(i)) return await i.reply({ content: '🚫 Bu işlem sadece **yöneticiler** içindir.', ephemeral: true });
      if (act === 'del') {
        const e = new EmbedBuilder().setColor(0xE74C3C).setTitle('🗑️ Marketten kaldırılsın mı?')
          .setDescription(`<@&${key}> marketten **kaldırılacak**. Rol Discord'dan **silinmez**, sadece satıştan çıkar. Rolü daha önce satın alanlar rollerini korur.`);
        return await i.update({ embeds: [e], components: [new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`mk:delok:${catKey}:${key}:${pg}`).setLabel('Evet, Kaldır').setEmoji('🗑️').setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId(`mk:back:${catKey}:${pg}`).setLabel('Vazgeç').setEmoji('↩️').setStyle(ButtonStyle.Secondary))] });
      }
      await economy.post(cat.removeRoute, { guildId: i.guildId, roleId: key });
      return await i.update(await categoryPage(i, catKey, `🗑️ <@&${key}> marketten kaldırıldı.`, Number(pg) || 0));
    }
    if (act === 'page') return await i.update(await categoryPage(i, catKey, null, Number(key)));
    if (act === 'pick') return await i.update(await detailPage(i, catKey, i.values[0], null, Number(key) || 0));
    if (act === 'try') { const n = await startPreview(i, key); return await i.update(await detailPage(i, catKey, key, n, Number(pg) || 0)); }
    if (act === 'back') return await i.update(await categoryPage(i, catKey, null, Number(key) || 0));
    if (act === 'bal') {
      const r = await economy.get(`/balance?guildId=${i.guildId}&userId=${i.user.id}`);
      return await i.reply({ content: `💰 Cüzdan: **${nf(r.balance)}** coin\n🏦 Banka: **${nf(r.bank)}** coin`, ephemeral: true });
    }
    if (act === 'buy' && CATS[catKey]) {
      let notice;
      try { notice = await CATS[catKey].buy(i, key); } catch (err) { return await fail(err); }
      return await i.update(await categoryPage(i, catKey, `✅ ${notice}`, Number(pg) || 0));
    }
  } catch (err) { await fail(err); }
}

module.exports = { CATS, isMarketId, panelMessage, categoryPage, handle };