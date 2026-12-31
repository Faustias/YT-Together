'use strict';

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');

const PORT = Number(process.env.PORT) || 47842;
const HOST = '127.0.0.1';
const LAN_RELAY_PORT = 47843;
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Persistent Store
// ---------------------------------------------------------------------------
const DEFAULT_PIP_CONFIG = {
  opacity: 0.92,
  dynamicOpacity: {
    enabled: false,
    hoverOpacity: 0.25,
    idleOpacity: 0.95,
    inLock: true,
    inUnlocked: false,
  },
  autoAdvanceQueue: true,
  lockAndScroll: false,
  adblock: true,
  hotkeys: {
    playPause: 'Ctrl+Alt+Space',
    next: 'Ctrl+Alt+Right',
    prev: 'Ctrl+Alt+Left',
    seekFwd: 'Ctrl+Alt+Period',
    seekBack: 'Ctrl+Alt+Comma',
    lock: 'Ctrl+Alt+L',
    dragResize: 'Ctrl+Alt',
    closeAll: 'Ctrl+Alt+X',
  },
};

let store = {
  queue: [],
  history: [],
  pip: {
    ...DEFAULT_PIP_CONFIG,
    dynamicOpacity: { ...DEFAULT_PIP_CONFIG.dynamicOpacity },
    hotkeys: { ...DEFAULT_PIP_CONFIG.hotkeys },
  },
};

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (Array.isArray(parsed.queue)) store.queue = parsed.queue;
      if (Array.isArray(parsed.history)) store.history = parsed.history;
      if (parsed.pip && typeof parsed.pip === 'object') {
        store.pip = {
          ...DEFAULT_PIP_CONFIG,
          ...parsed.pip,
          dynamicOpacity: {
            ...DEFAULT_PIP_CONFIG.dynamicOpacity,
            ...(parsed.pip.dynamicOpacity || {}),
          },
          hotkeys: {
            ...DEFAULT_PIP_CONFIG.hotkeys,
            ...(parsed.pip.hotkeys || {}),
          },
        };
      }
    }
  } catch (err) {
    console.error('[yt-store] load error:', err.message);
  }
}

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveStoreNow();
  }, 350);
}

function saveStoreNow() {
  try {
    const tmp = STORE_PATH + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch {}
}

loadStore();

// ---------------------------------------------------------------------------
// Live State, SSE & PiP Process Management
// ---------------------------------------------------------------------------
const sseClients = new Set();
const pipState = {
  running: false,
  locked: false,
  closeRequested: false,
};

let mainVideoState = null; // Authoritative video currently open on the main YouTube page (null when on Home/Search!)
let liveVideoState = null; // Latest active playback state (from main or PiP)
let liveCmdSeq = 0;
const liveCmdQueue = [];

function broadcastSse(event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try { res.write(msg); } catch { sseClients.delete(res); }
  }
}

function pushLiveCmd(cmdObj) {
  liveCmdSeq += 1;
  const entry = { id: liveCmdSeq, ...cmdObj, ts: Date.now() };
  liveCmdQueue.push(entry);
  if (liveCmdQueue.length > 24) liveCmdQueue.splice(0, liveCmdQueue.length - 24);
  return entry;
}

function findYtPipExe() {
  const candidates = [
    path.join(ROOT_DIR, 'pip-tauri', 'yt-pip.exe'),
    path.join(ROOT_DIR, 'pip-tauri', 'target', 'release', 'yt-pip.exe'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function killAllYtPip() {
  try {
    spawnSync('taskkill', ['/F', '/IM', 'yt-pip.exe'], { windowsHide: true, timeout: 2500 });
  } catch {}
}

function launchYtPip(overrideVideoId = null, startTime = 0) {
  const exe = findYtPipExe();
  if (!exe) {
    return {
      ok: false,
      error: 'yt-pip.exe is not built yet. Build via GitHub Actions or use the built-in browser PiP.',
    };
  }
  // Only play a video in PiP if a video is actually open on the main page!
  const vid = overrideVideoId || mainVideoState?.videoId || '';
  const sec = vid ? Math.max(0, Math.floor(Number(startTime) || (mainVideoState?.videoId === vid ? (mainVideoState?.currentTime || 0) : 0))) : 0;
  killAllYtPip();
  if (vid) {
    // Mute main player & show "Playing in PiP" badge (just like browser PiP - scrubbing & pause still work!)
    pushLiveCmd({ cmd: 'enter_pip_mode', target: 'youtube-stage' });
  }
  const targetUrl = vid
    ? (sec > 1
        ? `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}&t=${sec}s`
        : `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`)
    : `http://${HOST}:${PORT}/pip-empty.html`;
  const profileDir = path.join(DATA_DIR, 'yt-webview-profile');
  fs.mkdirSync(profileDir, { recursive: true });

  pipState.running = true;
  pipState.locked = false;
  pipState.closeRequested = false;

  const proc = spawn(exe, [], {
    detached: true,
    stdio: 'ignore',
    cwd: path.dirname(exe),
    env: {
      ...process.env,
      YT_PIP_URL: targetUrl,
      YT_SERVER_URL: `http://${HOST}:${PORT}`,
      YT_WEBVIEW_DATA_DIR: profileDir,
    },
  });
  proc.unref();
  broadcastSse('pip-state', getPipPublicState());
  return { ok: true, targetUrl, videoId: vid, startTime: sec };
}

function getPipPublicState() {
  return {
    running: pipState.running,
    locked: pipState.locked,
    closeRequested: pipState.closeRequested,
    tauriReady: Boolean(findYtPipExe()),
    config: store.pip,
  };
}

// ---------------------------------------------------------------------------
// YouTube Helpers (ID extraction, oEmbed metadata, yt-dlp Search)
// ---------------------------------------------------------------------------
function extractYouTubeId(input) {
  const raw = String(input || '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
    }
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
  } catch {}
  const m2 = raw.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m2 ? m2[1] : null;
}

function fetchJsonHttps(urlStr, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const req = https.get(urlStr, { timeout: timeoutMs, headers: { 'User-Agent': 'MediaSource-YouTube/1.0' } }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Timeout')));
    req.on('error', reject);
  });
}

async function resolveYouTubeMeta(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const thumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  try {
    const o = await fetchJsonHttps(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`, 5000);
    return {
      videoId,
      url: watchUrl,
      title: String(o.title || `YouTube (${videoId})`),
      author: String(o.author_name || 'YouTube'),
      thumbnail: o.thumbnail_url || thumb,
    };
  } catch {
    return {
      videoId,
      url: watchUrl,
      title: `YouTube (${videoId})`,
      author: 'YouTube',
      thumbnail: thumb,
    };
  }
}

function searchYouTubeViaYtDlp(query, limit = 12) {
  return new Promise((resolve, reject) => {
    const q = `ytsearch${Math.min(20, Math.max(1, limit))}:${query}`;
    const proc = spawn('yt-dlp', ['--flat-playlist', '--dump-json', '--no-warnings', '--ignore-errors', q], {
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    let out = '';
    const items = [];
    const timer = setTimeout(() => {
      try { proc.kill(); } catch {}
      resolve(items);
    }, 14000);

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      out += chunk;
      let nl;
      while ((nl = out.indexOf('\n')) !== -1) {
        const line = out.slice(0, nl).trim();
        out = out.slice(nl + 1);
        if (!line) continue;
        try {
          const j = JSON.parse(line);
          const id = extractYouTubeId(j.id || j.url || '');
          if (!id) continue;
          items.push({
            videoId: id,
            url: `https://www.youtube.com/watch?v=${id}`,
            title: String(j.title || `YouTube (${id})`),
            author: String(j.channel || j.uploader || 'YouTube'),
            duration: Number.isFinite(Number(j.duration)) ? Number(j.duration) : null,
            thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          });
        } catch {}
      }
    });
    proc.on('error', (err) => { clearTimeout(timer); reject(err); });
    proc.on('close', () => { clearTimeout(timer); resolve(items); });
  });
}

// ---------------------------------------------------------------------------
// Optional On-Demand Zero-Dependency RFC 6455 WebSocket Relay (LAN / Radmin)
// ---------------------------------------------------------------------------
let lanRelayServer = null;
const lanRooms = new Map();

function getLocalIpv4Addresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const info of ifaces[name] || []) {
      if (info.family === 'IPv4' && !info.internal) {
        out.push({ name, address: info.address, wsUrl: `ws://${info.address}:${LAN_RELAY_PORT}` });
      }
    }
  }
  return out;
}

function wsSendText(socket, text) {
  if (!socket || socket.destroyed) return;
  const payload = Buffer.from(text, 'utf8');
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, payload.length]);
  else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81; header[1] = 126; header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81; header[1] = 127; header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  try { socket.write(Buffer.concat([header, payload])); } catch {}
}

function startLanRelay() {
  if (lanRelayServer) return Promise.resolve();
  return new Promise((resolve) => {
    const srv = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('YouTube Together LAN/Radmin Relay');
    });
    srv.on('upgrade', (req, socket) => {
      const key = req.headers['sec-websocket-key'];
      if (!key) { socket.destroy(); return; }
      const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
      let room = 'DEFAULT';
      try {
        const u = new URL(req.url || '/', `http://127.0.0.1:${LAN_RELAY_PORT}`);
        const r = String(u.searchParams.get('room') || '').trim().toUpperCase();
        if (r) room = r;
      } catch {}
      if (!lanRooms.has(room)) lanRooms.set(room, new Set());
      const peers = lanRooms.get(room);
      peers.add(socket);
      let buf = Buffer.alloc(0);
      socket.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        while (buf.length >= 2) {
          const opcode = buf[0] & 0x0f;
          const masked = (buf[1] & 0x80) !== 0;
          let len = buf[1] & 0x7f;
          let offset = 2;
          if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); offset = 4; }
          else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
          const maskLen = masked ? 4 : 0;
          if (buf.length < offset + maskLen + len) return;
          const mask = masked ? buf.subarray(offset, offset + 4) : null;
          const data = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
          buf = buf.subarray(offset + maskLen + len);
          if (mask) for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4];
          if (opcode === 0x8) { socket.end(); return; }
          if (opcode === 0x9) { try { socket.write(Buffer.from([0x8a, 0x00])); } catch {} continue; }
          if (opcode === 0x1) {
            const msg = data.toString('utf8');
            for (const other of peers) if (other !== socket && !other.destroyed) wsSendText(other, msg);
          }
        }
      });
      const cleanup = () => { peers.delete(socket); if (peers.size === 0) lanRooms.delete(room); };
      socket.on('close', cleanup);
      socket.on('error', cleanup);
    });
    srv.on('error', () => { lanRelayServer = null; resolve(); });
    srv.listen(LAN_RELAY_PORT, '0.0.0.0', () => { lanRelayServer = srv; resolve(); });
  });
}

function stopLanRelay() {
  if (!lanRelayServer) return;
  for (const peers of lanRooms.values()) for (const s of peers) try { s.destroy(); } catch {}
  lanRooms.clear();
  try { lanRelayServer.close(); } catch {}
  lanRelayServer = null;
}

// ---------------------------------------------------------------------------
// HTTP Helpers & CORS
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function setCors(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 2 * 1024 * 1024) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

function serveStatic(res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(PUBLIC_DIR, rel);
  if (!full.startsWith(PUBLIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end('Not Found'); return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(full).pipe(res);
}

// ---------------------------------------------------------------------------
// HTTP Server
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  try {
    setCors(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const pathname = urlObj.pathname;

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'youtube-pip', version: '1.0.0' });
    }

    // SSE live events stream (PiP state, YouTube.com live video state, hotkeys)
    if (req.method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      });
      res.write(`event: pip-state\ndata: ${JSON.stringify(getPipPublicState())}\n\n`);
      if (liveVideoState) {
        res.write(`event: yt-live\ndata: ${JSON.stringify(liveVideoState)}\n\n`);
      }
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    // Search YouTube (via yt-dlp flat search)
    if (req.method === 'GET' && pathname === '/api/search') {
      const q = String(urlObj.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 200, { ok: true, items: [] });
      const directId = extractYouTubeId(q);
      if (directId) {
        const meta = await resolveYouTubeMeta(directId);
        return sendJson(res, 200, { ok: true, items: [meta] });
      }
      try {
        const items = await searchYouTubeViaYtDlp(q, 14);
        return sendJson(res, 200, { ok: true, items });
      } catch (err) {
        return sendJson(res, 500, { error: err.message || 'Search failed' });
      }
    }

    // Resolve YouTube video metadata from URL or ID
    if (req.method === 'GET' && pathname === '/api/meta') {
      const id = extractYouTubeId(urlObj.searchParams.get('url') || urlObj.searchParams.get('id') || '');
      if (!id) return sendJson(res, 400, { error: 'Invalid YouTube URL or video ID' });
      const meta = await resolveYouTubeMeta(id);
      return sendJson(res, 200, { ok: true, item: meta });
    }

    // Local Queue CRUD
    if (pathname === '/api/queue') {
      if (req.method === 'GET') {
        return sendJson(res, 200, { ok: true, queue: store.queue });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const id = extractYouTubeId(body.videoId || body.url || '');
        if (!id) return sendJson(res, 400, { error: 'Invalid YouTube link' });
        const meta = body.title ? {
          videoId: id,
          url: `https://www.youtube.com/watch?v=${id}`,
          title: String(body.title).slice(0, 180),
          author: String(body.author || 'YouTube').slice(0, 80),
          thumbnail: body.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        } : await resolveYouTubeMeta(id);
        const item = { id: 'q_' + crypto.randomBytes(4).toString('hex'), ...meta, addedAt: Date.now() };
        store.queue.push(item);
        scheduleSave();
        broadcastSse('queue-updated', { queue: store.queue, added: item });
        return sendJson(res, 200, { ok: true, item, queue: store.queue });
      }
      if (req.method === 'DELETE') {
        const itemId = urlObj.searchParams.get('id');
        if (itemId) store.queue = store.queue.filter((q) => q.id !== itemId);
        else store.queue = [];
        scheduleSave();
        broadcastSse('queue-updated', { queue: store.queue });
        return sendJson(res, 200, { ok: true, queue: store.queue });
      }
    }

    // True Fullscreen toggle from embedded youtube_stage -> MediaSource Hub
    if (pathname === '/api/yt/fullscreen' && req.method === 'POST') {
      const body = await readJsonBody(req);
      broadcastSse('yt-fullscreen', { fullscreen: Boolean(body.fullscreen) });
      return sendJson(res, 200, { ok: true });
    }

    // YouTube.com / PiP Live State & Remote Command Bridge (unified single-player state!)
    if (pathname === '/api/yt/live-state') {
      if (req.method === 'GET') {
        return sendJson(res, 200, { ok: true, state: liveVideoState, mainState: mainVideoState });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const source = String(body.source || 'youtube-stage');
        const vid = extractYouTubeId(body.videoId || body.url || '');
        if (!vid) {
          // User left /watch (no video active in main player) -> clear state & show Empty in PiP!
          if (source === 'youtube-stage') {
            mainVideoState = null;
            liveVideoState = null;
            if (pipState.running) {
              pushLiveCmd({ cmd: 'empty', target: 'yt-pip' });
            }
            broadcastSse('yt-live', { videoId: '', empty: true });
          }
          return sendJson(res, 200, { ok: true });
        }

        const prevMain = mainVideoState;
        const curTime = Number.isFinite(Number(body.currentTime)) ? Number(body.currentTime) : 0;
        const isPaused = Boolean(body.paused);
        const explicitSeek = Boolean(body.seek);
        const explicitPause = Boolean(body.pauseChanged);

        const nextState = {
          videoId: vid,
          url: `https://www.youtube.com/watch?v=${vid}`,
          title: typeof body.title === 'string' ? body.title.slice(0, 200) : (liveVideoState?.videoId === vid ? liveVideoState.title : ''),
          author: typeof body.author === 'string' ? body.author.slice(0, 100) : '',
          thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          paused: isPaused,
          currentTime: curTime,
          duration: Number.isFinite(Number(body.duration)) ? Number(body.duration) : 0,
          source,
          updatedAt: Date.now(),
        };

        if (source === 'youtube-stage') {
          mainVideoState = nextState;
          // Mirror main page -> PiP seamlessly!
          if (pipState.running) {
            if (!prevMain || prevMain.videoId !== vid) {
              pushLiveCmd({ cmd: 'enter_pip_mode', target: 'youtube-stage' });
              pushLiveCmd({ cmd: 'open_video', videoId: vid, currentTime: curTime, paused: isPaused, target: 'yt-pip' });
            } else if (explicitSeek || explicitPause) {
              pushLiveCmd({ cmd: 'playback', paused: isPaused, currentTime: curTime, seek: true, target: 'yt-pip' });
            }
          }
        } else if (source === 'yt-pip') {
          // If main page has NO video, force PiP back to Empty!
          if (!mainVideoState || !mainVideoState.videoId) {
            pushLiveCmd({ cmd: 'empty', target: 'yt-pip' });
            return sendJson(res, 200, { ok: true });
          }
          // Mirror PiP pause/seek back to main page so both timelines stay 100% locked together!
          if (explicitSeek || explicitPause) {
            pushLiveCmd({ cmd: 'playback', paused: isPaused, currentTime: curTime, seek: true, target: 'youtube-stage' });
          }
        }

        liveVideoState = nextState;
        broadcastSse('yt-live', liveVideoState);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (pathname === '/api/yt/live-cmd') {
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        if (body && typeof body.cmd === 'string') {
          const entry = pushLiveCmd({
            cmd: body.cmd,
            videoId: body.videoId || null,
            paused: body.paused,
            currentTime: body.currentTime,
            seek: Boolean(body.seek),
            playbackRate: body.playbackRate,
            delta: Number(body.delta) || 0,
            emoji: typeof body.emoji === 'string' ? body.emoji.slice(0, 8) : '',
            senderName: typeof body.senderName === 'string' ? body.senderName.slice(0, 32) : '',
            target: body.target || 'all',
          });
          return sendJson(res, 200, { ok: true, id: entry.id });
        }
        return sendJson(res, 400, { error: 'Missing cmd' });
      }
      if (req.method === 'GET') {
        const since = Number(urlObj.searchParams.get('since')) || 0;
        const cmds = liveCmdQueue.filter((c) => c.id > since && Date.now() - c.ts < 9000);
        return sendJson(res, 200, { latestId: liveCmdSeq, commands: cmds });
      }
    }

    // PiP Config, Launch, Close & Hotkey Command Bridge
    if (pathname === '/api/pip/state' && req.method === 'GET') {
      return sendJson(res, 200, getPipPublicState());
    }

    if (pathname === '/api/pip/config' && req.method === 'PATCH') {
      const body = await readJsonBody(req);
      const cfg = store.pip;
      if (Number.isFinite(Number(body.opacity))) {
        cfg.opacity = Math.min(1, Math.max(0.15, Number(body.opacity)));
      }
      if (body.dynamicOpacity && typeof body.dynamicOpacity === 'object') {
        const d = body.dynamicOpacity;
        if (typeof d.enabled === 'boolean') cfg.dynamicOpacity.enabled = d.enabled;
        if (Number.isFinite(Number(d.hoverOpacity))) cfg.dynamicOpacity.hoverOpacity = Math.min(1, Math.max(0.05, Number(d.hoverOpacity)));
        if (Number.isFinite(Number(d.idleOpacity))) cfg.dynamicOpacity.idleOpacity = Math.min(1, Math.max(0.1, Number(d.idleOpacity)));
        if (typeof d.inLock === 'boolean') cfg.dynamicOpacity.inLock = d.inLock;
        if (typeof d.inUnlocked === 'boolean') cfg.dynamicOpacity.inUnlocked = d.inUnlocked;
      }
      if (typeof body.autoAdvanceQueue === 'boolean') cfg.autoAdvanceQueue = body.autoAdvanceQueue;
      if (typeof body.lockAndScroll === 'boolean') cfg.lockAndScroll = body.lockAndScroll;
      if (typeof body.adblock === 'boolean') cfg.adblock = body.adblock;
      if (body.hotkeys && typeof body.hotkeys === 'object') {
        for (const k of Object.keys(DEFAULT_PIP_CONFIG.hotkeys)) {
          if (typeof body.hotkeys[k] === 'string' && body.hotkeys[k].trim()) {
            cfg.hotkeys[k] = body.hotkeys[k].trim();
          }
        }
      }
      scheduleSave();
      broadcastSse('pip-state', getPipPublicState());
      return sendJson(res, 200, getPipPublicState());
    }

    if (pathname === '/api/pip/launch' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = extractYouTubeId(body.videoId || body.url || '') || null;
      const startTime = Number(body.currentTime) || 0;
      const result = launchYtPip(vid, startTime);
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    if (pathname === '/api/pip/close' && req.method === 'POST') {
      const curTime = liveVideoState?.currentTime || 0;
      const vid = mainVideoState?.videoId || liveVideoState?.videoId || null;
      pipState.running = false;
      pipState.locked = false;
      pipState.closeRequested = true;
      killAllYtPip();
      pushLiveCmd({ cmd: 'exit_pip_mode', videoId: vid, currentTime: curTime, paused: false, target: 'youtube-stage' });
      broadcastSse('pip-state', getPipPublicState());
      return sendJson(res, 200, getPipPublicState());
    }

    if (pathname === '/api/pip/lock' && req.method === 'POST') {
      const body = await readJsonBody(req);
      pipState.locked = typeof body.locked === 'boolean' ? body.locked : !pipState.locked;
      broadcastSse('pip-state', getPipPublicState());
      return sendJson(res, 200, getPipPublicState());
    }

    if (pathname === '/api/pip/command' && req.method === 'POST') {
      const body = await readJsonBody(req);
      if (body.command === 'close') {
        const curTime = Number.isFinite(Number(body.currentTime)) ? Number(body.currentTime) : (liveVideoState?.currentTime || 0);
        const vid = mainVideoState?.videoId || liveVideoState?.videoId || null;
        pipState.running = false;
        pipState.locked = false;
        pipState.closeRequested = true;
        killAllYtPip();
        pushLiveCmd({ cmd: 'exit_pip_mode', videoId: vid, currentTime: curTime, paused: true, target: 'youtube-stage' });
        broadcastSse('pip-state', getPipPublicState());
      } else if (body.command === 'return_to_app') {
        const vid = extractYouTubeId(body.videoId || mainVideoState?.videoId || liveVideoState?.videoId || '') || null;
        const curTime = Number.isFinite(Number(body.currentTime)) ? Number(body.currentTime) : (liveVideoState?.currentTime || 0);
        pipState.running = false;
        pipState.locked = false;
        pipState.closeRequested = true;
        killAllYtPip();
        pushLiveCmd({ cmd: 'exit_pip_mode', videoId: vid, currentTime: curTime, paused: false, target: 'youtube-stage' });
        broadcastSse('pip-cmd', { command: 'return_to_app', videoId: vid, currentTime: curTime });
        broadcastSse('pip-state', getPipPublicState());
      } else if (body.command) {
        broadcastSse('pip-cmd', { command: body.command });
      }
      return sendJson(res, 200, { ok: true });
    }

    // On-Demand LAN / Radmin WebSocket Relay for YouTube Together
    if (pathname === '/api/together/lan-relay') {
      if (req.method === 'GET') {
        return sendJson(res, 200, { running: Boolean(lanRelayServer), port: LAN_RELAY_PORT, addresses: getLocalIpv4Addresses() });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        if (body.enabled) await startLanRelay();
        else stopLanRelay();
        return sendJson(res, 200, { running: Boolean(lanRelayServer), port: LAN_RELAY_PORT, addresses: getLocalIpv4Addresses() });
      }
    }

    if (req.method === 'GET') {
      return serveStatic(res, pathname);
    }

    res.writeHead(405);
    res.end('Method Not Allowed');
  } catch (err) {
    console.error('[yt-server] error:', err);
    if (!res.headersSent) sendJson(res, 500, { error: err.message || 'Internal error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`YouTube Service running at http://${HOST}:${PORT}`);
});

process.on('SIGINT', () => {
  stopLanRelay();
  saveStoreNow();
  process.exit(0);
});
