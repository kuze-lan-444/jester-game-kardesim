// events/interactionCreate.js — slash komutları, butonlar ve seçim menüleri
const { logError } = require('../lib/logger-client');
const ui = require('../lib/ui');
const gatherPanel = require('../lib/gather-panel');
const marketPanel = require('../lib/market-panel');
const craftPanel = require('../lib/craft-panel');
const eventPanel = require('../lib/event-panel');
const roleManager = require('../lib/role-manager');
const evlenCmd = require('../commands/evlen');
const petCmd = require('../commands/pet');
const gelistirCmd = require('../commands/gelistir');
const yardimCmd = require('../commands/yardim');
const gorevCmd = require('../commands/gorevler');
const setupCmd = require('../commands/setup');

const notYours = (i) => i.reply({ content: '🚫 Bu panel sana ait değil.', ephemeral: true });

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    try {
      ui.patch(interaction);
      eventPanel.ensureTicker(interaction.client);

      // Ortak MARKET paneli: menü ve butonlar (herkes kullanır, işlem basan kişiye uygulanır)
      if (marketPanel.isMarketId(interaction.customId)) return await marketPanel.handle(interaction);
      // ❄️ Kış Takvimi paneli
      if (eventPanel.isEventId(interaction.customId)) return await eventPanel.handle(interaction);
      // Ortak CRAFT (Demirci) paneli
      if (craftPanel.isCraftId(interaction.customId)) return await craftPanel.handle(interaction);

      // Merkezi yönetim paneli (/setup): menü, düğme ve formlar
      if (interaction.customId && interaction.customId.startsWith('setup_')) {
        if (interaction.isStringSelectMenu()) return await setupCmd.handleSelect(interaction);
        if (interaction.isButton()) return await setupCmd.handleButton(interaction);
        if (interaction.isModalSubmit()) return await setupCmd.handleModal(interaction);
      }

      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        return await command.execute(interaction);
      }

      if (interaction.isButton()) {
        // Madencilik / Odunculuk ORTAK paneli (herkes basar, işlem basan kişiye uygulanır)
        if (gatherPanel.isPanelId(interaction.customId)) return await gatherPanel.handleButton(interaction);
        const [action, guildId, ownerId, extra] = interaction.customId.split(':');
        if (action === 'marry_accept') return evlenCmd.handleAccept(interaction, guildId, ownerId, extra);
        if (action === 'marry_reject') return evlenCmd.handleReject(interaction, ownerId, extra);
        if (action === 'gelistir_pet') return interaction.user.id !== ownerId ? notYours(interaction) : gelistirCmd.handlePetUpgrade(interaction, guildId, ownerId);
        if (action === 'gelistir_antika') return interaction.user.id !== ownerId ? notYours(interaction) : gelistirCmd.handleAntikaUpgrade(interaction, guildId, ownerId);
        if (action === 'toggle_role') {
            if (interaction.user.id !== ownerId) return notYours(interaction);
            const newState = roleManager.toggleRole(guildId, ownerId, extra);

            // Discord rolünü yönet
            if (newState) {
                await interaction.member.roles.add(extra).catch(() => {});
                // Diğer renk rollerini çıkar (basit bir yaklaşım, tüm renk rollerinin ID'lerini bilmek gerekir)
                // Daha iyisi, veritabanından diğer renk rollerini bulup çıkarmaktır.
                const allColors = require('../lib/db').all('SELECT role_id FROM color_roles WHERE guild_id=?', guildId);
                for (const r of allColors) {
                    if (r.role_id !== extra) await interaction.member.roles.remove(r.role_id).catch(() => {});
                }
            } else {
                await interaction.member.roles.remove(extra).catch(() => {});
            }
            return interaction.reply({ content: `Rol ${newState ? 'aktif' : 'pasif'} edildi.`, ephemeral: true });
        }
        if (action.startsWith('bj_')) return interaction.user.id !== ownerId ? notYours(interaction) : undefined; // blackjack düğmelerini komutun kendi collector'ı işler
        if (action === 'gorev_topla') return interaction.user.id !== ownerId ? notYours(interaction) : gorevCmd.handleClaim(interaction, guildId, ownerId);
        return; // diğer butonlar (ör. /çal iptal) kendi komutlarındaki collector ile yönetilir
      }

      if (interaction.isStringSelectMenu()) {
        const [action, guildId, ownerId] = interaction.customId.split(':');
        if (action !== 'yardim_select' && interaction.user.id !== ownerId) return interaction.reply({ content: '🚫 Bu menü sana ait değil.', ephemeral: true });
        if (action === 'yardim_select') return yardimCmd.handleSelect(interaction);
        if (action === 'pet_select') return petCmd.handleSelect(interaction, guildId);
      }
    } catch (err) {
      logError(err, { fileName: 'events/interactionCreate.js', userId: interaction.user && interaction.user.id, serverId: interaction.guildId });
    }
  },
};