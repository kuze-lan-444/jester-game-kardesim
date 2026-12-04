'use strict';
// lib/role-toggle.js — oyuncunun devre dışı bıraktığı bot rollerini hatırlar (/rollerim)
const { get, all, run } = require('./db');
const ensure = () => run('CREATE TABLE IF NOT EXISTS disabled_roles (guild_id TEXT, user_id TEXT, role_id TEXT, source TEXT, PRIMARY KEY (guild_id, user_id, role_id))');
const isDisabled = (g, u, r) => { ensure(); return !!get('SELECT 1 AS x FROM disabled_roles WHERE guild_id=? AND user_id=? AND role_id=?', g, u, String(r)); };
const list = (g, u) => { ensure(); return all('SELECT role_id, source FROM disabled_roles WHERE guild_id=? AND user_id=?', g, u); };
const mark = (g, u, r, src) => { ensure(); run('INSERT OR REPLACE INTO disabled_roles (guild_id,user_id,role_id,source) VALUES (?,?,?,?)', g, u, String(r), src || ''); };
const unmark = (g, u, r) => { ensure(); run('DELETE FROM disabled_roles WHERE guild_id=? AND user_id=? AND role_id=?', g, u, String(r)); };
module.exports = { isDisabled, list, mark, unmark };
