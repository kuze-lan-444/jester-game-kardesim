// commands/renkrolecikar.js — [Yönetici] Renk rolünü marketten kaldırır (rol Discord'dan silinmez)
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { economy } = require('../lib/service-clients');
const { safeExecute, friendlyError } = require('../lib/safe-execute');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('renkrolecikar')
    .setDescription('[Yönetici] Bir renk rolünü marketten kaldırır (rol silinmez)')
    .addRoleOption(o => o.setName('rol').setDescription('Marketten kaldırılacak renk rolü').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  execute: safeExecute('economy/renkrolecikar', async (interaction) => {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ content: '🚫 Bu komut yalnızca yöneticiler içindir.', ephemeral: true });
    }
    const role = interaction.options.getRole('rol');
    await interaction.deferReply({ ephemeral: true });
    try {
      const { roles } = await economy.get(`/market/color-roles?guildId=${interaction.guildId}`);
      if (!roles.some(r => r.role_id === role.id)) return interaction.editReply({ content: `⚠️ ${role} renk marketinde değil.` });
      await economy.post('/market/color-roles/remove', { guildId: interaction.guildId, roleId: role.id });
      return interaction.editReply({ content: `🗑️ ${role} renk marketinden kaldırıldı.\nRol Discord'dan silinmedi, daha önce alanlar rollerini korur.` });
    } catch (err) {
      await interaction.editReply({ content: friendlyError(err) });
    }
  }),
};
