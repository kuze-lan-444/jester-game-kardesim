// commands/takvim.js — ❄️ Kış Takvimi: bugünün fırsatını ve takvimini aç
const { SlashCommandBuilder } = require('discord.js');
const { safeExecute } = require('../lib/safe-execute');
const { panelMessageAsync } = require('../lib/event-panel');

module.exports = {
  data: new SlashCommandBuilder().setName('takvim').setDescription('Kış Takvimi: her gün yeni bir fırsat'),
  execute: safeExecute('events/takvim', async (interaction) => {
    await interaction.deferReply({ ephemeral: true });
    await interaction.editReply(await panelMessageAsync(interaction.guildId));
  }),
};