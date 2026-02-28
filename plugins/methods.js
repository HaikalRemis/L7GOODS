const os = require("os");
const { formatSize } = require("../utils/fungsion");
const { performance } = require("perf_hooks");

const totalMem = os.totalmem();
const freeMem = os.freemem();
const usedMem = totalMem - freeMem;
const formattedUsedMem = formatSize(usedMem);
const formattedTotalMem = formatSize(totalMem);

function formatRuntime(ms) {
  let seconds = Math.floor(ms / 1000) % 60;
  let minutes = Math.floor(ms / (1000 * 60)) % 60;
  let hours = Math.floor(ms / (1000 * 60 * 60)) % 24;
  let days = Math.floor(ms / (1000 * 60 * 60 * 24));
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

let botStartTime = performance.now();

// ID kamu
const allowedId = 6364453948;

module.exports = {
  command: ["methods"],
  run: async ({ client, message, reply }) => {
    if (parseInt(message.senderId) !== allowedId) return;

    const user = await client.getEntity(message.senderId);
    const username = user.username ? `@${user.username}` : "";
    const fullName = user.firstName + (user.lastName ? ` ${user.lastName}` : "");
    const mention = username || fullName;
    const userId = user.id;
    const runtime = formatRuntime(performance.now() - botStartTime);

    const caption = `<blockquote>
╭━ <b>「⚡️Basic Plans Methods 」</b>
┃╭──────────────────
┃┃<b>オ HIGH-CF </b> 
┃┃<b>オ RAW-CF</b> 
┃┃<b>オ THUNDER</b> 
┃┃<b>オ WAF-BYPASS</b> 
┃┃<b>オ TLSX</b> 
┃╰──────────────────
╰━━━━━━━━━━━━━━━━━━━━
╭━ <b>「⚡️Vip Plans Methods 」</b>
┃╭──────────────────
┃┃<b>オ PRIV2 </b> 
┃┃<b>オ H2-FROST</b> 
┃┃<b>オ PRIVZ-ZEROST</b> 
┃┃<b>オ H2-SLASH</b> 
┃┃<b>オ BYPASSX</b> 
┃┃<b>オ BROWSERN</b> 
┃┃<b>オ TLSVIP</b> 
┃╰──────────────────
╰━━━━━━━━━━━━━━━━━━━━
╭━ <b>「⚡️Xvip Plans Methods 」</b>
┃╭──────────────────
┃┃<b>オ H2-FLOOD </b> 
┃┃<b>オ BOM-VIP</b> 
┃┃<b>オ H2-VIP</b> 
┃┃<b>オ CF-BYPASS</b> 
┃╰──────────────────
╰━━━━━━━━━━━━━━━━━━━━
</blockquote>`;

    await client.sendFile(message.chatId, {
      file: "https://files.catbox.moe/0x176h.mp4",
      caption: caption,
      parseMode: "html",
      replyTo: message.id,
    });
  },
};