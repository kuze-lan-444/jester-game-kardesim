// commands/craft.js — Demirci paneli: silah, zırh, malzeme, yumurta ve sandık üretimi
const { SlashCommandBuilder } = require('discord.js');
const { safeExecute } = require('../lib/safe-execute');
const { panelMessage } = require('../lib/craft-panel');

module.exports = {
  data: new SlashCommandBuilder().setName('craft').setDescription('Demirci: silah, zırh ve eşya üret (gereken malzemeler görünür)'),
  execute: safeExecute('rpg/craft', async (interaction) => {
    await interaction.reply({ ...panelMessage(), ephemeral: true });
  }),
};