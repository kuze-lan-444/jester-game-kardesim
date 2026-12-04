// commands/rollerim.js — Botun verdiği rolleri devre dışı bırak / tekrar aktif et
const { SlashCommandBuilder } = require('discord.js');
const { safeExecute } = require('../lib/safe-execute');
const { page } = require('../lib/roles-panel');

module.exports = {
  data: new SlashCommandBuilder().setName('rollerim').setDescription('Botun verdiği rollerini kapat ya da tekrar aç'),
  execute: safeExecute('economy/rollerim', async (interaction) => {
    await interaction.deferReply({ ephemeral: true });
    await interaction.editReply(await page(interaction));
  }),
};
