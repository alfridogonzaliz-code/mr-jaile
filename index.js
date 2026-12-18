
require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

const commands = [
  new SlashCommandBuilder()
    .setName('سجن')
    .setDescription('إصدار حكم بالسجن')
    .addUserOption(o =>
      o.setName('عضو').setDescription('الشخص').setRequired(true))
    .addStringOption(o =>
      o.setName('سبب').setDescription('سبب الحكم').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('عفو-ملكي')
    .setDescription('إصدار عفو ملكي')
    .addUserOption(o =>
      o.setName('عضو').setDescription('الشخص').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('تثبيت-السجين')
    .setDescription('إعادة رتبة السجين')
    .addUserOption(o =>
      o.setName('عضو').setDescription('الشخص').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('قائمة-السجناء')
    .setDescription('عرض قائمة السجناء')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
];

function findRole(guild) {
  return guild.roles.cache.find(r => r.name.includes('السجين'));
}

function findLogChannel(guild, word) {
  return guild.channels.cache.find(c =>
    c.name.includes(word) && c.isTextBased()
  );
}

async function sendLog(guild, word, title, color, user, admin, reason = '') {
  const channel = findLogChannel(guild, word);
  if (!channel) return false;

  const embed = new EmbedBuilder()
    .setTitle(title)
    .setColor(color)
    .addFields(
      { name: 'العضو', value: `${user}` },
      { name: 'الإداري', value: `${admin}` },
      { name: 'التاريخ', value: `<t:${Math.floor(Date.now() / 1000)}:F>` }
    );

  if (reason) {
    embed.addFields({ name: 'سبب الحكم', value: reason });
  }

  await channel.send({ embeds: [embed] });
  return true;
}

client.once('ready', async () => {
  console.log(`MR || JAIL يعمل باسم ${client.user.tag}`);

  const guild = await client.guilds.fetch(process.env.GUILD_ID);
  await guild.commands.set(commands);
  console.log('تم تسجيل الأوامر');
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: 'هذا الأمر للإدارة فقط.',
      ephemeral: true
    });
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const guild = interaction.guild;
    const admin = interaction.user;

    if (interaction.commandName === 'قائمة-السجناء') {
      const role = findRole(guild);
      if (!role) return interaction.editReply('لم أجد رتبة السجين.');

      const members = await guild.members.fetch();
      const jailed = members.filter(m => m.roles.cache.has(role.id));
      const list = jailed.map(m => `• ${m}`).join('\n');

      return interaction.editReply(
        jailed.size ? `قائمة السجناء (${jailed.size}):\n${list}` : 'لا يوجد سجناء.'
      );
    }

    const user = interaction.options.getUser('عضو');
    const role = findRole(guild);

    if (!role) return interaction.editReply('لم أجد رتبة السجين.');

    const member = await guild.members.fetch(user.id);
    const botMember = await guild.members.fetchMe();

    if (role.position >= botMember.roles.highest.position) {
      return interaction.editReply('ارفع رتبة البوت فوق رتبة السجين.');
    }

    if (interaction.commandName === 'سجن') {
      const reason = interaction.options.getString('سبب');
      await member.roles.add(role, reason);

      const logged = await sendLog(
        guild, 'الأحكام', '⚖️ صدور حكم بالسجن',
        0xCC3333, user, admin, reason
      );

      return interaction.editReply(
        `تم سجن ${user}.${logged ? ' تم تسجيل الحكم.' : ' لم أجد روم سجل الأحكام.'}`
      );
    }

    if (interaction.commandName === 'عفو-ملكي') {
      if (!member.roles.cache.has(role.id)) {
        return interaction.editReply('هذا العضو ليس مسجوناً.');
      }

      await member.roles.remove(role, 'عفو ملكي');

      const logged = await sendLog(
        guild, 'العفو', '👑 صدور عفو ملكي',
        0xD4AF37, user, admin
      );

      return interaction.editReply(
        `تم العفو عن ${user}.${logged ? ' تم تسجيل العفو.' : ' لم أجد روم سجل العفو.'}`
      );
    }

    if (interaction.commandName === 'تثبيت-السجين') {
      await member.roles.add(role, 'إعادة تثبيت رتبة السجين');
      return interaction.editReply(`تم تثبيت رتبة السجين على ${user}.`);
    }

  } catch (error) {
    console.error(error);
    return interaction.editReply(`حدث خطأ: ${error.message}`);
  }
});

client.login(process.env.DISCORD_TOKEN);
