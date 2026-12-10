const http = require("http");
const TelegramBot = require("node-telegram-bot-api");

const BOT_TOKEN = process.env.BOT_TOKEN || "";
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || "8947795339";
const BUY_RATE_INR = Number(process.env.BUY_RATE_INR || 96);
const TRC20_ADDRESS = process.env.TRC20_ADDRESS || "TSetAdminTRC20AddressHere123456789";
const SUPPORT_USERNAME = "Hacker_unx19";
const SUPPORT_URL = `https://t.me/${SUPPORT_USERNAME}`;
const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Pay2Pay Bot Alive");
}).listen(PORT);

if (!BOT_TOKEN) {
  console.error("Set BOT_TOKEN environment variable");
  process.exit(1);
}

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const usersById = new Map();
const referralsByInviter = new Map();

function getRefCode(userId) {
  const digits = String(userId).replace(/\D/g, "").padStart(6, "0").slice(-6);
  return `REF-${digits}`;
}

function mainKeyboard() {
  return {
    reply_markup: {
      keyboard: [
        [{ text: "Buy Rate" }, { text: "My Referral" }],
        [{ text: "Deposit Info" }, { text: "UPI Setup" }],
        [{ text: "Support" }]
      ],
      resize_keyboard: true
    }
  };
}

async function notifyAdmin(text) {
  if (!ADMIN_CHAT_ID) return;
  try {
    await bot.sendMessage(ADMIN_CHAT_ID, text);
  } catch (err) {
    console.warn("Admin notify failed:", err.message);
  }
}

async function sendWelcome(chatId, from, payload = "") {
  const userId = from.id;
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Customer";
  const isNew = !usersById.has(userId);
  usersById.set(userId, { userId, chatId, name, refCode: getRefCode(userId) });

  let referredBy = null;
  if (payload && payload !== String(userId)) {
    referredBy = payload;
    const list = referralsByInviter.get(payload) || [];
    if (!list.some((item) => item.userId === userId)) {
      list.push({ userId, name });
      referralsByInviter.set(payload, list);
    }
  }

  await bot.sendMessage(
    chatId,
    `Welcome ${name}! / स्वागत है ${name}!\nWelcome to Pay2Pay. / Pay2Pay में आपका स्वागत है।\n\n` +
      `• Buy Rate / खरीद दर: ₹${BUY_RATE_INR.toFixed(2)} / USDT\n` +
      `• Referral Reward / रेफरल बोनस: ₹100 per invite\n` +
      `• Your Code / आपका कोड: ${getRefCode(userId)}\n\n` +
      `Tap a button below for details: / विवरण के लिए नीचे दिए गए बटन दबाएं:`,
    mainKeyboard()
  );

  if (isNew || referredBy) {
    await notifyAdmin(
      `🤖 Pay2Pay Bot ${isNew ? "New Customer" : "Referral Hit"}\n` +
        `Name: ${name} (${userId})\n` +
        `Code: ${getRefCode(userId)}\n` +
        `Ref Payload: ${referredBy || "None"}`
    );
  }
}

async function sendRate(chatId) {
  await bot.sendMessage(
    chatId,
    `💹 Pay2Pay Buy Rate / खरीद दर\n\n` +
      `Current Buy Rate / वर्तमान खरीद दर: ₹${BUY_RATE_INR.toFixed(2)} per USDT`,
    mainKeyboard()
  );
}

async function sendReferral(chatId, from) {
  const code = getRefCode(from.id);
  const tracked = referralsByInviter.get(code) || [];
  await bot.sendMessage(
    chatId,
    `👥 Pay2Pay Referral / रेफरल\n\n` +
      `• Reward / बोनस: ₹100 per invite\n` +
      `• Your Code / आपका कोड: ${code}\n` +
      `• Tracked Joins / जुड़े लोग: ${tracked.length}\n` +
      `• Tracked Bonus / कुल बोनस: ₹${tracked.length * 100}`,
    mainKeyboard()
  );
}

async function sendDepositInfo(chatId) {
  await bot.sendMessage(
    chatId,
    `💰 Pay2Pay Deposit Info / डिपॉजिट जानकारी\n\n` +
      `• Buy Rate / खरीद दर: ₹${BUY_RATE_INR.toFixed(2)} / USDT\n` +
      `• Network / नेटवर्क: TRC20\n` +
      `• Address / पता: ${TRC20_ADDRESS}\n` +
      `• Timer Window / समय सीमा: 30 minutes`,
    mainKeyboard()
  );
}

async function sendUpiSetup(chatId) {
  await bot.sendMessage(
    chatId,
    `🏦 Pay2Pay UPI Setup / UPI सेटअप\n\n` +
      `1. Open the UPI tab in the app and tap + Add UPI. / ऐप में UPI टैब खोलें और + Add UPI दबाएं।\n` +
      `2. Select your UPI app and enter the Holder Name. / अपना UPI ऐप चुनें और खाताधारक का नाम दर्ज करें।\n` +
      `3. Enter your UPI ID and confirm with your 4-digit MPIN. / अपनी UPI ID डालें और 4-अंकों का MPIN कन्फर्म करें।`,
    mainKeyboard()
  );
}

async function sendSupport(chatId) {
  await bot.sendMessage(
    chatId,
    `🛟 Pay2Pay Support / सहायता\n\n` +
      `Contact / संपर्क: @${SUPPORT_USERNAME}\n` +
      `Link / लिंक: ${SUPPORT_URL}`,
    mainKeyboard()
  );
}

bot.onText(/\/start(?:\s+(.+))?/, (msg, match) => {
  const payload = (match && match[1] ? match[1] : "").trim();
  sendWelcome(msg.chat.id, msg.from || {}, payload);
});

bot.onText(/\/rate/, (msg) => sendRate(msg.chat.id));
bot.onText(/\/referral/, (msg) => sendReferral(msg.chat.id, msg.from || {}));
bot.onText(/\/deposit/, (msg) => sendDepositInfo(msg.chat.id));
bot.onText(/\/upi/, (msg) => sendUpiSetup(msg.chat.id));
bot.onText(/\/support/, (msg) => sendSupport(msg.chat.id));

bot.on("message", async (msg) => {
  if (!msg.text || msg.text.startsWith("/")) return;
  const text = msg.text.trim().toLowerCase();
  const chatId = msg.chat.id;

  if (text === "buy rate" || text.includes("rate")) return sendRate(chatId);
  if (text === "my referral" || text.includes("ref")) return sendReferral(chatId, msg.from || {});
  if (text === "deposit info" || text.includes("deposit") || text.includes("trc20")) {
    return sendDepositInfo(chatId);
  }
  if (text === "upi setup" || text.includes("upi") || text.includes("mpin")) {
    return sendUpiSetup(chatId);
  }
  if (text === "support" || text.includes("help")) return sendSupport(chatId);
  if (text === "hi" || text === "hello" || text === "namaste") {
    return sendWelcome(chatId, msg.from || {});
  }

  await bot.sendMessage(
    chatId,
    `Automatic reply active! Please select an option below or contact @${SUPPORT_USERNAME}.\n` +
      `ऑटोमैटिक रिप्लाई चालू है! कृपया नीचे दिए गए विकल्प चुनें या @${SUPPORT_USERNAME} से संपर्क करें।`,
    mainKeyboard()
  );
});

bot.on("polling_error", (err) => console.error("Polling error:", err.message));
console.log("Pay2Pay auto-reply bot is running...");
