// commands/rollerim.js — Sahip olunan renk rollerini yönet
const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { safeExecute } = require('../lib/safe-execute');
const { all } = require('../lib/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rollerim')
    .setDescription('Aldığın renk rollerini listele ve yönet'),
  execute: safeExecute('user/rollerim', async (interaction) => {
    const { guildId, user } = interaction;

    // Veritabanından rolleri getir
    const roles = all('SELECT role_id, is_active FROM owned_roles WHERE guild_id=? AND user_id=?', guildId, user.id);

    if (roles.length === 0) {
      return interaction.reply({ content: 'Henüz herhangi bir renk rolü almamışsın.', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle('🎨 Rollerim')
      .setDescription('Aldığın renk rolleri aşağıdadır. Butonlara basarak aktif/pasif yapabilirsin.')
      .setColor(0x1ABC9C);

    const rows = [];
    let currentRow = new ActionRowBuilder();

    for (const r of roles) {
      const role = interaction.guild.roles.cache.get(r.role_id);
      if (!role) continue;

      embed.addFields({
        name: role.name,
        value: `Durum: ${r.is_active ? '✅ Aktif' : '❌ Pasif'}`,
        inline: true
      });

      if (currentRow.components.length === 5) {
        rows.push(currentRow);
        currentRow = new ActionRowBuilder();
      }

      currentRow.addComponents(
        new ButtonBuilder()
          .setCustomId(`toggle_role:${interaction.guildId}:${interaction.user.id}:${r.role_id}`)
          .setLabel(`${r.is_active ? 'Pasif Yap' : 'Aktif Yap'} ${role.name}`)
          .setStyle(r.is_active ? ButtonStyle.Danger : ButtonStyle.Success)
      );
    }

    if (currentRow.components.length > 0) rows.push(currentRow);

    await interaction.reply({ embeds: [embed], components: rows, ephemeral: true });
  }),
};
