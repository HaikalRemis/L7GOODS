const axios = require("axios");
const dns = require("dns").promises;
const allowedId = 6364453948;

module.exports = {
    command: ["trackip"],
    run: async ({ client, message, args, reply }) => {
        const senderId = parseInt(message.sender?.userId || message.senderId?.userId || message.senderId);
        if (senderId !== allowedId) return;

        let ip;
        if (args && args.length > 0) {
            ip = args[0];
        } else if (message.message) {
            const parts = message.message.trim().split(/\s+/); // 1. Perbaiki: cons -> const parts
            ip = parts[1];
        }

        if (!ip) {
            return reply("❌ Mohon masukkan IP address.\nContoh: trackip 8.8.8.8");
        }

        // Validasi IPv4 (diperkuat agar lebih akurat)
        const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
        if (!ipv4Regex.test(ip)) {
            return reply("❌ Format IP address tidak valid. Masukkan IPv4 yang benar (contoh: 8.8.8.8).");
        }

        try {
            // PERINGATAN: Ganti "YOUR_ABSTRACT_API_KEY" dengan kunci API Anda yang sebenarnya dari Abstract API
            const [ipApiRes, abstractRes] = await Promise.allSettled([
                // 2. Perbaiki: typo "proxing" -> "proxy" pada parameter fields ip-api
                axios.get(`http://ip-api.com/json/${ip}?fields=status,message,continent,continentCode,country,countryCode,region,regionName,city,district,zip,lat,lon,timezone,offset,currency,isp,org,as,asname,reverse,mobile,proxy,hosting,query`),
                axios.get(`https://ipgeolocation.abstractapi.com/v1/?api_key=YOUR_ABSTRACT_API_KEY&ip_address=${ip}`)
            ]);

            let data = {};
            let enrichedData = {};

            if (ipApiRes.status === 'fulfilled' && ipApiRes.value.data.status === 'success') {
                data = ipApiRes.value.data;
            }

            if (abstractRes.status === 'fulfilled' && abstractRes.value.data) {
                enrichedData = abstractRes.value.data;
            }

            if (!data.query && !enrichedData.ip) {
                return reply("❌ Gagal mengambil data dari kedua penyedia layanan. IP mungkin tidak valid atau terjadi kesalahan jaringan.");
            }

            const finalData = {
                query: data.query || enrichedData.ip,
                continent: data.continent || enrichedData.continent,
                continentCode: data.continentCode || enrichedData.continent_code,
                country: data.country || enrichedData.country,
                countryCode: data.countryCode || enrichedData.country_code,
                region: data.regionName || enrichedData.region,
                regionCode: data.region || enrichedData.region_iso_code,
                city: data.city || enrichedData.city,
                district: data.district || enrichedData.city_district,
                zip: data.zip || enrichedData.postal_code,
                lat: data.lat || enrichedData.lat, // 3. Perbaiki: typo "le" -> "lat"
                lon: data.lon || enrichedData.longitude,
                timezone: data.timezone || enrichedData.timezone?.name, // 4. Ambil nama zona waktu yang valid dari Abstract API
                offset: data.offset || (enrichedData.timezone ? enrichedData.timezone.offset_seconds : null), // 5. Perbaiki: offset dari detik, bukan string
                currency: data.currency || enrichedData.currency?.currency_code,
                currencyName: enrichedData.currency?.currency_name,
                isp: data.isp || enrichedData.connection?.isp_name,
                org: data.org || enrichedData.connection?.organization_name,
                as: data.as || enrichedData.connection?.autonomous_system_number,
                asname: data.asname || enrichedData.connection?.autonomous_system_organization,
                reverse: data.reverse,
                mobile: data.mobile,
                proxy: data.proxy,
                hosting: data.hosting,
                security: enrichedData.security
            };

            let hostnames = [];
            if (finalData.reverse) {
                hostnames = [finalData.reverse];
            } else {
                try {
                    hostnames = await dns.reverse(finalData.query);
                } catch {
                    hostnames = ["Hostname tidak ditemukan"];
                }
            }
            const hostname = hostnames[0] || "Hostname tidak ditemukan";

            // 6. Perbaiki: sintaks template literal salah pada mapsLink
            const mapsLink = `https://www.google.com/maps/search/?api=1&query=${finalData.lat},${finalData.lon}`;
            const streetViewLink = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${finalData.lat},${finalData.lon}`;
            
            let securityInfo = "";
            if (finalData.security) {
                securityInfo = `\n\n--- Keamanan & Ancaman ---`;
                securityInfo += `\nVPN: ${finalData.security.is_vpn ? 'Ya' : 'Tidak'}`; // 7. Tambahkan "Tidak" jika false
                securityInfo += `\nProxy: ${finalData.security.is_proxy ? 'Ya' : 'Tidak'}`;
                securityInfo += `\nTor: ${finalData.security.is_tor ? 'Ya' : 'Tidak'}`;
                securityInfo += `\nBot: ${finalData.security.is_bot ? 'Ya' : 'Tidak'}`;
                securityInfo += `\nCrawler/Scraper: ${finalData.security.is_crawler ? 'Ya' : 'Tidak'}`;
                securityInfo += `\nPembuat Spam: ${finalData.security.is_spam ? 'Ya' : 'Tidak'}`;
                securityInfo += `\nAktivitas Mencurigakan: ${finalData.security.is_suspicious ? 'Ya' : 'Tidak'}`;
            }

            const connectionInfo = finalData.as ? `AS${finalData.as} (${finalData.asname || 'Tidak diketahui'})` : "Informasi AS tidak tersedia";

            const info = [
                "🌐 Informasi IP Address (Deep Trace)",
                "=====================================",
                `IP Address      : ${finalData.query}`,
                `Hostname        : ${hostname}`,
                "",
                "🌍 Lokasi Geografis",
                "------------------",
                `Benua           : ${finalData.continent || 'N/A'} (${finalData.continentCode || 'N/A'})`,
                `Negara          : ${finalData.country || 'N/A'} (${finalData.countryCode || 'N/A'})`, // 8. Perbaiki: typo "N          :" -> "Negara          :"
                `Wilayah/State   : ${finalData.region || 'N/A'} (${finalData.regionCode || 'N/A'})`,
                `Kota            : ${finalData.city || 'N/A'}`,
                `Distrik/Kecamatan: ${finalData.district || 'N/A'}`,
                `Kode Pos        : ${finalData.zip || 'N/A'}`,
                `Koordinat       : ${finalData.lat || 'N/A'}, ${finalData.lon || 'N/A'}`,
                // 9. Format offset UTC dengan benar (dari detik ke jam)
                `Zona Waktu      : ${finalData.timezone || 'N/A'} (UTC${finalData.offset >= 0 ? '+' : ''}${finalData.offset ? (finalData.offset / 3600).toFixed(1) : ''})`,
                `Mata Uang       : ${finalData.currencyName || 'N/A'} (${finalData.currency || 'N/A'})`,
                "",
                "🖧 Informasi Koneksi",
                "-------------------",
                `ISP             : ${finalData.isp || 'N/A'}`,
                `Organisasi      : ${finalData.org || 'N/A'}`,
                `Autonomous System: ${connectionInfo}`,
                `Akses Mobile    : ${finalData.mobile ? 'Ya' : 'Tidak'}`,
                `Proxy/Hosting   : ${finalData.proxy || finalData.hosting ? 'Ya' : 'Tidak'}`,
                "",
                "🔗 Link Langsung",
                "---------------",
                `Google Maps     : ${mapsLink}`,
                `Google Street View: ${streetViewLink}`,
                securityInfo,
                "",
                "====================================="
            ].join("\n");

            await reply("```" + info + "```");

        } catch (err) {
            console.error(err);
            // 10. Perbaiki: typo "adi" -> "❌" pada pesan error
            await reply("❌ Terjadi kesalahan fatal saat melacak IP. Silakan coba lagi nanti atau periksa koneksi.");
        }
    }
};
