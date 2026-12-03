// lib/role-manager.js — Rolleri yönetme, aktif etme/pasif etme.
const { run, get, all } = require('./db');

function toggleRole(guildId, userId, roleId) {
  // Önce ilgili renkten kaç tane aktif olduğunu kontrol et (1 tane olabilir)
  // Renk rolleri genellikle özel bir tabloda değil de color_roles tablosunda tanımlıysa oradan ID'leri alabiliriz.
  // Basitlik adına tüm renk rollerinin owned_roles tablosunda olduğunu varsayalım.

  const currentStatus = get('SELECT is_active FROM owned_roles WHERE guild_id=? AND user_id=? AND role_id=?', guildId, userId, roleId);
  if (!currentStatus) return false;

  if (!currentStatus.is_active) {
    // Aktif yapmak istiyor, diğerlerini pasif yap
    run('UPDATE owned_roles SET is_active = 0 WHERE guild_id=? AND user_id=? AND role_id IN (SELECT role_id FROM color_roles WHERE guild_id=?)', guildId, userId, guildId);
    run('UPDATE owned_roles SET is_active = 1 WHERE guild_id=? AND user_id=? AND role_id=?', guildId, userId, roleId);
    return true;
  } else {
    // Pasif yapmak istiyor
    run('UPDATE owned_roles SET is_active = 0 WHERE guild_id=? AND user_id=? AND role_id=?', guildId, userId, roleId);
    return false;
  }
}

function giveRole(guildId, userId, roleId) {
  run(`INSERT OR IGNORE INTO owned_roles (guild_id, user_id, role_id, is_active) VALUES (?, ?, ?, 0)`, guildId, userId, roleId);
}

module.exports = { toggleRole, giveRole };
