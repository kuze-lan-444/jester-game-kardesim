// commands/market.js — Tek market. Pet, yumurta, sandık, antika, relik, yüzük, kalkan, XP boost ve roller burada.
const { SlashCommandBuilder } = require('discord.js');
const { safeExecute } = require('../lib/safe-execute');
const { panelMessage } = require('../lib/market-panel');

module.exports = {
  data: new SlashCommandBuilder().setName('market').setDescription('Marketi aç: pet, yüzük, XP boost, sandık ve daha fazlası'),
  execute: safeExecute('economy/market', async (interaction) => {
    await interaction.reply({ ...panelMessage(), ephemeral: true });
  }),
};