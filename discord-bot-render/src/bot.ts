import {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  ActivityType,
} from "discord.js";

const TOKEN = process.env["DISCORD_BOT_TOKEN"];
const APPLICATION_ID = process.env["DISCORD_APPLICATION_ID"];

if (!TOKEN) throw new Error("DISCORD_BOT_TOKEN is required");
if (!APPLICATION_ID) throw new Error("DISCORD_APPLICATION_ID is required");

const commands = [
  new SlashCommandBuilder()
    .setName("broadcast")
    .setDescription("إرسال رسالة لجميع أعضاء السيرفر بالخاص")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((option) =>
      option
        .setName("message")
        .setDescription("الرسالة التي تريد إرسالها")
        .setRequired(true)
    )
    .toJSON(),
];

async function registerCommands(guildId: string) {
  const rest = new REST({ version: "10" }).setToken(TOKEN!);
  await rest.put(Routes.applicationGuildCommands(APPLICATION_ID!, guildId), {
    body: commands,
  });
  console.log(`✅ تم تسجيل الأوامر في السيرفر: ${guildId}`);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ],
});

client.once("clientReady", async () => {
  console.log(`✅ البوت شغّال باسم: ${client.user?.tag}`);

  client.user?.setPresence({
    activities: [
      {
        name: "Respect Town",
        type: ActivityType.Streaming,
        url: "https://www.twitch.tv/respecttown",
      },
    ],
    status: "online",
  });

  for (const guild of client.guilds.cache.values()) {
    try {
      await registerCommands(guild.id);
    } catch (err) {
      console.error(`❌ فشل تسجيل الأوامر في ${guild.name}:`, err);
    }
  }
});

client.on("guildCreate", async (guild) => {
  try {
    await registerCommands(guild.id);
  } catch (err) {
    console.error(`❌ فشل تسجيل الأوامر في السيرفر الجديد ${guild.name}:`, err);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== "broadcast") return;

  const cmd = interaction as ChatInputCommandInteraction;
  const message = cmd.options.getString("message", true);
  const guild = cmd.guild;

  if (!guild) {
    await cmd.reply({ content: "❌ هذا الأمر يعمل داخل السيرفر فقط.", ephemeral: true });
    return;
  }

  await cmd.deferReply({ ephemeral: true });

  let successCount = 0;
  let failCount = 0;

  try {
    const members = await guild.members.fetch();
    for (const member of members.values()) {
      if (member.user.bot) continue;
      try {
        await member.send(message);
        successCount++;
        await new Promise((r) => setTimeout(r, 500));
      } catch {
        failCount++;
      }
    }
    await cmd.editReply(
      `✅ تم إرسال الرسالة!\n📨 نجح: ${successCount} عضو\n❌ فشل: ${failCount} عضو (أغلقوا الرسائل الخاصة)`
    );
  } catch (err) {
    console.error("خطأ أثناء البرودكاست:", err);
    await cmd.editReply("❌ حدث خطأ أثناء الإرسال.");
  }
});

client.login(TOKEN);
