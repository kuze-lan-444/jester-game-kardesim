// services/pet-constants.js — klasik pet / relik / antika / alet sabitleri (orijinal botla aynı sayısal dengeler)

// ── PET SİSTEMİ ─────────────────────────────────────────────
const PETS = [
  { key: 'kedi',   name: 'Kedi',   emoji: '🐱', price: 4500, bonusType: 'xp',    bonusBase: 10 },
  { key: 'kopek',  name: 'Köpek',  emoji: '🐶', price: 4500, bonusType: 'coin',  bonusBase: 10 },
  { key: 'baykus', name: 'Baykuş', emoji: '🦉', price: 6300, bonusType: 'daily', bonusBase: 10 },
  // ❄️ Kış etkinliğine özel (markette satılmaz, sadece /takvim üzerinden alınır)
  { key: 'kar_tilkisi', name: 'Kar Tilkisi', emoji: '🦊', price: 12000, bonusType: 'xp',   bonusBase: 15, event: true },
  { key: 'buz_ejderi',  name: 'Buz Ejderi',  emoji: '🐲', price: 25000, bonusType: 'coin', bonusBase: 15, event: true },
];
const PET_UPGRADE_COSTS = [0, 2000, 2500, 3000, 3500]; // Lv1→Lv2=2000, …, Lv4→Lv5=3500
const PET_MAX_LEVEL = 5;
const PET_BONUS_PER_LEVEL = 4; // her seviyede +4%

const PET_FOODS = [
  { key: 'kedi_mama',   name: 'Kedi Maması',   emoji: '🐱', petKey: 'kedi',   price: 400 },
  { key: 'kopek_mama',  name: 'Köpek Maması',  emoji: '🐶', petKey: 'kopek',  price: 400 },
  { key: 'baykus_mama', name: 'Baykuş Maması', emoji: '🦉', petKey: 'baykus', price: 400 },
];

// ── RELİK SİSTEMİ (klasik, tekli) ──────────────────────────
const RELIC_MAX_LEVEL = 5;
const RELIC_UPGRADE_COST = 2000;
const RELIC_BONUS_PER_LEVEL = 5;

const EJDER_MAX_LEVEL = 5;
const EJDER_UPGRADE_COST = 3000;
const EJDER_BONUS_PER_LEVEL = 7;
const EJDER_BASE_COIN_BONUS = 30;
const EJDER_BASE_XP_BONUS   = 20;

const RELICS = [
  { key: 'madenci',      name: 'Madenci Reliği',      emoji: '⛏️', price: 18500, group: 'single',
    description: 'Çıkardığın madenlerin satış değeri +%20 artar.' },
  { key: 'deniz',        name: 'Deniz Reliği',        emoji: '🎣', price: 18500, group: 'single',
    description: '+%30 daha yüksek değerli balık yakalama şansı.' },
  { key: 'bilgelik',     name: 'Bilgelik Reliği',     emoji: '📚', price: 18500, group: 'single',
    description: 'Tüm XP kazanımları +%15 artar.' },
  { key: 'tuccar',       name: 'Tüccar Reliği',       emoji: '💰', price: 18500, group: 'single',
    description: 'Balık/maden satışından +%10 coin. Pazar vergisi %50 azalır.' },
  { key: 'sansli_kazma', name: 'Şanslı Kazma Reliği', emoji: '🍀', price: 18500, group: 'single',
    maxLevel: 2, upgradeCost: 20000,
    description: 'Madende craft malzemesi düşme sayısını artırır: Lv.1=x2, Lv.2(MAX)=x4.' },
  { key: 'ejder_pence',  name: 'Ejder Pençesi', emoji: '🐉', price: 10000, group: 'ejder',
    description: 'Ejder Setinin bir parçası. Tüm 3 parça takılınca aktifleşir.' },
  { key: 'ejder_disi',   name: 'Ejder Dişi',    emoji: '🦷', price: 10000, group: 'ejder',
    description: 'Ejder Setinin bir parçası. Tüm 3 parça takılınca aktifleşir.' },
  { key: 'ejder_gozu',   name: 'Ejder Gözü',    emoji: '👁️', price: 10000, group: 'ejder',
    description: 'Ejder Setinin bir parçası. Tüm 3 parça takılınca aktifleşir.' },
];
const EJDER_SET_KEYS = ['ejder_pence', 'ejder_disi', 'ejder_gozu'];

function getRelicMaxLv(rDef)   { return (rDef && rDef.maxLevel)   || RELIC_MAX_LEVEL; }
function getRelicUpgCost(rDef) { return (rDef && rDef.upgradeCost) || RELIC_UPGRADE_COST; }

// ── ANTİKA SİSTEMİ ──────────────────────────────────────────
const ANTIQUES = [
  { key: 'vaz',      name: 'Eski Vazo',      emoji: '🏺', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'saat',     name: 'Eskitme Saat',   emoji: '⏰', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'tablo',    name: 'Antika Tablo',   emoji: '🖼️', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'radyo',    name: 'Eski Radyo',     emoji: '📻', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'kazan',    name: 'Bakır Kazan',    emoji: '🫕', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'anahtar',  name: 'Eski Anahtar',   emoji: '🗝️', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'heykel',   name: 'Taş Heykel',     emoji: '🗿', rarity: 'normal',   price: 4600,  xpBonus: 5,  coinBonus: 5,  dailyBonus: 0  },
  { key: 'samdan',   name: 'Gümüş Şamdan',   emoji: '🕯️', rarity: 'uncommon', price: 10000, xpBonus: 10, coinBonus: 10, dailyBonus: 0  },
  { key: 'kilic',    name: 'Osmanlı Kılıcı', emoji: '⚔️', rarity: 'uncommon', price: 10000, xpBonus: 10, coinBonus: 10, dailyBonus: 0  },
  { key: 'pipo',     name: 'Antika Pipo',    emoji: '🪈', rarity: 'uncommon', price: 10000, xpBonus: 10, coinBonus: 10, dailyBonus: 0  },
  { key: 'kristal',  name: 'Kristal Top',    emoji: '🔮', rarity: 'uncommon', price: 10000, xpBonus: 10, coinBonus: 10, dailyBonus: 0  },
  { key: 'yazma',    name: 'Eski Yazma',     emoji: '📜', rarity: 'uncommon', price: 10000, xpBonus: 10, coinBonus: 10, dailyBonus: 0  },
  { key: 'madalyon', name: 'Altın Madalyon', emoji: '🏅', rarity: 'rare',     price: 22500, xpBonus: 20, coinBonus: 20, dailyBonus: 10 },
  { key: 'bros',     name: 'Elmas Broş',     emoji: '💎', rarity: 'rare',     price: 22500, xpBonus: 20, coinBonus: 20, dailyBonus: 10 },
  { key: 'asa',      name: 'Kutsal Asa',     emoji: '🪄', rarity: 'rare',     price: 22500, xpBonus: 20, coinBonus: 20, dailyBonus: 10 },
];
const ANTIQUE_WEIGHTS = { normal: 94 / 7, uncommon: 5 / 5, rare: 1 / 3 };

function pickDailyAntique(exclude = []) {
  const poolArr = ANTIQUES.filter(a => !exclude.includes(a.key));
  const totalW = poolArr.reduce((s, a) => s + ANTIQUE_WEIGHTS[a.rarity], 0);
  let r = Math.random() * totalW;
  for (const a of poolArr) { r -= ANTIQUE_WEIGHTS[a.rarity]; if (r <= 0) return a; }
  return poolArr[0];
}

// ── ARAÇLAR (madencilik/odunculuk) ─────────────────────────
const MINING_TOOLS = [
  { key: 'demir_kazma',  name: 'Demir Kazma',  emoji: '⛏️', bonus: 5,  type: 'kazma', dropWeight: 50 },
  { key: 'altin_kazma',  name: 'Altın Kazma',  emoji: '🪙', bonus: 10, type: 'kazma', dropWeight: 30 },
  { key: 'elmas_kazma',  name: 'Elmas Kazma',  emoji: '💎', bonus: 15, type: 'kazma', dropWeight: 15 },
  { key: 'buyulu_kazma', name: 'Büyülü Kazma', emoji: '✨', bonus: 20, type: 'kazma', dropWeight: 5  },
];
const WOOD_TOOLS = [
  { key: 'demir_balta',  name: 'Demir Balta',  emoji: '🪓', bonus: 5,  type: 'balta', dropWeight: 50 },
  { key: 'altin_balta',  name: 'Altın Balta',  emoji: '🪙', bonus: 10, type: 'balta', dropWeight: 30 },
  { key: 'elmas_balta',  name: 'Elmas Balta',  emoji: '💎', bonus: 15, type: 'balta', dropWeight: 15 },
  { key: 'buyulu_balta', name: 'Büyülü Balta', emoji: '✨', bonus: 20, type: 'balta', dropWeight: 5  },
];
const ALL_TOOLS = [...MINING_TOOLS, ...WOOD_TOOLS];

function pickWeighted(arr) {
  const total = arr.reduce((s, x) => s + x.dropWeight, 0);
  let r = Math.random() * total;
  for (const x of arr) { if (r < x.dropWeight) return x; r -= x.dropWeight; }
  return arr[arr.length - 1];
}

// Madencilik/odunculuk kazancını etkileyen bonus kaynaklarına (antika/mülk/
// relik/relik seti) toplu %30 nerf uygulanır. Pet bonusu ve kalıcı Coin Boost
// bundan MUAF (tam değerleriyle eklenir) — bu istisna ilgili modüllerde uygulanır.
const COIN_BONUS_NERF_MULT = 0.7;

module.exports = {
  PETS, PET_UPGRADE_COSTS, PET_MAX_LEVEL, PET_BONUS_PER_LEVEL, PET_FOODS,
  RELICS, RELIC_MAX_LEVEL, RELIC_UPGRADE_COST, RELIC_BONUS_PER_LEVEL,
  EJDER_MAX_LEVEL, EJDER_UPGRADE_COST, EJDER_BONUS_PER_LEVEL,
  EJDER_BASE_COIN_BONUS, EJDER_BASE_XP_BONUS, EJDER_SET_KEYS,
  getRelicMaxLv, getRelicUpgCost,
  ANTIQUES, ANTIQUE_WEIGHTS, pickDailyAntique,
  MINING_TOOLS, WOOD_TOOLS, ALL_TOOLS, pickWeighted,
  COIN_BONUS_NERF_MULT,
};
