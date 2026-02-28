const fs = require("fs");
const path = require("path");
const axios = require("axios");
const https = require("https");

const allowedId = 6364453948;

module.exports = {
  command: ["paramscan", "pscan", "parameter"],
  run: async ({ client, message, args, reply }) => {
    const senderId = parseInt(message.sender?.userId || message.senderId?.userId || message.senderId);
    if (senderId !== allowedId) return;

    // Parse arguments
    let url, wordlist;
    if (args && args.length > 0) {
      url = args[0].toLowerCase();
      wordlist = args[1] || "common";
    } else if (message.message) {
      const parts = message.message.trim().split(/\s+/);
      url = parts[1]?.toLowerCase();
      wordlist = parts[2] || "common";
    }

    if (!url) {
      return reply(`📋 *PARAMETER SCANNER USAGE*
      
Contoh penggunaan:
• paramscan https://target.com
• paramscan https://target.com api
• paramscan https://target.com custom,/path/to/wordlist.txt

Wordlist bawaan:
• common    - 50 parameter umum
• api       - 100 parameter API
• sensitive - 100 parameter sensitif
• all       - 250+ parameter lengkap

Format URL:
• https://target.com/page
• https://target.com/api/endpoint`);
    }

    // Pastikan URL memiliki format yang benar
    if (!url.startsWith('http')) {
      url = 'https://' + url;
    }

    const filename = `paramscan-${Date.now()}-${url.replace(/[^a-z0-9]/gi, '-')}.txt`;
    const reportFile = `paramreport-${Date.now()}-${url.replace(/[^a-z0-9]/gi, '-')}.json`;
    const filepath = path.join(__dirname, "..", "temp", filename);
    const reportPath = path.join(__dirname, "..", "temp", reportFile);

    try {
      await reply(`🔍 *PARAMETER SCANNER*
      
Target: ${url}
Mode: ${wordlist}
Status: Menginisialisasi scanner...`);

      // ==================== WORDLIST GENERATOR ====================
      const wordlists = {
        common: [
          "id", "q", "s", "search", "query", "page", "limit", "offset",
          "sort", "order", "filter", "type", "category", "tag", "lang",
          "callback", "format", "view", "action", "method", "do", "task",
          "debug", "test", "token", "key", "api", "version", "v",
          "user", "username", "email", "name", "title", "slug",
          "date", "time", "from", "to", "start", "end", "range",
          "width", "height", "size", "color", "mode", "theme", "style"
        ],
        
        api: [
          // API Parameters
          "api_key", "apikey", "key", "token", "access_token", "secret",
          "client_id", "client_secret", "app_id", "app_secret",
          "user_id", "uid", "uuid", "guid", "session_id", "sid",
          "auth", "authorization", "bearer", "jwt", "oauth_token",
          "grant_type", "scope", "redirect_uri", "response_type",
          "code", "state", "nonce", "timestamp", "expires", "signature",
          "hmac", "hash", "digest", "algorithm", "encryption",
          "format", "callback", "jsonp", "xml", "yaml",
          "fields", "include", "exclude", "expand", "embed",
          "order_by", "order_dir", "group_by", "having",
          "distinct", "count", "sum", "avg", "min", "max"
        ],
        
        sensitive: [
          // Sensitive Parameters
          "password", "pass", "pwd", "secret", "pin", "otp", "code",
          "credit_card", "cc", "card", "cvv", "cvc", "expiry",
          "ssn", "social", "tax_id", "nin", "passport",
          "bank_account", "iban", "swift", "routing",
          "private_key", "private", "pem", "key", "cert",
          "admin", "root", "sudo", "su", "superuser",
          "config", "configuration", "settings", "setup",
          "backup", "dump", "export", "import", "clone",
          "delete", "remove", "drop", "truncate", "purge",
          "update", "insert", "upsert", "replace", "merge",
          "execute", "eval", "exec", "system", "shell",
          "command", "cmd", "bash", "sh", "powershell"
        ],
        
        all: [] // Akan diisi dengan gabungan semua
      };
      
      // Gabungkan semua wordlist untuk mode "all"
      wordlists.all = [
        ...new Set([
          ...wordlists.common,
          ...wordlists.api,
          ...wordlists.sensitive,
          // Tambahan parameter khusus
          "redirect", "return", "return_url", "return_to", "next",
          "referer", "referrer", "source", "origin",
          "url", "uri", "path", "route", "destination",
          "file", "filename", "upload", "download", "attachment",
          "image", "img", "photo", "picture", "avatar",
          "document", "doc", "pdf", "csv", "xls",
          "data", "info", "detail", "metadata", "meta",
          "preview", "thumbnail", "thumb", "icon",
          "content", "body", "payload", "message", "text",
          "html", "markdown", "bbcode", "richtext",
          "latitude", "longitude", "lat", "lng", "location",
          "address", "city", "country", "zip", "postal",
          "phone", "mobile", "tel", "fax", "whatsapp",
          "social", "facebook", "twitter", "instagram", "linkedin",
          "website", "blog", "portfolio", "profile",
          "status", "state", "active", "enabled", "disabled",
          "verified", "confirmed", "valid", "invalid",
          "role", "permission", "rights", "access", "privilege",
          "group", "team", "organization", "company", "department"
        ])
      ];

      const parameters = wordlists[wordlist] || wordlists.common;
      
      await reply(`📡 *SCANNING PARAMETERS*
      
Target: ${url}
Total Parameter: ${parameters.length}
Metode: GET
Mode: ${wordlist}

Memulai scanning... Mohon tunggu.`);

      // ==================== SCANNER ENGINE ====================
      const results = {
        url: url,
        timestamp: new Date().toISOString(),
        wordlist: wordlist,
        totalParameters: parameters.length,
        found: [],
        interesting: [],
        potentialVulnerabilities: [],
        timing: {}
      };

      const startTime = Date.now();
      const found = [];
      const interesting = [];
      
      // Buat instance axios dengan konfigurasi khusus
      const axiosInstance = axios.create({
        timeout: 5000,
        maxRedirects: 5,
        validateStatus: false, // Terima semua status code
        httpsAgent: new https.Agent({ rejectUnauthorized: false })
      });

      // Scan parameters dengan batch processing
      const batchSize = 5;
      for (let i = 0; i < parameters.length; i += batchSize) {
        const batch = parameters.slice(i, i + batchSize);
        const batchPromises = batch.map(async (param) => {
          try {
            const testUrl = new URL(url);
            
            // Tambah parameter ke URL
            if (testUrl.search) {
              testUrl.search += `&${param}=test123`;
            } else {
              testUrl.search = `?${param}=test123`;
            }
            
            const finalUrl = testUrl.toString();
            const response = await axiosInstance.get(finalUrl);
            
            // Analisis respons
            const result = {
              parameter: param,
              url: finalUrl,
              statusCode: response.status,
              statusText: response.statusText,
              contentType: response.headers['content-type'],
              contentLength: response.headers['content-length'] || response.data?.length || 0,
              responseTime: response.headers['x-response-time'] || null,
              server: response.headers['server'],
              interesting: false,
              reason: []
            };

            // Deteksi parameter yang menarik/rentan
            const dataStr = JSON.stringify(response.data || '').toLowerCase();
            
            // Parameter reflected (berpotensi XSS)
            if (dataStr.includes('test123')) {
              result.interesting = true;
              result.reason.push('reflected_value');
              interesting.push(param);
            }
            
            // Status code menarik
            if (response.status === 200 && response.data) {
              result.interesting = true;
              result.reason.push('valid_response');
            }
            
            if (response.status === 403) {
              result.interesting = true;
              result.reason.push('blocked_by_waf');
            }
            
            if (response.status === 500) {
              result.interesting = true;
              result.reason.push('server_error');
              results.potentialVulnerabilities.push({
                type: 'Internal Server Error',
                parameter: param,
                url: finalUrl
              });
            }
            
            // Deteksi error messages
            if (dataStr.includes('sql') || dataStr.includes('mysql') || dataStr.includes('database')) {
              result.interesting = true;
              result.reason.push('sql_error');
              results.potentialVulnerabilities.push({
                type: 'SQL Injection',
                parameter: param,
                url: finalUrl
              });
            }
            
            if (dataStr.includes('warning') || dataStr.includes('notice') || dataStr.includes('error')) {
              result.interesting = true;
              result.reason.push('php_error');
            }
            
            if (dataStr.includes('stack trace') || dataStr.includes('at ') && dataStr.includes('.js')) {
              result.interesting = true;
              result.reason.push('stack_trace');
            }
            
            // Content-Type menarik
            if (response.headers['content-type']?.includes('json')) {
              result.interesting = true;
              result.reason.push('json_response');
            }
            
            if (response.headers['content-type']?.includes('xml')) {
              result.interesting = true;
              result.reason.push('xml_response');
            }
            
            // Header keamanan
            const securityHeaders = ['x-frame-options', 'content-security-policy', 'x-xss-protection'];
            securityHeaders.forEach(header => {
              if (response.headers[header]) {
                result[`has_${header}`] = true;
              }
            });

            return result;
            
          } catch (error) {
            // Timeout atau koneksi error
            if (error.code === 'ECONNABORTED') {
              return {
                parameter: param,
                error: 'timeout',
                interesting: false
              };
            }
            return {
              parameter: param,
              error: error.message,
              interesting: false
            };
          }
        });

        const batchResults = await Promise.all(batchPromises);
        
        // Filter hasil yang menarik
        batchResults.forEach(result => {
          if (result.interesting) {
            interesting.push(result.parameter);
            results.interesting.push(result);
          } else if (result.statusCode === 200) {
            found.push(result.parameter);
            results.found.push(result);
          }
        });

        // Progress update setiap 20 parameter
        if ((i + batchSize) % 20 === 0 || i + batchSize >= parameters.length) {
          const progress = Math.min(i + batchSize, parameters.length);
          await reply(`⏳ Progress: ${progress}/${parameters.length}
Ditemukan: ${found.length}
Menarik: ${interesting.length}`);
        }

        // Delay antar batch untuk menghindari rate limit
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      results.timing.totalTime = ((Date.now() - startTime) / 1000).toFixed(2) + 's';
      results.summary = {
        totalScanned: parameters.length,
        parametersFound: found.length,
        interestingParameters: interesting.length,
        potentialVulnerabilities: results.potentialVulnerabilities.length
      };

      // ==================== GENERATE REPORT ====================
      const report = [];
      report.push('='.repeat(60));
      report.push('PARAMETER SCANNER REPORT');
      report.push('='.repeat(60));
      report.push('');
      report.push(`Target: ${url}`);
      report.push(`Scan Time: ${results.timestamp}`);
      report.push(`Duration: ${results.timing.totalTime}`);
      report.push(`Wordlist: ${wordlist} (${parameters.length} parameters)`);
      report.push('');
      report.push('📊 SUMMARY');
      report.push('─'.repeat(40));
      report.push(`Parameters Found: ${found.length}`);
      report.push(`Interesting Parameters: ${interesting.length}`);
      report.push(`Potential Vulnerabilities: ${results.potentialVulnerabilities.length}`);
      report.push('');
      
      if (interesting.length > 0) {
        report.push('🔥 INTERESTING PARAMETERS');
        report.push('─'.repeat(40));
        results.interesting.forEach(r => {
          report.push(`\n• ${r.parameter}`);
          report.push(`  URL: ${r.url}`);
          report.push(`  Status: ${r.statusCode} ${r.statusText || ''}`);
          report.push(`  Type: ${r.contentType || 'unknown'}`);
          report.push(`  Issues: ${r.reason?.join(', ') || 'none'}`);
        });
        report.push('');
      }
      
      if (found.length > 0) {
        report.push('📋 VALID PARAMETERS');
        report.push('─'.repeat(40));
        report.push(found.join(', '));
        report.push('');
      }
      
      if (results.potentialVulnerabilities.length > 0) {
        report.push('⚠️ POTENTIAL VULNERABILITIES');
        report.push('─'.repeat(40));
        results.potentialVulnerabilities.forEach(v => {
          report.push(`• ${v.type} on parameter: ${v.parameter}`);
          report.push(`  ${v.url}`);
        });
        report.push('');
      }
      
      report.push('='.repeat(60));
      report.push('SCAN COMPLETED');

      // ==================== SAVE & SEND RESULTS ====================
      fs.mkdirSync(path.dirname(filepath), { recursive: true });
      
      // Save text report
      fs.writeFileSync(filepath, report.join('\n'));
      
      // Save JSON report
      fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));

      // Kirim hasil
      await client.sendFile(message.chatId || message.peerId, {
        file: filepath,
        caption: `✅ *PARAMETER SCAN COMPLETED*

Target: ${url}
Parameters: ${parameters.length}
Found: ${found.length}
Interesting: ${interesting.length}
Vulnerabilities: ${results.potentialVulnerabilities.length}
Duration: ${results.timing.totalTime}

📁 Report saved: ${filename}`,
      });

      // Kirim JSON report jika ada temuan menarik
      if (results.interesting.length > 0 || results.potentialVulnerabilities.length > 0) {
        await client.sendFile(message.chatId || message.peerId, {
          file: reportPath,
          caption: `🔍 *DETAILED JSON REPORT*
Berisi informasi lengkap parameter dan potensi kerentanan.`,
        });
      }

      // Cleanup
      fs.unlinkSync(filepath);
      fs.unlinkSync(reportPath);

    } catch (err) {
      console.error("Parameter Scanner Error:", err);
      
      let errorMessage = "❌ Terjadi kesalahan saat scanning.";
      if (err.code === 'ENOTFOUND') {
        errorMessage = "❌ Domain tidak ditemukan. Periksa URL.";
      } else if (err.code === 'ECONNREFUSED') {
        errorMessage = "❌ Koneksi ditolak. Server mungkin down.";
      } else if (err.response?.status === 403) {
        errorMessage = "❌ Akses ditolak (403). Mungkin dilindungi WAF.";
      } else if (err.response?.status === 404) {
        errorMessage = "❌ Halaman tidak ditemukan (404).";
      }
      
      reply(errorMessage);
      
      // Cleanup jika file ada
      try {
        if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
        if (fs.existsSync(reportPath)) fs.unlinkSync(reportPath);
      } catch (e) {}
    }
  }
};