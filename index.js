import dotenv from "dotenv";
dotenv.config();

import { Telegraf, Markup } from "telegraf";

const BOT_TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID);
const VIP_CHAT_ID = Number(process.env.VIP_CHAT_ID);

const bot = new Telegraf(BOT_TOKEN);

// vaqtinchalik saqlash
const users = {};
const subscriptions = {};

// Tarif matni
const PRICE_TEXT = (plan) => `
${plan === "month" ? "💎 *OYLIK VIP — 5$ / 30 kun*" : "👑 *YILLIK VIP — 45$ / 365 kun*"}

💰 To‘lov usullari:

🟢 *USDT (BEP20)*  
\`0x70aa31c6e4ddcc2da1fb1186933178ff1aa69f54\`

🟢 *USDT (TRC20)*  
\`TYxUGfMReHfGaFxq9tPsvadEsuLmmBkYxP\`

💳 *HUMO / Uzcard*  
\`6262 5700 5257 2445\`

To‘lovdan so‘ng *skrinshet yoki TXID* yuboring.
`;

// /start
bot.start((ctx) => {
  ctx.reply(
    "Assalomu alaykum! VIP botga xush kelibsiz. Quyidagi tugmalar orqali tanlang 👇",
    Markup.keyboard([
      ["💎 Oylik VIP — 5$"],
      ["👑 Yillik VIP — 45$"],
      ["👨‍💼 Admin bilan bog‘lanish"],
      ["❌ Obunani bekor qilish"]
    ])
    .resize()
  );
});

// Tugmalar handlerlari
bot.hears("💎 Oylik VIP — 5$", async (ctx) => {
  users[ctx.from.id] = { state: "WAITING_PAYMENT", plan: "month" };
  await ctx.replyWithMarkdown(PRICE_TEXT("month"));
});

bot.hears("👑 Yillik VIP — 45$", async (ctx) => {
  users[ctx.from.id] = { state: "WAITING_PAYMENT", plan: "year" };
  await ctx.replyWithMarkdown(PRICE_TEXT("year"));
});

bot.hears("👨‍💼 Admin bilan bog‘lanish", async (ctx) => {
  await ctx.reply(`👨‍💼 Admin bilan bog‘lanish: [Click](https://t.me/ADMIN_USERNAME)`, { parse_mode: "Markdown" });
});

bot.hears("❌ Obunani bekor qilish", async (ctx) => {
  const userId = ctx.from.id;
  if (!subscriptions[userId]) {
    await ctx.reply("Sizda obuna mavjud emas.");
  } else {
    delete subscriptions[userId];
    await ctx.reply("✅ Obunangiz bekor qilindi.");
  }
});

// Isbot qabul qilish
bot.on("message", async (ctx) => {
  const userId = ctx.from.id;
  if (!users[userId] || users[userId].state !== "WAITING_PAYMENT") return;

  users[userId].state = "PENDING";

  await bot.telegram.sendMessage(
    ADMIN_ID,
    `🆕 Yangi to‘lov\nUser ID: ${userId}`,
    Markup.inlineKeyboard([
      Markup.button.callback("✅ Tasdiqlash", `APPROVE_${userId}`),
      Markup.button.callback("❌ Rad etish", `REJECT_${userId}`)
    ])
  );

  if (ctx.message.photo) {
    await bot.telegram.sendPhoto(
      ADMIN_ID,
      ctx.message.photo.at(-1).file_id
    );
  } else {
    await bot.telegram.sendMessage(
      ADMIN_ID,
      ctx.message.text || "Isbot yuborildi"
    );
  }

  await ctx.reply("⏳ To‘lov tekshiruvda. Iltimos kuting.");
});

// Admin tasdiqlash
bot.action(/APPROVE_(\d+)/, async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return;

  const userId = Number(ctx.match[1]);
  const plan = users[userId]?.plan;
  const days = plan === "year" ? 365 : 30;
  const expiry = Math.floor(Date.now() / 1000) + days * 24 * 60 * 60;

  subscriptions[userId] = expiry;

  const invite = await bot.telegram.createChatInviteLink(VIP_CHAT_ID, {
    expire_date: expiry,
    member_limit: 1,
  });

  await bot.telegram.sendMessage(
    userId,
    `✅ *To‘lov tasdiqlandi!*\n
📦 Tarif: ${plan === "year" ? "Yillik (45$)" : "Oylik (5$)"}
📅 Muddati: ${days} kun

🔗 VIP kanal linki:
${invite.invite_link}`,
    { parse_mode: "Markdown" }
  );

  users[userId].state = "APPROVED";
  await ctx.editMessageText(`✅ Tasdiqlandi (${days} kun)`);
});

// Rad etish
bot.action(/REJECT_(\d+)/, async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return;

  const userId = Number(ctx.match[1]);
  users[userId].state = "REJECTED";

  await bot.telegram.sendMessage(
    userId,
    "❌ To‘lov rad etildi. Iltimos, admin bilan bog‘laning."
  );

  await ctx.editMessageText("❌ Rad etildi");
});

// Ishga tushirish
bot.launch();
console.log("🤖 VIP bot ishga tushdi");

// Bot to‘xtaganda
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
