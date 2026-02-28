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
  command: ["menu"],
  run: async ({ client, message, reply }) => {
    if (parseInt(message.senderId) !== allowedId) return;

    const user = await client.getEntity(message.senderId);
    const username = user.username ? `@${user.username}` : "";
    const fullName = user.firstName + (user.lastName ? ` ${user.lastName}` : "");
    const mention = username || fullName;
    const userId = user.id;
    const runtime = formatRuntime(performance.now() - botStartTime);

    const caption = `<blockquote>
┏── <b>「 𝗜𝗡𝗙𝗢𝗥𝗠𝗔𝗧𝗜𝗢𝗡 」<b>
┃  <b>🙎‍♂️𝐃𝐞𝐯𝐞𝐥𝐨𝐩𝐞𝐝 : @L7GoodID<b>
┃  <b>🪪𝐍𝐚𝐦𝐞 : L7GoodID Stresser<b>
┃  <b>👤𝐔𝐬𝐞𝐫 : ${mention}<b>
┃  <b>🟢𝐕𝐞𝐫𝐬𝐢𝐨𝐧 : Xvip<b>
┃  <b>⏱️𝐑𝐮𝐧𝐓𝐢𝐦𝐞 : ${runtime}<b>
┗───────────────────
┏── <b>「 COMAND TOOLS 」<b>
┃
┃<b>➻ 💫 Showing Methods<b>
┃<b>➖️ methods<b> - showing methods L7<b>
┃<b>➖️ layer4-methods - showing methods L4<b>
┃<b>➖️ menu - showing ALL Menu<b>
┃
┃<b>➻ ⚒️ Tools Comands<b>
┃<b>➖️ paramscan - looking for vulnerabilities in urls<b>
┃<b>➖️ scan - scanner protection for website<b>
┃<b>➖️ vt - tiktok downloaders<b>
┃
┃<b>➻ 🔎 Osint Tools<b>
┃<b>➖️ trackip - search for address information<b>
┃<b>➖️ ping - show how much RAM<b>
┗───────────────────────


</blockquote>`;

    await client.sendFile(message.chatId, {
      file: "https://files.catbox.moe/0x176h.mp4",
      caption: caption,
      parseMode: "html",
      replyTo: message.id,
    });
  },
};