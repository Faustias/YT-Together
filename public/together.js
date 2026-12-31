'use strict';

(() => {
  // -------------------------------------------------------------------------
  // YouTube Watch Together (Hybrid P2P WebRTC + Auto MQTT + Custom Relay/LAN)
  // Works seamlessly in Main Window, YouTube.com Account Feed, AND YouTube PiP!
  // -------------------------------------------------------------------------
  const PUBLIC_MQTT_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
  ];
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  const REACTIONS = ['😂', '🔥', '💀', '❤️', '🤯', '👏', '😭', '👀'];

  function randId(n = 8) {
    const ch = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return Array.from(a, (x) => ch[x % ch.length]).join('');
  }

  function genRoomCode() {
    const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const a = new Uint8Array(4);
    crypto.getRandomValues(a);
    return 'YT-' + Array.from(a, (x) => ch[x % ch.length]).join('');
  }

  function normCode(raw) {
    let s = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!s) return '';
    if (!s.startsWith('YT-') && s.length === 4) s = 'YT-' + s;
    return s;
  }

  function extractYtId(input) {
    const raw = String(input || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
    const m = raw.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  class MiniMqtt {
    constructor(urls, onMsg, onState) {
      this.urls = urls; this.idx = 0; this.onMsg = onMsg; this.onState = onState;
      this.ws = null; this.connected = false; this.closed = false; this.topic = null;
      this.ping = null; this.reconn = null; this.pid = 1;
      this.enc = new TextEncoder(); this.dec = new TextDecoder();
    }
    varInt(n) { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 0x80; o.push(d); } while (n > 0); return o; }
    str(s) { const b = this.enc.encode(s); return [(b.length >> 8) & 255, b.length & 255, ...b]; }
    connect(topic) { this.topic = topic; this.closed = false; this._open(); }
    _open() {
      if (this.closed) return;
      const url = this.urls[this.idx % this.urls.length];
      this.onState?.('connecting');
      let opened = false;
      try {
        const ws = new WebSocket(url, 'mqtt');
        ws.binaryType = 'arraybuffer';
        this.ws = ws;
        const fail = setTimeout(() => { if (!opened && !this.closed) try { ws.close(); } catch {} }, 5500);
        ws.onopen = () => {
          opened = true; clearTimeout(fail);
          const vh = [0, 4, 77, 81, 84, 84, 4, 2, 0, 60];
          const pl = this.str('yt_' + randId(10));
          ws.send(new Uint8Array([0x10, ...this.varInt(vh.length + pl.length), ...vh, ...pl]));
        };
        ws.onmessage = (ev) => this._parse(new Uint8Array(ev.data));
        ws.onclose = () => {
          clearTimeout(fail); this.connected = false; clearInterval(this.ping);
          if (!this.closed) { this.idx = (this.idx + 1) % this.urls.length; this.reconn = setTimeout(() => this._open(), 1800); }
        };
        ws.onerror = () => { try { ws.close(); } catch {} };
      } catch {
        this.idx = (this.idx + 1) % this.urls.length;
        this.reconn = setTimeout(() => this._open(), 2000);
      }
    }
    _parse(buf) {
      let off = 0;
      while (off < buf.length) {
        const hb = buf[off++], type = hb >> 4;
        let mult = 1, rl = 0, b = 0;
        do { if (off >= buf.length) return; b = buf[off++]; rl += (b & 127) * mult; mult *= 128; } while ((b & 128) !== 0);
        if (off + rl > buf.length) return;
        const body = buf.subarray(off, off + rl); off += rl;
        if (type === 2 && body.length >= 2 && body[1] === 0) {
          this.connected = true;
          const pid = this.pid++ & 0xffff;
          const pl = [...this.str(this.topic), 0];
          this.ws.send(new Uint8Array([0x82, ...this.varInt(2 + pl.length), (pid >> 8) & 255, pid & 255, ...pl]));
          clearInterval(this.ping);
          this.ping = setInterval(() => { if (this.ws?.readyState === 1) try { this.ws.send(new Uint8Array([0xc0, 0])); } catch {} }, 25000);
          this.onState?.('connected');
        } else if (type === 3 && body.length >= 2) {
          const tl = (body[0] << 8) | body[1];
          const qos = (hb >> 1) & 3;
          const po = 2 + tl + (qos > 0 ? 2 : 0);
          if (po <= body.length) this.onMsg?.(this.dec.decode(body.subarray(po)));
        }
      }
    }
    publish(topic, text) {
      if (!this.ws || this.ws.readyState !== 1 || !this.connected) return false;
      const tb = this.str(topic), pb = this.enc.encode(text), rl = this.varInt(tb.length + pb.length);
      const pkt = new Uint8Array(1 + rl.length + tb.length + pb.length);
      pkt[0] = 0x30; pkt.set(rl, 1); pkt.set(tb, 1 + rl.length); pkt.set(pb, 1 + rl.length + tb.length);
      try { this.ws.send(pkt); return true; } catch { return false; }
    }
    close() { this.closed = true; this.connected = false; clearInterval(this.ping); clearTimeout(this.reconn); try { this.ws?.close(); } catch {} }
  }

  class RoomTransport {
    constructor(opts) {
      this.peerId = opts.peerId; this.roomCode = opts.roomCode;
      this.mode = opts.mode || 'p2p'; this.customUrl = opts.customUrl || '';
      this.onMsg = opts.onMsg; this.onStatus = opts.onStatus; this.getPeerCount = opts.getPeerCount;
      this.topic = `ms-yt-together/v1/${this.roomCode}`;
      this.mqtt = null; this.ws = null; this.pcs = new Map(); this.seen = new Set(); this.closed = false;
    }
    _dispatch(msg) {
      if (!msg || msg.from === this.peerId) return;
      if (msg.mid) {
        if (this.seen.has(msg.mid)) return;
        this.seen.add(msg.mid);
        if (this.seen.size > 150) this.seen.delete(this.seen.values().next().value);
      }
      this.onMsg?.(msg);
    }
    start() {
      this.closed = false;
      if (this.mode === 'custom' && this.customUrl) {
        let u = this.customUrl.trim(); if (!/^wss?:\/\//i.test(u)) u = 'ws://' + u;
        const full = `${u}${u.includes('?') ? '&' : '?'}room=${encodeURIComponent(this.roomCode)}`;
        const ws = new WebSocket(full); this.ws = ws;
        ws.onopen = () => this.onStatus?.('custom');
        ws.onmessage = (ev) => { try { this._dispatch(JSON.parse(String(ev.data))); } catch {} };
        ws.onclose = () => { if (!this.closed) { this.onStatus?.('connecting'); setTimeout(() => { if (!this.closed) this.start(); }, 2500); } };
        return;
      }
      this.mqtt = new MiniMqtt(PUBLIC_MQTT_BROKERS, (raw) => this._onRaw(raw), (st) => {
        if (st === 'connected') { this._badge(); this._sig({ sig: 'announce', from: this.peerId }); }
        else this.onStatus?.('connecting');
      });
      this.mqtt.connect(this.topic);
    }
    _sig(o) { return this.mqtt?.connected ? this.mqtt.publish(this.topic, JSON.stringify(o)) : false; }
    _badge() {
      for (const e of this.pcs.values()) if (e.open) { this.onStatus?.('p2p'); return; }
      this.onStatus?.(this.mqtt?.connected ? 'relay' : 'connecting');
    }
    async _pc(rid, init) {
      if (this.pcs.has(rid)) return this.pcs.get(rid);
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const entry = { pc, dc: null, open: false }; this.pcs.set(rid, entry);
      const bind = (dc) => {
        entry.dc = dc;
        dc.onopen = () => { entry.open = true; this._badge(); };
        dc.onclose = () => { entry.open = false; this._badge(); };
        dc.onmessage = (ev) => { try { this._dispatch(JSON.parse(String(ev.data))); } catch {} };
      };
      pc.onicecandidate = (ev) => { if (ev.candidate) this._sig({ sig: 'ice', from: this.peerId, to: rid, candidate: ev.candidate }); };
      if (init) {
        bind(pc.createDataChannel('yt-tg', { ordered: true }));
        try { const off = await pc.createOffer(); await pc.setLocalDescription(off); this._sig({ sig: 'offer', from: this.peerId, to: rid, sdp: pc.localDescription }); } catch {}
      } else pc.ondatachannel = (ev) => bind(ev.channel);
      return entry;
    }
    async _onRaw(raw) {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || m.from === this.peerId || (m.to && m.to !== this.peerId)) return;
      if (m.sig) {
        if (m.sig === 'announce') {
          if (this.peerId > m.from) await this._pc(m.from, true);
          else if (!m.reply) this._sig({ sig: 'announce', from: this.peerId, to: m.from, reply: true });
        } else if (m.sig === 'offer' && m.sdp) {
          const e = await this._pc(m.from, false);
          try { await e.pc.setRemoteDescription(new RTCSessionDescription(m.sdp)); const a = await e.pc.createAnswer(); await e.pc.setLocalDescription(a); this._sig({ sig: 'answer', from: this.peerId, to: m.from, sdp: e.pc.localDescription }); } catch {}
        } else if (m.sig === 'answer' && m.sdp) {
          const e = this.pcs.get(m.from); if (e) try { await e.pc.setRemoteDescription(new RTCSessionDescription(m.sdp)); } catch {}
        } else if (m.sig === 'ice' && m.candidate) {
          const e = this.pcs.get(m.from); if (e) try { await e.pc.addIceCandidate(new RTCIceCandidate(m.candidate)); } catch {}
        }
        return;
      }
      if (m.type) this._dispatch(m);
    }
    send(payload, target = null) {
      const msg = { ...payload, from: this.peerId, mid: randId(8) };
      if (target) msg.to = target;
      const txt = JSON.stringify(msg);
      if (this.mode === 'custom') { if (this.ws?.readyState === 1) try { this.ws.send(txt); } catch {} return; }
      let open = 0;
      for (const e of this.pcs.values()) if (e.open && e.dc?.readyState === 'open') { try { e.dc.send(txt); open++; } catch {} }
      if (open < Math.max(1, (this.getPeerCount?.() || 1) - 1)) this._sig(msg);
    }
    close() { this.closed = true; for (const e of this.pcs.values()) { try { e.dc?.close(); e.pc?.close(); } catch {} } this.pcs.clear(); this.mqtt?.close(); try { this.ws?.close(); } catch {} }
  }

  // -------------------------------------------------------------------------
  // Controller State
  // -------------------------------------------------------------------------
  const localId = 'yt_' + randId(8);
  const st = {
    connected: false,
    isHost: false,
    roomCode: '',
    hostId: '',
    nick: localStorage.getItem('yt_tg_nick') || '',
    connMode: localStorage.getItem('yt_tg_mode') || 'p2p',
    customUrl: localStorage.getItem('yt_tg_relay') || '',
    status: 'offline',
    peers: new Map(),
    perms: { whoCanSwitch: 'host', whoCanPause: 'everyone', whoCanQueue: 'everyone' },
    queue: [],
    nowPlaying: null,
    syncSeq: 0,
    ignoreTickUntil: 0,
    tickTimer: null,
    pingTimer: null,
    lanRunning: false,
  };
  let transport = null;

  const el = {
    btn: document.getElementById('togetherBtn'),
    dot: document.getElementById('togetherDot'),
    btnLbl: document.getElementById('togetherBtnLabel'),
    drawer: document.getElementById('togetherDrawer'),
    closeBtn: document.getElementById('closeTogetherBtn'),
    setupView: document.getElementById('tgSetupView'),
    roomView: document.getElementById('tgRoomView'),
    nickInput: document.getElementById('tgNickInput'),
    createBtn: document.getElementById('tgCreateBtn'),
    joinInput: document.getElementById('tgJoinCodeInput'),
    joinBtn: document.getElementById('tgJoinBtn'),
    connMode: document.getElementById('tgConnMode'),
    customBox: document.getElementById('tgCustomBox'),
    customUrl: document.getElementById('tgCustomUrl'),
    lanBtn: document.getElementById('tgLanBtn'),
    lanList: document.getElementById('tgLanList'),
    roomCode: document.getElementById('tgRoomCode'),
    copyBtn: document.getElementById('tgCopyBtn'),
    leaveBtn: document.getElementById('tgLeaveBtn'),
    badge: document.getElementById('tgTransportBadge'),
    peersCount: document.getElementById('tgPeersCount'),
    peersList: document.getElementById('tgPeersList'),
    drawerReactions: document.getElementById('tgDrawerReactions'),
    stageReactBar: document.getElementById('ytStageReactBar'),
    stageEmojis: document.getElementById('ytStageEmojis'),
    stageQueueBtn: document.getElementById('ytStageQueueBtn'),
    reactionsLayer: document.getElementById('ytReactionsLayer'),
    permSwitch: document.getElementById('tgPermSwitch'),
    permPause: document.getElementById('tgPermPause'),
    permQueue: document.getElementById('tgPermQueue'),
    guestPermHint: document.getElementById('tgGuestPermHint'),
  };

  const getName = () => (el.nickInput?.value || st.nick || '').trim().slice(0, 24) || (st.isHost ? 'Host' : 'Friend');
  const canSwitch = () => !st.connected || st.isHost || st.perms.whoCanSwitch === 'everyone';
  const canPause = () => !st.connected || st.isHost || st.perms.whoCanPause === 'everyone';
  const canQueue = () => !st.connected || (st.perms.whoCanQueue !== 'off' && (st.isHost || st.perms.whoCanQueue === 'everyone'));

  function spawnReaction(emoji, sender) {
    window.YTTogetherBridge?.sendLiveReaction?.(emoji, sender);
    if (!el.reactionsLayer) return;
    const node = document.createElement('div');
    node.className = 'tg-flying-reaction';
    node.style.left = `${15 + Math.random() * 70}%`;
    node.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 70)}px`);
    node.innerHTML = `<span class="tg-flying-emoji"></span><span class="tg-flying-sender"></span>`;
    node.firstChild.textContent = emoji;
    node.lastChild.textContent = sender || '';
    el.reactionsLayer.appendChild(node);
    setTimeout(() => node.remove(), 2250);
  }

  function sendReaction(emoji) {
    if (!st.connected || !transport) return;
    const name = getName();
    spawnReaction(emoji, name);
    transport.send({ type: 'reaction', emoji, senderName: name });
  }

  function broadcastState(target = null) {
    if (!st.isHost || !transport) return;
    const cur = window.YTTogetherBridge?.getCurrentVideo?.();
    if (cur && cur.videoId) st.nowPlaying = cur;
    transport.send({
      type: 'state_sync',
      hostId: localId,
      perms: st.perms,
      queue: st.queue,
      nowPlaying: st.nowPlaying,
      peers: Array.from(st.peers.values()),
    }, target);
  }

  function renderUI() {
    el.btn?.classList.toggle('active', st.connected);
    if (el.dot) el.dot.hidden = !st.connected;
    if (el.btnLbl) el.btnLbl.textContent = st.connected ? `Together • ${st.peers.size}` : (document.documentElement.lang === 'ru' ? 'Смотреть вместе' : 'Watch Together');
    if (el.stageReactBar) el.stageReactBar.hidden = !st.connected;
    el.setupView.hidden = st.connected;
    el.roomView.hidden = !st.connected;
    if (!st.connected) return;

    el.roomCode.textContent = st.roomCode;
    el.badge.textContent = st.status === 'p2p' ? 'P2P Direct' : (st.status === 'relay' ? 'Auto Relay' : (st.status === 'custom' ? 'Custom Relay' : 'Connecting…'));
    el.peersCount.textContent = String(st.peers.size);
    el.peersList.innerHTML = '';
    for (const p of st.peers.values()) {
      const c = document.createElement('span');
      c.className = 'tg-peer';
      c.textContent = p.name + (p.isHost ? ' 👑' : '');
      el.peersList.appendChild(c);
    }

    el.permSwitch.value = st.perms.whoCanSwitch;
    el.permPause.value = st.perms.whoCanPause;
    el.permQueue.value = st.perms.whoCanQueue;
    el.permSwitch.disabled = !st.isHost;
    el.permPause.disabled = !st.isHost;
    el.permQueue.disabled = !st.isHost;
    el.guestPermHint.hidden = st.isHost;
    window.YTTogetherBridge?.renderQueue?.();
  }

  function startRoom(isHost, code) {
    leaveRoom(true);
    st.connected = true; st.isHost = isHost; st.roomCode = code;
    st.hostId = isHost ? localId : '';
    st.peers.clear();
    st.peers.set(localId, { id: localId, name: getName(), isHost, lastSeen: Date.now() });
    st.queue = []; st.syncSeq = 0; st.status = 'connecting';
    if (el.nickInput.value.trim()) { st.nick = el.nickInput.value.trim(); localStorage.setItem('yt_tg_nick', st.nick); }

    transport = new RoomTransport({
      peerId: localId, roomCode: code, mode: st.connMode, customUrl: st.customUrl,
      getPeerCount: () => st.peers.size,
      onMsg: onIncoming,
      onStatus: (s) => { st.status = s; renderUI(); if (s !== 'connecting') transport.send({ type: 'hello', name: getName(), isHost: st.isHost }); },
    });
    transport.start();

    clearInterval(st.tickTimer);
    st.tickTimer = setInterval(() => {
      if (!st.connected || !st.isHost || !transport) return;
      const cur = window.YTTogetherBridge?.getCurrentVideo?.();
      if (!cur || !cur.videoId) return;
      st.nowPlaying = cur;
      transport.send({ type: 'sync_tick', seq: st.syncSeq, videoId: cur.videoId, title: cur.title, author: cur.author, paused: Boolean(cur.paused), currentTime: cur.currentTime || 0 });
    }, 2400);

    clearInterval(st.pingTimer);
    st.pingTimer = setInterval(() => {
      if (!st.connected || !transport) return;
      transport.send({ type: 'ping', name: getName(), isHost: st.isHost });
      const now = Date.now();
      for (const [id, p] of st.peers.entries()) if (id !== localId && now - p.lastSeen > 30000) st.peers.delete(id);
      renderUI();
    }, 9000);

    renderUI();
    window.YTTogetherBridge?.showToast?.(`Room ${code}`);
  }

  function leaveRoom(silent = false) {
    if (st.connected && transport) transport.send({ type: 'leave', name: getName() });
    clearInterval(st.tickTimer); clearInterval(st.pingTimer);
    transport?.close(); transport = null;
    st.connected = false; st.isHost = false; st.roomCode = ''; st.peers.clear(); st.queue = [];
    renderUI();
    if (!silent) window.YTTogetherBridge?.showToast?.('Left room');
  }

  function onIncoming(msg) {
    if (!st.connected || !msg?.type) return;
    if (msg.from && msg.name) {
      st.peers.set(msg.from, { id: msg.from, name: msg.name, isHost: Boolean(msg.isHost || msg.from === st.hostId), lastSeen: Date.now() });
    } else if (msg.from && st.peers.has(msg.from)) {
      st.peers.get(msg.from).lastSeen = Date.now();
    }

    if (msg.type === 'hello') {
      if (st.isHost) { broadcastState(msg.from); renderUI(); }
      else if (msg.isHost) { st.hostId = msg.from; renderUI(); }
    } else if (msg.type === 'leave') {
      st.peers.delete(msg.from); renderUI();
    } else if (msg.type === 'state_sync' && !st.isHost) {
      st.hostId = msg.hostId || msg.from;
      if (msg.perms) st.perms = { ...st.perms, ...msg.perms };
      if (Array.isArray(msg.queue)) st.queue = msg.queue;
      if (Array.isArray(msg.peers)) for (const p of msg.peers) if (p.id !== localId) st.peers.set(p.id, { ...p, lastSeen: Date.now() });
      if (msg.nowPlaying?.videoId && msg.nowPlaying.videoId !== st.nowPlaying?.videoId) {
        st.nowPlaying = msg.nowPlaying;
        window.YTTogetherBridge?.playRemoteVideo?.(msg.nowPlaying);
      }
      renderUI();
    } else if (msg.type === 'play_video' && msg.video?.videoId) {
      if (st.isHost) {
        if (st.perms.whoCanSwitch !== 'everyone') return;
        st.syncSeq += 1;
        st.nowPlaying = msg.video;
        window.YTTogetherBridge?.playRemoteVideo?.(msg.video);
        transport.send({ type: 'play_video', seq: st.syncSeq, video: msg.video });
      } else {
        if (typeof msg.seq === 'number') st.syncSeq = Math.max(st.syncSeq, msg.seq);
        st.nowPlaying = msg.video;
        window.YTTogetherBridge?.playRemoteVideo?.(msg.video);
      }
    } else if (msg.type === 'playback') {
      if (st.isHost && st.perms.whoCanPause !== 'everyone') return;
      if (st.isHost) st.syncSeq += 1;
      else if (typeof msg.seq === 'number') { if (msg.seq < st.syncSeq) return; st.syncSeq = msg.seq; }
      st.ignoreTickUntil = Date.now() + 1400;
      window.YTTogetherBridge?.applyRemotePlayback?.({ paused: Boolean(msg.paused), currentTime: msg.currentTime, seek: true });
      if (st.isHost) transport.send({ type: 'playback', seq: st.syncSeq, paused: Boolean(msg.paused), currentTime: msg.currentTime, seek: true });
    } else if (msg.type === 'sync_tick' && !st.isHost && msg.videoId) {
      if (Date.now() < st.ignoreTickUntil) return;
      if (typeof msg.seq === 'number') st.syncSeq = msg.seq;
      const cur = window.YTTogetherBridge?.getCurrentVideo?.();
      if (!cur || cur.videoId !== msg.videoId) {
        st.nowPlaying = { videoId: msg.videoId, title: msg.title, author: msg.author, paused: msg.paused, currentTime: msg.currentTime };
        window.YTTogetherBridge?.playRemoteVideo?.(st.nowPlaying);
      } else {
        window.YTTogetherBridge?.applyRemotePlayback?.({ paused: Boolean(msg.paused), currentTime: msg.currentTime, seek: Boolean(msg.paused) });
      }
    } else if (msg.type === 'reaction' && msg.emoji) {
      spawnReaction(msg.emoji, msg.senderName || 'Friend');
    } else if (msg.type === 'queue_add' && st.isHost && msg.item?.videoId) {
      if (st.perms.whoCanQueue !== 'everyone') return;
      st.queue.push(msg.item);
      broadcastState();
      renderUI();
    } else if (msg.type === 'queue_play' && st.isHost && msg.itemId) {
      if (st.perms.whoCanSwitch !== 'everyone') return;
      playSharedQueueById(msg.itemId);
    }
  }

  function playSharedQueueById(itemId) {
    const idx = st.queue.findIndex((q) => q.id === itemId);
    if (idx === -1) return;
    if (!st.isHost) {
      if (!canSwitch()) { window.YTTogetherBridge?.showToast?.('Only Host can switch videos'); return; }
      transport?.send({ type: 'queue_play', itemId }, st.hostId || null);
      return;
    }
    const [item] = st.queue.splice(idx, 1);
    st.syncSeq += 1;
    st.nowPlaying = { ...item, paused: false, currentTime: 0 };
    window.YTTogetherBridge?.playRemoteVideo?.(st.nowPlaying);
    transport?.send({ type: 'play_video', seq: st.syncSeq, video: st.nowPlaying });
    broadcastState();
    renderUI();
  }

  // Build emoji buttons
  for (const box of [el.drawerReactions, el.stageEmojis]) {
    if (!box) continue;
    for (const em of REACTIONS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tg-emoji-btn'; b.textContent = em;
      b.onclick = () => sendReaction(em);
      box.appendChild(b);
    }
  }

  el.btn?.addEventListener('click', () => { el.drawer.hidden = !el.drawer.hidden; });
  el.closeBtn?.addEventListener('click', () => { el.drawer.hidden = true; });
  el.createBtn?.addEventListener('click', () => startRoom(true, genRoomCode()));
  el.joinBtn?.addEventListener('click', () => { const c = normCode(el.joinInput.value); if (c) startRoom(false, c); });
  el.copyBtn?.addEventListener('click', () => { navigator.clipboard?.writeText(st.roomCode).catch(() => {}); window.YTTogetherBridge?.showToast?.(`Copied ${st.roomCode}`); });
  el.leaveBtn?.addEventListener('click', () => leaveRoom(false));
  el.stageQueueBtn?.addEventListener('click', () => { const c = window.YTTogetherBridge?.getCurrentVideo?.(); if (c) window.YTTogether.addSharedQueueItem(c); });

  el.connMode.value = st.connMode;
  el.customBox.hidden = st.connMode !== 'custom';
  el.customUrl.value = st.customUrl;
  el.connMode.addEventListener('change', () => {
    st.connMode = el.connMode.value; localStorage.setItem('yt_tg_mode', st.connMode);
    el.customBox.hidden = st.connMode !== 'custom';
  });
  el.customUrl.addEventListener('input', () => { st.customUrl = el.customUrl.value.trim(); localStorage.setItem('yt_tg_relay', st.customUrl); });
  el.lanBtn.addEventListener('click', async () => {
    try {
      const r = await fetch('/api/together/lan-relay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: !st.lanRunning }) }).then((x) => x.json());
      st.lanRunning = Boolean(r.running);
      el.lanList.hidden = !st.lanRunning;
      el.lanList.innerHTML = '';
      for (const a of (r.addresses || [])) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn btn-secondary btn-xs'; b.textContent = `${a.wsUrl} (${a.name})`;
        b.onclick = () => { navigator.clipboard?.writeText(a.wsUrl).catch(() => {}); el.customUrl.value = a.wsUrl; st.customUrl = a.wsUrl; localStorage.setItem('yt_tg_relay', a.wsUrl); window.YTTogetherBridge?.showToast?.('Copied!'); };
        el.lanList.appendChild(b);
      }
    } catch {}
  });

  const onPerm = () => {
    if (!st.isHost) return;
    st.perms.whoCanSwitch = el.permSwitch.value;
    st.perms.whoCanPause = el.permPause.value;
    st.perms.whoCanQueue = el.permQueue.value;
    broadcastState();
  };
  el.permSwitch.addEventListener('change', onPerm);
  el.permPause.addEventListener('change', onPerm);
  el.permQueue.addEventListener('change', onPerm);

  window.YTTogether = {
    isConnected: () => st.connected,
    canLocalSwitch: (notify) => { const ok = canSwitch(); if (!ok && notify) window.YTTogetherBridge?.showToast?.('Only Host can switch videos'); return ok; },
    canLocalPause: (notify) => { const ok = canPause(); if (!ok && notify) window.YTTogetherBridge?.showToast?.('Only Host can pause/seek'); return ok; },
    getSharedQueue: () => st.queue,
    addSharedQueueItem: async (urlOrItem) => {
      if (!canQueue()) { window.YTTogetherBridge?.showToast?.('Host disabled adding to Queue'); return; }
      let item = typeof urlOrItem === 'object' ? { ...urlOrItem } : null;
      if (!item) {
        const vid = extractYtId(urlOrItem);
        if (!vid) { window.YTTogetherBridge?.showToast?.('Invalid YouTube URL'); return; }
        try {
          const r = await fetch(`/api/meta?id=${encodeURIComponent(vid)}`).then((x) => x.json());
          item = r.item || { videoId: vid, title: `YouTube (${vid})`, author: 'YouTube', thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` };
        } catch {
          item = { videoId: vid, title: `YouTube (${vid})`, author: 'YouTube', thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` };
        }
      }
      item.id = 'sq_' + randId(8);
      item.addedBy = getName();
      if (st.isHost) { st.queue.push(item); broadcastState(); renderUI(); }
      else transport?.send({ type: 'queue_add', item }, st.hostId || null);
      window.YTTogetherBridge?.showToast?.('+ Shared Queue');
    },
    removeSharedQueueItem: (itemId) => {
      if (!st.isHost) return;
      st.queue = st.queue.filter((q) => q.id !== itemId);
      broadcastState();
      renderUI();
    },
    playSharedQueueItem: playSharedQueueById,
    playNextSharedQueue: () => { if (st.queue.length > 0) playSharedQueueById(st.queue[0].id); },
    onLocalVideoChanged: (video) => {
      if (!st.connected || !transport || !video?.videoId || !canSwitch()) return;
      if (st.isHost) st.syncSeq += 1; else st.ignoreTickUntil = Date.now() + 2000;
      st.nowPlaying = video;
      transport.send({ type: 'play_video', seq: st.isHost ? st.syncSeq : undefined, video });
    },
    onLocalPlaybackChanged: ({ paused, currentTime, seek }) => {
      if (!st.connected || !transport || !canPause()) return;
      if (st.isHost) st.syncSeq += 1; else st.ignoreTickUntil = Date.now() + 2000;
      transport.send({ type: 'playback', seq: st.isHost ? st.syncSeq : undefined, paused: Boolean(paused), currentTime, seek: true });
    },
    onLocalVideoEnded: () => {
      if (!st.connected) return false;
      if (st.isHost && st.queue.length > 0) { playSharedQueueById(st.queue[0].id); return true; }
      return !st.isHost;
    },
    onLanguageChanged: renderUI,
  };
})();
