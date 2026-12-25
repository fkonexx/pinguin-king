import http from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Match } from './shared/match.js';
import { DT } from './shared/physics.js';

const ROOT = dirname(fileURLToPath(import.meta.url)), PORT = process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

// Усі файли читаємо один раз під час старту: віддається лише те, що є в цьому списку
const files = new Map();
(function load(dir, url) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f), u = `${url}/${f}`;
    if (statSync(p).isDirectory()) { load(p, u); continue; }
    if (!TYPES[extname(f)]) continue;
    const raw = readFileSync(p), zip = !['.woff2', '.png'].includes(extname(f));
    files.set(u, { type: TYPES[extname(f)], zip, raw, body: zip ? gzipSync(raw) : raw, etag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 16)}"` });
  }
  if (!url) load(join(ROOT, 'shared'), '/shared');
})(join(ROOT, 'public'), '');

const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/health') return res.end('ok');
  const f = files.get(path === '/' ? '/index.html' : path);
  if (!f) { res.writeHead(404); return res.end('Не знайдено'); }
  const h = { 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, h); return res.end(); }
  const gz = f.zip && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  if (gz) h['Content-Encoding'] = 'gzip';
  res.writeHead(200, h); res.end(gz || !f.zip ? f.body : f.raw);
});

const rooms = new Map(), MAX_ROOMS = 40, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
class Room {
  constructor(code) { this.code = code; this.match = new Match(); this.socks = new Map(); this.tokens = new Map(); this.sent = -1; this.tick = 0; this.empty = Date.now(); }
  all(msg) { const s = JSON.stringify(msg); for (const ws of this.socks.values()) if (ws.readyState === 1 && ws.bufferedAmount < 65536) ws.send(s); }
  join(ws, id, token) {
    const old = this.socks.get(id); if (old && old !== ws) { old.room = null; old.close(4001); }
    this.socks.set(id, ws); this.tokens.set(token, id); ws.room = this; ws.pid = id;
    ws.send(JSON.stringify({ t: 'joined', code: this.code, id, token }));
    ws.send(JSON.stringify({ t: 'state', s: this.match.state() }));
  }
  leave(ws, bye) {
    if (this.socks.get(ws.pid) !== ws) return;
    this.socks.delete(ws.pid); const id = ws.pid;
    // у лобі місце чекає півтори хвилини: господар може вийти в месенджер і надіслати посилання
    if (this.match.phase === 'lobby' && !bye) { const p = this.match.get(id); if (p) { p.online = false; this.match.touch(); } setTimeout(() => { if (!this.socks.has(id) && this.match.phase === 'lobby') { this.match.remove(id); for (const [t, q] of this.tokens) if (q === id) this.tokens.delete(t); } }, 90000); }
    else if (this.match.phase === 'lobby') { this.match.remove(ws.pid); for (const [t, id] of this.tokens) if (id === ws.pid) this.tokens.delete(t); }
    else this.match.setOnline(ws.pid, false);          // керування переймає бот, поки гравець не повернеться
    if (!this.socks.size) this.empty = Date.now();
  }
  step() {
    const m = this.match; m.step(); this.tick++;
    if (m.rev !== this.sent) { this.sent = m.rev; this.all({ t: 'state', s: m.state() }); }
    if (this.tick % 3 === 0 && !m.paused && ['intro', 'play', 'over'].includes(m.phase)) {
      const f = m.frame(), ev = m.takeEvents();
      for (const [id, ws] of this.socks) if (ws.readyState === 1 && ws.bufferedAmount < 65536) { const p = m.get(id); ws.send(JSON.stringify({ t: 'f', f, ev, a: p?.ack ?? 0, g: p?.age ?? 0 })); }
    }
  }
}

const wss = new WebSocketServer({ server, maxPayload: 1024 });
wss.on('connection', ws => {
  ws.alive = true; ws.budget = 120;
  const err = m => ws.send(JSON.stringify({ t: 'err', m }));
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => ws.room?.leave(ws));
  ws.on('message', raw => {
    if (--ws.budget < 0) return ws.close(4008);
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (d.t === 'in') return ws.room?.match.input(ws.pid, +d.x, +d.z, !!d.d, +d.s, !!d.h);
    if (d.t === 'p') { if (Number.isFinite(d.c)) ws.send(`{"t":"p","c":${d.c}}`); return; }
    if (d.t === 'cmd' && ws.room) { const e = ws.room.match.cmd(ws.pid, d.c ?? {}); if (e) err(e); return; }
    if (d.t === 'leave') { const r = ws.room; if (r) { r.leave(ws, true); ws.room = null; } return; }
    if (ws.room) return;
    if (d.t === 'create') {
      if (rooms.size >= MAX_ROOMS) return err('Забагато кімнат. Спробуйте за хвилину.');
      let code; do code = Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join(''); while (rooms.has(code));
      const r = new Room(code); rooms.set(code, r); r.owner = 1;
      return r.join(ws, r.match.add(d).id, randomBytes(12).toString('hex'));
    }
    if (d.t === 'join') {
      const r = rooms.get(String(d.code).toUpperCase());
      if (!r) return err('Кімнати з таким кодом немає');
      const known = typeof d.token === 'string' && r.tokens.get(d.token);
      if (known && r.match.get(known)) { r.match.setOnline(known, true); if (known === r.owner) { r.match.host = known; r.match.touch(); } return r.join(ws, known, d.token); }
      if (r.match.phase !== 'lobby') return err('Матч уже триває. Зачекайте, поки він закінчиться.');
      const p = r.match.add({ name: d.name, color: d.color });
      if (!p) return err('Кімната повна: грає щонайбільше 6 гравців');
      r.join(ws, p.id, randomBytes(12).toString('hex'));
    }
  });
});

// Рівний крок 1/60 с, навіть якщо таймер запізнився
let last = performance.now(), acc = 0;
setInterval(() => {
  const now = performance.now(); acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
  while (acc >= DT) { acc -= DT; for (const r of rooms.values()) if (r.socks.size) r.step(); }
}, 8);
setInterval(() => {
  for (const ws of wss.clients) ws.budget = 120;
  for (const [c, r] of rooms) if (!r.socks.size && Date.now() - r.empty > 120000) rooms.delete(c);
}, 1000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);

server.listen(PORT, () => console.log(`Пінгвіни на http://localhost:${PORT}`));
