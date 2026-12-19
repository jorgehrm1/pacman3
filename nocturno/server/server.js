#!/usr/bin/env node
// NOCTURNO — servidor local para cooperativo en la misma red Wi-Fi.
// Sin dependencias: solo Node.js 18+.  Uso:  node server.js  [puerto]
// Sirve el juego por HTTP y retransmite los mensajes de los jugadores por WebSocket.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const ROOT = path.resolve(__dirname, '..');
const MAX_PLAYERS = 4;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.md': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.resolve(ROOT, '.' + url);
  if (!file.startsWith(ROOT + path.sep) || file.includes(`${path.sep}server${path.sep}`)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------------- WebSocket mínimo (RFC 6455, solo texto) ----------------
const clients = new Map(); // id -> { sock, name }
let nextId = 1, hostId = 0;

function frame(str) {
  const data = Buffer.from(str);
  const len = data.length;
  let head;
  if (len < 126) head = Buffer.from([0x81, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, data]);
}
function send(id, obj) { const c = clients.get(id); if (c && !c.sock.destroyed) c.sock.write(frame(JSON.stringify(obj))); }
function broadcast(obj, except) { const f = frame(JSON.stringify(obj)); for (const [id, c] of clients) if (id !== except && !c.sock.destroyed) c.sock.write(f); }

server.on('upgrade', (req, sock) => {
  if ((req.url || '').split('?')[0] !== '/ws' || req.headers.upgrade?.toLowerCase() !== 'websocket') return sock.destroy();
  if (clients.size >= MAX_PLAYERS) { sock.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  sock.setNoDelay(true);
  const id = nextId++;
  clients.set(id, { sock, name: `Jugador ${id}` });
  if (!hostId) hostId = id;
  let buf = Buffer.alloc(0), frag = [];

  sock.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1 << 20) return sock.destroy();
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let payload = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = buf.subarray(off, off + 4); payload = Buffer.from(payload.map((b, i) => b ^ m[i & 3])); }
      buf = buf.subarray(need);
      if (op === 0x8) return sock.end(Buffer.from([0x88, 0]));
      if (op === 0x9) { sock.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); continue; }
      if (op === 0x1 || op === 0x0) { frag.push(payload); if (fin) { onMessage(id, Buffer.concat(frag).toString()); frag = []; } }
    }
  });
  const bye = () => {
    if (!clients.has(id)) return;
    clients.delete(id);
    console.log(`[-] ${id} salió (${clients.size} conectados)`);
    broadcast({ t: 'leave', id });
    if (hostId === id) { hostId = clients.size ? clients.keys().next().value : 0; if (hostId) broadcast({ t: 'host', id: hostId }); }
  };
  sock.on('close', bye); sock.on('error', bye);
});

function onMessage(id, text) {
  let msg; try { msg = JSON.parse(text); } catch { return; }
  if (!msg || typeof msg.t !== 'string') return;
  const c = clients.get(id); if (!c) return;
  if (msg.t === 'hello') {
    c.name = String(msg.name || c.name).slice(0, 16);
    console.log(`[+] ${id} "${c.name}" conectado (${clients.size} conectados)`);
    send(id, { t: 'welcome', id, host: hostId, peers: [...clients].filter(([k]) => k !== id).map(([k, v]) => ({ id: k, name: v.name })) });
    broadcast({ t: 'join', id, name: c.name }, id);
    return;
  }
  msg.from = id;
  if (typeof msg.to === 'number') send(msg.to, msg);
  else broadcast(msg, id);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  NOCTURNO — servidor cooperativo local');
  console.log('  ─────────────────────────────────────');
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  for (const ip of ips) console.log(`  Abre en los celulares/PC de la misma Wi-Fi:  http://${ip}:${PORT}`);
  if (!ips.length) console.log(`  http://localhost:${PORT}`);
  console.log(`  En la app Android: Cooperativo → servidor  ${ips[0] || 'IP'}:${PORT}`);
  console.log(`  Máximo ${MAX_PLAYERS} jugadores. Ctrl+C para cerrar.\n`);
});
