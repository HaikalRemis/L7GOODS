const allowedId = 6364453948;
const axios = require('axios');
const dns = require('dns').promises;
const net = require('net');

// ────────────────[ PORT SCANNER ]────────────────

function checkPort(host, port, timeout = 2000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve({ port, open: false });
      }
    }, timeout);

    socket.on('connect', () => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        socket.destroy();
        resolve({ port, open: true });
      }
    });

    socket.on('error', () => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve({ port, open: false });
      }
    });

    socket.connect(port, host);
  });
}

async function scanCommonPorts(ip) {
  const ports = [21, 22, 25, 53, 80, 443, 3306, 5432, 6379, 27017];
  const results = await Promise.all(ports.map(p => checkPort(ip, p, 2500)));
  return results.filter(r => r.open).map(r => r.port);
}

// ────────────────[ UTILS ]────────────────

async function getIpFromDomain(domain) {
  try {
    const clean = domain.replace(/^https?:\/\//, '').split('/')[0].toLowerCase();
    const ips = await dns.resolve4(clean);
    return ips[0] || null;
  } catch {
    return null;
  }
}

async function fetchGeolocation(ip) {
  try {
    const res = await axios.get(`http://ip-api.com/json/${ip}`, { timeout: 8000 });
    return res.data.status === 'success' ? res.data : {};
  } catch {
    return {};
  }
}

async function fetchFullResponse(url) {
  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; RobzBot/1.0)' };
  try {
    const res = await axios.get(url, { timeout: 12000, headers, maxRedirects: 3 });
    return {
      finalUrl: res.request.res.responseUrl || url,
      status: res.status,
      headers: res.headers,
      body: res.data
    };
  } catch (e) {
    return {
      finalUrl: e.response?.request?.res?.responseUrl || url,
      status: e.response?.status || 0,
      headers: e.response?.headers || {},
      body: e.response?.data || ''
    };
  }
}

function detectProtection(status, headers, body, finalUrl) {
  const lowerBody = body.toLowerCase();
  const lowerUrl = finalUrl.toLowerCase();

  return {
    cloudflare: headers['server'] === 'cloudflare' || lowerBody.includes('cf-ray') || lowerUrl.includes('/cdn-cgi/'),
    sucuri: headers['x-sucuri-id'] || lowerBody.includes('sucuri') || lowerBody.includes('cloudproxy'),
    imperva: headers['x-iinfo'] || /incapsula/i.test(headers['x-cdn'] || '') || lowerBody.includes('imperva'),
    akamai: headers['server'] === 'AkamaiGHost' || lowerBody.includes('akamai'),
    awsWaf: headers['x-amz-cf-id'] || (lowerUrl.includes('.amazonaws.com') && [403, 406].includes(status)),
    fastly: headers['server'] === 'Fastly' || !!headers['x-fastly-request-id'],
    ddosGuard: headers['server'] === 'ddos-guard' || lowerBody.includes('ddos-guard'),
    bunnyCDN: headers['server'] === 'BunnyCDN' || lowerBody.includes('bunny.net'),
    wordfence: lowerBody.includes('wordfence'),
    recaptcha: /google\.com\/recaptcha/.test(body),
    hcaptcha: /hcaptcha\.com/.test(body),
    jsChallenge: /setTimeout.*?cf_chl_/i.test(body),
    rateLimit: status === 429,
    firewallBlock: [403, 406, 429].includes(status),
    captchaChallenge: /interstitial|verify.*?human/i.test(lowerBody)
  };
}

// ────────────────[ REPORT BUILDER ]────────────────

function buildReport(url, ip, geo, status, protections, openPorts) {
  const p = protections;
  const detected = [];
  if (p.cloudflare) detected.push('☁️ Cloudflare');
  if (p.sucuri) detected.push('🛡️ Sucuri WAF');
  if (p.imperva) detected.push('🛡️ Imperva / Incapsula');
  if (p.akamai) detected.push('🌐 Akamai');
  if (p.awsWaf) detected.push('🛡️ AWS WAF');
  if (p.fastly) detected.push('⚡ Fastly');
  if (p.ddosGuard) detected.push('🔥 DDoS-Guard');
  if (p.bunnyCDN) detected.push('🐇 BunnyCDN');
  if (p.wordfence) detected.push('🔒 Wordfence');
  if (p.recaptcha) detected.push('🤖 Google reCAPTCHA');
  if (p.hcaptcha) detected.push('🤖 hCaptcha');
  if (p.jsChallenge) detected.push('🧩 JS Challenge');
  if (p.rateLimit) detected.push('⏱️ Rate Limit (429)');
  if (p.firewallBlock) detected.push('🚫 Firewall Block');
  if (p.captchaChallenge) detected.push('🧾 Captcha Challenge Page');

  const total = detected.length;
  const severity = total === 0 ? 'NONE' :
                   total <= 2 ? 'LOW' :
                   total <= 5 ? 'MODERATE' :
                   total <= 8 ? 'HIGH' : 'EXTREME';

  // ─── GARIS ESTETIS ───────────────────────────────
  const h = '═'; // horizontal
  const v = '║'; // vertical
  const tl = '╔'; // top-left
  const tr = '╗'; // top-right
  const bl = '╚'; // bottom-left
  const br = '╝'; // bottom-right
  const ml = '╠'; // middle-left
  const mr = '╣'; // middle-right
  const hr = '╬'; // cross
  const dash = '─';

  const width = 48;
  const pad = (text) => {
    const len = text.replace(/<[^>]*>/g, '').length;
    const spaces = Math.max(0, width - len - 2);
    return `${v} ${text}${' '.repeat(spaces)} ${v}`;
  };

  const top = tl + h.repeat(width) + tr;
  const mid = ml + h.repeat(width) + mr;
  const bot = bl + h.repeat(width) + br;
  const sep = `╟${dash.repeat(width)}╢`;

  let out = '';

  // HEADER
  out += top + '\n';
  out += pad('🛡️     PROTECTION SCANNER    🛡️') + '\n';
  out += mid + '\n';
  out += pad(`🌐 Target: ${url}`) + '\n';
  out += bot + '\n\n';

  // GEOLOCATION
  out += top + '\n';
  out += pad('🌍 GEOLOCATION INFORMATION') + '\n';
  out += mid + '\n';
  out += pad(`🖥️ IP Address : ${ip}`) + '\n';
  out += pad(`🌎 Country     : ${geo.country || 'Unknown'}`) + '\n';
  out += pad(`🏙️ City        : ${geo.city || 'Unknown'}`) + '\n';
  out += pad(`🏢 ISP         : ${geo.isp || 'Unknown'}`) + '\n';
  out += pad(`🆔 ASN         : ${geo.as || 'Unknown'}`) + '\n';
  out += bot + '\n\n';

  // PORT SCAN
  out += top + '\n';
  out += pad('💥 OPEN PORTS SCAN') + '\n';
  out += mid + '\n';
  if (openPorts.length > 0) {
    const portStr = openPorts.join(', ');
    out += pad(`✅ Terbuka: ${portStr}`) + '\n';
  } else {
    out += pad('❌ Tidak ada port umum yang terbuka.') + '\n';
  }
  out += bot + '\n\n';

  // SCAN RESULT
  out += top + '\n';
  out += pad('🔍 SCAN RESULT') + '\n';
  out += mid + '\n';
  out += pad(`📍 Final URL   : ${url}`) + '\n';
  out += pad(`📊 HTTP Status : ${status}`) + '\n';
  out += bot + '\n\n';

  // DETECTED PROTECTIONS
  out += top + '\n';
  out += pad('✅ DETECTED PROTECTIONS') + '\n';
  out += mid + '\n';
  if (detected.length > 0) {
    detected.forEach(item => {
      out += pad(`• ${item}`) + '\n';
    });
  } else {
    out += pad('🟢 Tidak ditemukan proteksi aktif.') + '\n';
  }
  out += bot + '\n\n';

  // RISK ASSESSMENT
  out += top + '\n';
  out += pad('⚠️  RISK ASSESSMENT') + '\n';
  out += mid + '\n';
  out += pad(`🛡️ Protections : ${total}`) + '\n';
  out += pad(`🔓 Open Ports  : ${openPorts.length}`) + '\n';
  out += pad(`🔴 Severity    : ${severity}`) + '\n';
  out += bot + '\n\n';

  out += '✨ Scan completed by RianModss • Intelligence Mode\n';
  out += '⚡ Powered by Advanced Recon Technology\n';

  return out;
}

// ────────────────[ MESSAGE SENDER ]────────────────

async function sendChunked(client, peerId, text, replyTo) {
  const max = 4096;
  let start = 0;
  const lines = text.split('\n');
  let chunk = '';

  for (const line of lines) {
    if (chunk.length + line.length + 1 > max) {
      await client.sendMessage(peerId, {
        message: `<pre>${chunk.trim()}</pre>`,
        parseMode: 'html',
        replyTo
      });
      chunk = '';
    }
    chunk += line + '\n';
  }
  if (chunk.trim()) {
    await client.sendMessage(peerId, {
      message: `<pre>${chunk.trim()}</pre>`,
      parseMode: 'html',
      replyTo
    });
  }
}

// ────────────────[ MAIN COMMAND ]────────────────

module.exports = {
  command: [".scan"],
  run: async ({ client, message }) => {
    const senderId = parseInt(
      message.sender?.userId ||
      message.senderId?.userId ||
      message.senderId
    );

    if (senderId !== allowedId) return;

    const rawText = message.message?.trim();
    const inputUrl = rawText?.split(/\s+/)[1];

    if (!inputUrl) {
      return client.sendMessage(message.peerId, {
        message: "❌ Masukkan URL.\nContoh: <code>scan https://example.com</code>",
        parseMode: "html",
        replyTo: message.id
      });
    }

    let validUrl;
    try {
      validUrl = new URL(inputUrl).href;
    } catch {
      return client.sendMessage(message.peerId, {
        message: "❌ URL tidak valid!",
        parseMode: "html",
        replyTo: message.id
      });
    }

    await client.sendMessage(message.peerId, {
      message: "🔍 Memindai proteksi & port...\nMohon tunggu 8–15 detik.",
      replyTo: message.id
    });

    try {
      const domain = new URL(validUrl).hostname;
      const ip = await getIpFromDomain(domain);
      if (!ip) throw new Error("Gagal resolve domain ke IP.");

      const [geo, openPorts] = await Promise.all([
        fetchGeolocation(ip),
        scanCommonPorts(ip)
      ]);

      const { finalUrl, status, headers, body } = await fetchFullResponse(validUrl);
      const protections = detectProtection(status, headers, body, finalUrl);
      const report = buildReport(finalUrl, ip, geo, status, protections, openPorts);

      await sendChunked(client, message.peerId, report, message.id);
    } catch (err) {
      console.error("Scan error:", err.message);
      await client.sendMessage(message.peerId, {
        message: `❌ Gagal melakukan scan:\n<code>${err.message || 'Unknown error'}</code>`,
        parseMode: "html",
        replyTo: message.id
      });
    }
  }
};