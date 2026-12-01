import os from 'os';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function detectLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

const lanIp = detectLanIp();
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/khushi';
const hostBind = process.env.HOST || '0.0.0.0';

console.log('\n==============================================================');
console.log(' Khushi Kirana — Unified Local & Same-Wi-Fi Dev Startup');
console.log('==============================================================');
console.log(` Database       : ${mongoUri}`);
console.log(` Customer Web   : http://127.0.0.1:5173   (Wi-Fi: http://${lanIp}:5173)`);
console.log(` Admin Portal   : http://127.0.0.1:5174   (Wi-Fi: http://${lanIp}:5174)`);
console.log(` Backend API    : http://127.0.0.1:5001   (Wi-Fi: http://${lanIp}:5001/api/v1)`);
console.log(` Mobile USB/Emu : adb reverse tcp:5001 tcp:5001  (or EXPO_PUBLIC_API_URL=http://${lanIp}:5001/api/v1)`);
console.log('==============================================================\n');

const procs = [
  spawn('node', ['backend/src/server.js'], {
    cwd: ROOT,
    env: { ...process.env, MONGODB_URI: mongoUri, HOST: hostBind, PORT: process.env.PORT || '5001' },
    stdio: 'inherit'
  }),
  spawn('node', ['node_modules/vite/bin/vite.js', '--host', hostBind, '--port', '5173'], {
    cwd: path.join(ROOT, 'frontend'),
    env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:5001', VITE_API_URL: '/api' },
    stdio: 'inherit'
  }),
  spawn('node', ['node_modules/vite/bin/vite.js', '--host', hostBind, '--port', '5174'], {
    cwd: path.join(ROOT, 'admin-web'),
    env: { ...process.env, BACKEND_URL: 'http://127.0.0.1:5001', VITE_API_URL: '/api' },
    stdio: 'inherit'
  })
];

function shutdown() {
  for (const p of procs) {
    try { p.kill('SIGTERM'); } catch { /* ignore */ }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
