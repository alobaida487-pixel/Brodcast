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
  console.log(`✅ تم تسجيل الـ slash commands في السيرفر: ${guildId}`);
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
      console.error(`❌ فشل تسجيل الأوامر في السيرفر ${guild.name}:`, err);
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

  const cmdInteraction = interaction as ChatInputCommandInteraction;
  const message = cmdInteraction.options.getString("message", true);
  const guild = cmdInteraction.guild;

  if (!guild) {
    await cmdInteraction.reply({
      content: "❌ هذا الأمر يعمل فقط داخل السيرفر.",
      ephemeral: true,
    });
    return;
  }

  await cmdInteraction.deferReply({ ephemeral: true });

  let successCount = 0;
  let failCount = 0;

  try {
    const members = await guild.members.fetch();

    for (const member of members.values()) {
      if (member.user.bot) continue;

      try {
        await member.send(message);
        successCount++;
        await delay(500);
      } catch {
        failCount++;
      }
    }

    await cmdInteraction.editReply(
      `✅ تم إرسال الرسالة!\n📨 نجح: ${successCount} عضو\n❌ فشل: ${failCount} عضو (ربما أغلقوا الرسائل الخاصة)`
    );
  } catch (err) {
    console.error("خطأ أثناء البرودكاست:", err);
    await cmdInteraction.editReply("❌ حدث خطأ أثناء إرسال الرسائل.");
  }
});

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

client.login(TOKEN);
