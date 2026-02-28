const axios = require("axios");
const allowedId = 6364453948;

module.exports = {
  command: ["vt"],
  run: async ({ client, message }) => {
    const senderId = parseInt(message.sender?.userId || message.senderId?.userId || message.senderId);
    if (senderId !== allowedId) return;

    const rawText = message.message?.trim();
    const parts = rawText?.split(/\s+/);
    if (!parts || parts.length < 2) {
      return client.sendMessage(message.chatId, {
        message: "❌ Masukkan link TikTok!\nContoh: <code>vt https://vt.tiktok.com/ZSm5our9N/</code>",
        parseMode: "html",
        replyTo: message.id
      });
    }

    const tiktokUrl = parts[1];

    // Validasi URL TikTok
    if (!tiktokUrl.includes("tiktok.com")) {
      return client.sendMessage(message.chatId, {
        message: "❌ Link yang Anda masukkan bukan link TikTok yang valid!",
        parseMode: "html",
        replyTo: message.id
      });
    }

    try {
      // Kirim status processing
      await client.sendMessage(message.chatId, {
        message: "⏬ *Sedang memproses video TikTok...*\nMohon tunggu sebentar.",
        parseMode: "markdown",
        replyTo: message.id
      });

      // API UTAMA: TikWM (paling stabil)
      const { data } = await axios.get(`https://tikwm.com/api/?url=${encodeURIComponent(tiktokUrl)}`, {
        timeout: 15000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (data && data.data && data.data.play) {
        const result = data.data;
        
        // Kirim video
        await client.sendFile(message.chatId, {
          file: result.play,
          caption: `✅ Video TikTok berhasil didownload!\n\n` +
                  `🕊 Powered By L7GoodID`,
          parseMode: "markdown",
          replyTo: message.id
        });
      } else {
        throw new Error("Gagal mendapatkan video dari TikWM");
      }

    } catch (err) {
      console.error("Error TikWM:", err.message);
      
      // API CADANGAN 1
      try {
        const backup1 = await axios.get(`https://www.tikwm.com/api/?url=${encodeURIComponent(tiktokUrl)}`, {
          timeout: 10000
        });
        
        if (backup1.data && backup1.data.data && backup1.data.data.play) {
          const result = backup1.data.data;
          
          await client.sendFile(message.chatId, {
            file: result.play,
            caption: `✅ Video TikTok berhasil didownload!\n\n` +
                  `🕊 Powered By L7GoodID`,
            parseMode: "markdown",
            replyTo: message.id
          });
          return;
        }
        throw new Error("Backup 1 gagal");
      } catch (backup1Err) {
        console.log("Backup 1 gagal:", backup1Err.message);
        
        // API CADANGAN 2
        try {
          const backup2 = await axios.get(`https://api.siputzx.my.id/api/d/tiktok?url=${encodeURIComponent(tiktokUrl)}`, {
            timeout: 10000
          });
          
          if (backup2.data && backup2.data.data) {
            const result = backup2.data.data;
            const videoUrl = result.play || result.video || result.nowm;
            
            if (videoUrl) {
              await client.sendFile(message.chatId, {
                file: videoUrl,
                caption: `✅ Video TikTok berhasil didownload!\n\n` +
                  `🕊 Powered By L7GoodID`,
                parseMode: "markdown",
                replyTo: message.id
              });
              return;
            }
          }
          throw new Error("Backup 2 gagal");
        } catch (backup2Err) {
          console.log("Backup 2 gagal:", backup2Err.message);
          
          // API CADANGAN 3 (SSSTik)
          try {
            const backup3 = await axios.post('https://ssstik.io/abc', {
              params: {
                url: tiktokUrl
              },
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
              }
            }, {
              timeout: 10000
            });
            
            // Response handling untuk SSSTik
            if (backup3.data && backup3.data.url) {
              await client.sendFile(message.chatId, {
                file: backup3.data.url,
                caption: `✅ *Video TikTok berhasil didownload!*`,
                parseMode: "markdown",
                replyTo: message.id
              });
              return;
            }
          } catch (backup3Err) {
            console.log("Backup 3 gagal:", backup3Err.message);
          }
        }
      }
      
      // Kirim pesan error yang informatif
      return client.sendMessage(message.chatId, {
        message: "🚫 *Gagal mendownload video TikTok*\n\n" +
                 "📌 *Penyebab:*\n" +
                 "• Link video tidak valid atau sudah dihapus\n" +
                 "• Video bersifat private\n" +
                 "• Server API sedang sibuk\n\n" +
                 "💡 *Solusi:*\n" +
                 "• Coba buka link di browser dulu\n" +
                 "• Gunakan link video lain\n" +
                 "• Coba format: vt https://www.tiktok.com/@user/video/123456\n\n" +
                 "📱 *Contoh link yang benar:*\n" +
                 "• vt https://vt.tiktok.com/ZSm5our9N/\n" +
                 "• vt https://www.tiktok.com/@mrbeast/video/7458123456789012345",
        parseMode: "markdown",
        replyTo: message.id
      });
    }
  }
};