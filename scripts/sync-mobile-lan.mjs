import os from 'os';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function detectLanIp() {
  if (process.env.LAN_IP && /^\d+\.\d+\.\d+\.\d+$/.test(process.env.LAN_IP.trim())) {
    return process.env.LAN_IP.trim();
  }
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push({ name, address: net.address });
      }
    }
  }
  // Prefer typical Wi-Fi / LAN ranges before virtual tunnel IPs
  const preferred =
    candidates.find((c) => /^en\d+/i.test(c.name) && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(c.address)) ||
    candidates.find((c) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(c.address)) ||
    candidates[0];
  return preferred ? preferred.address : '127.0.0.1';
}

const lanIp = detectLanIp();
const apiUrl = process.env.EXPO_PUBLIC_API_URL || `http://${lanIp}:5001/api/v1`;

const MOBILE_APPS = ['mobile-customer', 'mobile-shopkeeper'];

for (const appDir of MOBILE_APPS) {
  const fullAppDir = path.join(ROOT, appDir);
  if (!fs.existsSync(fullAppDir)) continue;

  // 1. Write .env.local so local release/LAN builds never embed 127.0.0.1
  fs.writeFileSync(path.join(fullAppDir, '.env.local'), `EXPO_PUBLIC_API_URL=${apiUrl}\n`, 'utf8');

  // 2. Keep production extra.apiBaseUrl HTTPS intact while recording lanApiBaseUrl for diagnostics
  const appJsonPath = path.join(fullAppDir, 'app.json');
  if (fs.existsSync(appJsonPath)) {
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
    appJson.expo = appJson.expo || {};
    appJson.expo.extra = {
      ...(appJson.expo.extra || {}),
      apiBaseUrl: appJson.expo.extra?.apiBaseUrl || 'https://api.khushikirana.in/api/v1',
      lanApiBaseUrl: apiUrl
    };
    fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');
  }

  // 3. Permit HTTP cleartext ONLY in local/dev khushi_network_security.xml for detected LAN IP
  // Production builds pass -PprodRelease=true -> khushi_network_security_strict.xml (HTTPS only)
  const netXmlPath = path.join(fullAppDir, 'android/app/src/main/res/xml/khushi_network_security.xml');
  if (fs.existsSync(path.dirname(netXmlPath))) {
    const domains = Array.from(new Set([lanIp, '127.0.0.1', '10.0.2.2', 'localhost'].filter(Boolean)));
    const domainEntries = domains
      .map((d) => `        <domain includeSubdomains="false">${d}</domain>`)
      .join('\n');
    const xml = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="true">
${domainEntries}
    </domain-config>
</network-security-config>
`;
    fs.writeFileSync(netXmlPath, xml, 'utf8');
  }
}

console.log(`Synced mobile LAN config -> LAN_IP=${lanIp} API_URL=${apiUrl}`);
