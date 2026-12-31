'use strict';

(() => {
  const I18N = {
    en: {
      modeAccountFeed: 'YouTube.com Feed (Account)',
      modePlayerSearch: 'Player & Search',
      searchPlaceholder: 'Search YouTube or paste link…',
      goBtn: 'Go',
      queueTab: 'Queue',
      searchTab: 'Search',
      pasteUrlPlaceholder: 'Paste YouTube URL to queue…',
      readyLabel: 'YouTube Account Feed',
      togetherBtn: 'Watch Together',
      quickPipTitle: 'Quick launch YouTube PiP',
      pipBtn: 'YouTube PiP',
      loadingFeedHint: 'Loading YouTube.com with your saved account… Sign in inside YouTube to see your personal recommendations! (Or switch to Player & Search to use without MediaSource Hub.)',
      addCurrentQueue: '+ Queue',
      togetherTitle: 'YouTube Watch Together',
      nickLabel: 'Your nickname',
      createRoom: 'Create Room',
      joinRoom: 'Join',
      connModeTitle: 'Connection Mode (P2P / Relay / LAN)',
      connP2P: 'P2P Direct + Auto Fallback (no VPN)',
      connCustom: 'Custom Relay / Radmin VPN / LAN IP',
      lanStart: 'Start LAN / Radmin Relay',
      lanStop: 'Stop LAN Relay',
      copyBtn: 'Copy',
      leaveBtn: 'Leave',
      participantsLabel: 'Participants',
      reactionsLabel: 'Reactions (works in PiP too!)',
      permsTitle: 'Room Permissions',
      permSwitch: 'Who can switch videos',
      permPause: 'Who can pause / play / seek',
      permQueue: 'Who can add to Queue',
      permHost: 'Host only',
      permEveryone: 'Everyone',
      permOff: 'Disabled',
      guestPermHint: 'Only the Host can change room permissions.',
      pipDialogTitle: 'YouTube PiP Mode (Always on Top + Watch Together)',
      pipLaunch: 'Launch PiP',
      pipClose: 'Close PiP',
      opacityLabel: 'PiP Opacity',
      dynOpacityLabel: 'Dynamic Opacity (fade on hover, works in Lock)',
      dynHover: 'Hover opacity',
      dynIdle: 'Not hovered opacity',
      dynInLock: 'Enable in Lock mode',
      dynInUnlocked: 'Enable in Unlocked mode',
      lockLabel: 'Lock (Click-through: ignores clicks & dragging)',
      autoQueueLabel: 'Auto-play next video in Queue',
      adblockLabel: 'YouTube AdBlock (skip & hide ads in Feed and PiP)',
      hotkeysTitle: 'Global Hotkeys (work in games & while Locked)',
      emptyQueue: 'Queue is empty. Search YouTube or paste a link above.',
      emptySearch: 'Type a search query or paste a YouTube link.',
      searching: 'Searching YouTube…',
      pipOffline: 'PiP Offline',
      pipActive: 'PiP Active (Always on Top)',
      pipLocked: 'PiP Locked (Click-Through)',
      hkLabels: {
        playPause: 'Play / Pause',
        next: 'Next in Queue',
        prev: 'Previous video',
        seekFwd: 'Seek +10s',
        seekBack: 'Seek -10s',
        lock: 'Lock / Unlock click-through',
        dragResize: 'Hold + LMB Move / RMB Resize',
        closeAll: 'Close PiP',
      },
    },
    ru: {
      modeAccountFeed: 'Лента YouTube.com (Аккаунт)',
      modePlayerSearch: 'Плеер и Поиск',
      searchPlaceholder: 'Поиск YouTube или ссылка…',
      goBtn: 'Найти',
      queueTab: 'Очередь',
      searchTab: 'Поиск',
      pasteUrlPlaceholder: 'Вставьте ссылку YouTube в очередь…',
      readyLabel: 'Лента аккаунта YouTube',
      togetherBtn: 'Смотреть вместе',
      quickPipTitle: 'Быстрый запуск YouTube PiP',
      pipBtn: 'YouTube PiP',
      loadingFeedHint: 'Загрузка YouTube.com с вашим аккаунтом… Войдите в аккаунт Google прямо на странице, чтобы видеть личные рекомендации! (Или переключитесь на Плеер и Поиск.)',
      addCurrentQueue: '+ В очередь',
      togetherTitle: 'YouTube Watch Together',
      nickLabel: 'Ваш никнейм',
      createRoom: 'Создать комнату',
      joinRoom: 'Войти',
      connModeTitle: 'Подключение (P2P / Relay / LAN)',
      connP2P: 'P2P напрямую + Авто-резерв (без VPN)',
      connCustom: 'Свой Relay / Radmin VPN / LAN IP',
      lanStart: 'Запустить LAN / Radmin Relay',
      lanStop: 'Остановить LAN Relay',
      copyBtn: 'Копировать',
      leaveBtn: 'Выйти',
      participantsLabel: 'Участники',
      reactionsLabel: 'Реакции (видны и в PiP!)',
      permsTitle: 'Права комнаты',
      permSwitch: 'Кто может менять видео',
      permPause: 'Кто может ставить паузу / перематывать',
      permQueue: 'Кто может добавлять в очередь',
      permHost: 'Только хост',
      permEveryone: 'Все участники',
      permOff: 'Отключено',
      guestPermHint: 'Только хост может менять права в комнате.',
      pipDialogTitle: 'Режим YouTube PiP (Поверх окон + Watch Together)',
      pipLaunch: 'Запустить PiP',
      pipClose: 'Закрыть PiP',
      opacityLabel: 'Прозрачность PiP',
      dynOpacityLabel: 'Dynamic Opacity (прозрачность при наведении)',
      dynHover: 'Прозрачность при наведении',
      dynIdle: 'Прозрачность без наведения',
      dynInLock: 'Включить в режиме Lock',
      dynInUnlocked: 'Включить в режиме Unlocked',
      lockLabel: 'Lock (сквозь клики: не кликается и не двигается)',
      autoQueueLabel: 'Автопереключение следующего видео из очереди',
      adblockLabel: 'AdBlock для YouTube (скрывает и пропускает рекламу в ленте и PiP)',
      hotkeysTitle: 'Глобальные бинды (работают в играх и в Lock)',
      emptyQueue: 'Очередь пуста. Найдите видео или вставьте ссылку выше.',
      emptySearch: 'Введите запрос или вставьте ссылку YouTube.',
      searching: 'Поиск на YouTube…',
      pipOffline: 'PiP выключен',
      pipActive: 'PiP активен (Поверх окон)',
      pipLocked: 'PiP заблокирован (Lock)',
      hkLabels: {
        playPause: 'Пауза / Воспроизведение',
        next: 'Следующее из очереди',
        prev: 'Предыдущее видео',
        seekFwd: 'Перемотка +10с',
        seekBack: 'Перемотка -10с',
        lock: 'Вкл / Выкл Lock',
        dragResize: 'Зажать + ЛКМ двигать / ПКМ размер',
        closeAll: 'Закрыть PiP',
      },
    },
  };

  const DEFAULT_HOTKEYS = {
    playPause: 'Ctrl+Alt+Space',
    next: 'Ctrl+Alt+Right',
    prev: 'Ctrl+Alt+Left',
    seekFwd: 'Ctrl+Alt+Period',
    seekBack: 'Ctrl+Alt+Comma',
    lock: 'Ctrl+Alt+L',
    dragResize: 'Ctrl+Alt',
    closeAll: 'Ctrl+Alt+X',
  };

  const inHub = new URLSearchParams(location.search).get('hub') === '1' && window.parent !== window;

  const state = {
    lang: localStorage.getItem('yt_lang') === 'ru' ? 'ru' : 'en',
    mode: inHub ? 'feed' : 'player', // 'feed' (native youtube.com webview) | 'player' (built-in YT iframe)
    queue: [],
    history: [],
    searchResults: [],
    currentVideo: null, // { videoId, title, author, thumbnail, paused, currentTime, reportedAt }
    pipState: null,
    ytPlayer: null,
    ytApiReady: false,
    pendingPlayerVideoId: null,
    suppressLocalUntil: 0,
    recordingHotkey: null,
  };

  const t = (k) => I18N[state.lang]?.[k] ?? I18N.en[k] ?? k;

  const el = {
    sidebar: document.getElementById('ytSidebar'),
    toggleSidebarBtn: document.getElementById('toggleSidebarBtn'),
    modeFeedBtn: document.getElementById('modeFeedBtn'),
    modePlayerBtn: document.getElementById('modePlayerBtn'),
    searchForm: document.getElementById('ytSearchForm'),
    searchInput: document.getElementById('ytSearchInput'),
    queueCountBadge: document.getElementById('queueCountBadge'),
    searchCountBadge: document.getElementById('searchCountBadge'),
    sidePanelQueue: document.getElementById('sidePanelQueue'),
    sidePanelSearch: document.getElementById('sidePanelSearch'),
    queueUrlInput: document.getElementById('queueUrlInput'),
    queueAddBtn: document.getElementById('queueAddBtn'),
    queueList: document.getElementById('queueList'),
    searchResultsList: document.getElementById('searchResultsList'),
    nowPlayingLabel: document.getElementById('nowPlayingLabel'),
    ytWebviewMount: document.getElementById('ytWebviewMount'),
    ytPlayerStage: document.getElementById('ytPlayerStage'),
    playerBarTitle: document.getElementById('playerBarTitle'),
    prevQueueBtn: document.getElementById('prevQueueBtn'),
    playPauseBtn: document.getElementById('playPauseBtn'),
    nextQueueBtn: document.getElementById('nextQueueBtn'),
    addCurrentToQueueBtn: document.getElementById('addCurrentToQueueBtn'),
    quickLaunchPipBtn: document.getElementById('quickLaunchPipBtn'),
    openPipSettingsBtn: document.getElementById('openPipSettingsBtn'),
    pipDialog: document.getElementById('pipDialog'),
    pipStatusDot: document.getElementById('pipStatusDot'),
    pipStatusText: document.getElementById('pipStatusText'),
    pipLaunchBtn: document.getElementById('pipLaunchBtn'),
    pipCloseBtn: document.getElementById('pipCloseBtn'),
    pipOpacityRange: document.getElementById('pipOpacityRange'),
    pipOpacityVal: document.getElementById('pipOpacityVal'),
    pipDynToggle: document.getElementById('pipDynToggle'),
    pipDynSettings: document.getElementById('pipDynSettings'),
    pipDynHoverRange: document.getElementById('pipDynHoverRange'),
    pipDynHoverVal: document.getElementById('pipDynHoverVal'),
    pipDynIdleRange: document.getElementById('pipDynIdleRange'),
    pipDynIdleVal: document.getElementById('pipDynIdleVal'),
    pipDynLock: document.getElementById('pipDynLock'),
    pipDynUnlocked: document.getElementById('pipDynUnlocked'),
    pipLockToggle: document.getElementById('pipLockToggle'),
    pipAutoQueueToggle: document.getElementById('pipAutoQueueToggle'),
    ytAdblockToggle: document.getElementById('ytAdblockToggle'),
    pipHotkeysGrid: document.getElementById('pipHotkeysGrid'),
    togetherDrawer: document.getElementById('togetherDrawer'),
    toast: document.getElementById('toast'),
  };

  let toastTimer = null;
  function showToast(msg, ms = 3200) {
    el.toast.textContent = msg;
    if (typeof el.toast.showPopover === 'function') {
      try { el.toast.hidePopover(); } catch {}
      try { el.toast.showPopover(); } catch {}
    } else {
      el.toast.hidden = false;
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (typeof el.toast.hidePopover === 'function') {
        try { el.toast.hidePopover(); } catch {}
      } else {
        el.toast.hidden = true;
      }
    }, ms);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    for (const n of document.querySelectorAll('[data-i18n]')) {
      const k = n.getAttribute('data-i18n');
      if (k) n.textContent = t(k);
    }
    for (const n of document.querySelectorAll('[data-i18n-placeholder]')) {
      const k = n.getAttribute('data-i18n-placeholder');
      if (k) n.placeholder = t(k);
    }
    for (const b of document.querySelectorAll('.lang-btn')) {
      b.classList.toggle('active', b.dataset.lang === state.lang);
    }
    renderQueue();
    renderSearchResults();
    if (state.pipState) renderPipState(state.pipState);
    window.YTTogether?.onLanguageChanged?.();
  }

  // -------------------------------------------------------------------------
  // Hub Embedded YouTube.com Child WebView Sync
  // -------------------------------------------------------------------------
  function sendHubCtrl(cmd) {
    if (!inHub) return;
    try { window.parent.postMessage({ type: 'yt-hub-ctrl', cmd }, '*'); } catch {}
  }

  function syncYouTubeWebviewBounds() {
    if (!inHub) return;
    const modalOpen = Boolean(document.querySelector('dialog[open]'));
    if (state.mode !== 'feed' || modalOpen) {
      sendHubCtrl('youtube-hide');
      return;
    }
    const r = el.ytWebviewMount.getBoundingClientRect();
    let maxRight = r.right;
    if (el.togetherDrawer && !el.togetherDrawer.hidden) {
      const dr = el.togetherDrawer.getBoundingClientRect();
      if (dr.width > 0 && dr.left < maxRight) maxRight = dr.left;
    }
    const w = Math.round(maxRight - r.left);
    if (w >= 200 && r.height >= 120) {
      sendHubCtrl(`youtube-show?x=${Math.round(r.left)}&y=${Math.round(r.top)}&w=${w}&h=${Math.round(r.height)}`);
    } else {
      sendHubCtrl('youtube-hide');
    }
  }

  function setMode(mode) {
    state.mode = mode === 'feed' && inHub ? 'feed' : 'player';
    el.modeFeedBtn.classList.toggle('active', state.mode === 'feed');
    el.modePlayerBtn.classList.toggle('active', state.mode === 'player');
    el.ytWebviewMount.hidden = state.mode !== 'feed';
    el.ytPlayerStage.hidden = state.mode !== 'player';
    if (state.mode === 'feed' && state.ytPlayer?.pauseVideo) {
      try { state.ytPlayer.pauseVideo(); } catch {}
    }
    requestAnimationFrame(syncYouTubeWebviewBounds);
  }

  if (el.ytWebviewMount && typeof ResizeObserver === 'function') {
    new ResizeObserver(syncYouTubeWebviewBounds).observe(el.ytWebviewMount);
  }
  window.addEventListener('resize', syncYouTubeWebviewBounds);
  window.addEventListener('message', (ev) => {
    if (ev.data && ev.data.type === 'ms-tab-activated') {
      requestAnimationFrame(syncYouTubeWebviewBounds);
    }
  });
  for (const dlg of document.querySelectorAll('dialog')) {
    new MutationObserver(syncYouTubeWebviewBounds).observe(dlg, { attributes: true, attributeFilter: ['open'] });
    dlg.addEventListener('close', syncYouTubeWebviewBounds);
  }
  if (el.togetherDrawer) {
    new MutationObserver(syncYouTubeWebviewBounds).observe(el.togetherDrawer, { attributes: true, attributeFilter: ['hidden'] });
  }

  // -------------------------------------------------------------------------
  // Built-in YouTube IFrame Player
  // -------------------------------------------------------------------------
  window.onYouTubeIframeAPIReady = () => {
    state.ytApiReady = true;
    if (state.pendingPlayerVideoId) {
      ensureYtPlayer(state.pendingPlayerVideoId);
      state.pendingPlayerVideoId = null;
    }
  };

  function ensureYtPlayer(videoId) {
    if (!state.ytApiReady || typeof YT === 'undefined' || !YT.Player) {
      state.pendingPlayerVideoId = videoId;
      return;
    }
    if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === 'function') {
      state.ytPlayer.loadVideoById(videoId);
      return;
    }
    state.ytPlayer = new YT.Player('ytIframeTarget', {
      videoId,
      playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onStateChange: (ev) => {
          if (Date.now() < state.suppressLocalUntil) return;
          const st = ev.data;
          if (st === 1 || st === 2) {
            const paused = st === 2;
            const curTime = state.ytPlayer?.getCurrentTime?.() || 0;
            if (state.currentVideo) {
              state.currentVideo.paused = paused;
              state.currentVideo.currentTime = curTime;
              state.currentVideo.reportedAt = Date.now();
            }
            window.YTTogether?.onLocalPlaybackChanged?.({ paused, currentTime: curTime, seek: true });
          } else if (st === 0) {
            // Video ended -> auto-advance Queue!
            if (window.YTTogether?.onLocalVideoEnded?.()) return;
            if (state.pipState?.config?.autoAdvanceQueue !== false) {
              playNextInQueue();
            }
          }
        },
      },
    });
  }

  function pushLiveCmd(payload) {
    fetch('/api/yt/live-cmd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }

  function playVideo(item, { fromRemote = false, startAt = 0, paused = false } = {}) {
    if (!item || !item.videoId) return;
    if (!fromRemote && window.YTTogether?.isConnected?.() && !window.YTTogether.canLocalSwitch(true)) return;

    if (state.currentVideo && state.currentVideo.videoId !== item.videoId) {
      state.history.push(state.currentVideo);
      if (state.history.length > 40) state.history.shift();
    }

    state.currentVideo = {
      videoId: item.videoId,
      url: `https://www.youtube.com/watch?v=${item.videoId}`,
      title: item.title || `YouTube (${item.videoId})`,
      author: item.author || 'YouTube',
      thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
      paused: Boolean(paused),
      currentTime: startAt || 0,
      reportedAt: Date.now(),
    };
    el.nowPlayingLabel.textContent = state.currentVideo.title;
    el.playerBarTitle.textContent = state.currentVideo.title;

    // Also sync to native youtube.com feed & PiP overlay!
    pushLiveCmd({ cmd: 'open_video', videoId: item.videoId, currentTime: startAt || 0, paused: Boolean(paused) });

    if (state.mode === 'player') {
      state.suppressLocalUntil = Date.now() + 1400;
      ensureYtPlayer(item.videoId);
      if (startAt > 1 && state.ytPlayer?.seekTo) {
        setTimeout(() => { try { state.ytPlayer.seekTo(startAt, true); } catch {} }, 600);
      }
      if (paused && state.ytPlayer?.pauseVideo) {
        setTimeout(() => { try { state.ytPlayer.pauseVideo(); } catch {} }, 650);
      }
    }

    if (!fromRemote) {
      window.YTTogether?.onLocalVideoChanged?.(state.currentVideo);
    }
  }

  // -------------------------------------------------------------------------
  // Queue & Search
  // -------------------------------------------------------------------------
  async function loadQueue() {
    try {
      const r = await api('/api/queue');
      state.queue = r.queue || [];
      renderQueue();
    } catch {}
  }

  async function addToQueue(urlOrItem) {
    if (window.YTTogether?.isConnected?.()) {
      window.YTTogether.addSharedQueueItem(urlOrItem);
      return;
    }
    try {
      const payload = typeof urlOrItem === 'string' ? { url: urlOrItem } : urlOrItem;
      const r = await api('/api/queue', { method: 'POST', body: JSON.stringify(payload) });
      state.queue = r.queue || [];
      renderQueue();
      showToast('+ Queue');
    } catch (err) {
      showToast(err.message, 3200);
    }
  }

  async function removeFromQueue(itemId) {
    if (window.YTTogether?.isConnected?.()) {
      window.YTTogether.removeSharedQueueItem(itemId);
      return;
    }
    try {
      const r = await api(`/api/queue?id=${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      state.queue = r.queue || [];
      renderQueue();
    } catch {}
  }

  function playNextInQueue() {
    if (window.YTTogether?.isConnected?.()) {
      window.YTTogether.playNextSharedQueue();
      return;
    }
    if (state.queue.length === 0) return;
    const next = state.queue.shift();
    api(`/api/queue?id=${encodeURIComponent(next.id)}`, { method: 'DELETE' }).catch(() => {});
    renderQueue();
    playVideo(next);
  }

  function playPrevHistory() {
    if (state.history.length === 0) return;
    const prev = state.history.pop();
    playVideo(prev);
  }

  function renderQueue() {
    const list = window.YTTogether?.isConnected?.() ? window.YTTogether.getSharedQueue() : state.queue;
    el.queueCountBadge.textContent = String(list.length);
    el.queueList.innerHTML = '';
    if (list.length === 0) {
      const d = document.createElement('div');
      d.className = 'empty-msg';
      d.textContent = t('emptyQueue');
      el.queueList.appendChild(d);
      return;
    }
    for (const item of list) {
      const card = document.createElement('div');
      card.className = 'yt-item-card';
      card.onclick = () => {
        if (window.YTTogether?.isConnected?.()) {
          window.YTTogether.playSharedQueueItem(item.id);
        } else {
          removeFromQueue(item.id);
          playVideo(item);
        }
      };

      const img = document.createElement('img');
      img.className = 'yt-item-thumb';
      img.src = item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
      img.alt = '';

      const info = document.createElement('div');
      info.className = 'yt-item-info';
      const title = document.createElement('div');
      title.className = 'yt-item-title';
      title.textContent = item.title || item.videoId;
      const sub = document.createElement('div');
      sub.className = 'yt-item-sub';
      sub.textContent = item.addedBy ? `${item.author || 'YouTube'} • ${item.addedBy}` : (item.author || 'YouTube');
      info.append(title, sub);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-secondary btn-xs';
      del.textContent = '✕';
      del.onclick = (e) => { e.stopPropagation(); removeFromQueue(item.id); };

      card.append(img, info, del);
      el.queueList.appendChild(card);
    }
  }

  function renderSearchResults() {
    el.searchCountBadge.textContent = String(state.searchResults.length);
    el.searchResultsList.innerHTML = '';
    if (state.searchResults.length === 0) {
      const d = document.createElement('div');
      d.className = 'empty-msg';
      d.textContent = t('emptySearch');
      el.searchResultsList.appendChild(d);
      return;
    }
    for (const item of state.searchResults) {
      const card = document.createElement('div');
      card.className = 'yt-item-card';
      card.onclick = () => playVideo(item);

      const img = document.createElement('img');
      img.className = 'yt-item-thumb';
      img.src = item.thumbnail;
      img.alt = '';

      const info = document.createElement('div');
      info.className = 'yt-item-info';
      const title = document.createElement('div');
      title.className = 'yt-item-title';
      title.textContent = item.title;
      const sub = document.createElement('div');
      sub.className = 'yt-item-sub';
      sub.textContent = item.author || 'YouTube';
      info.append(title, sub);

      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'btn btn-secondary btn-xs';
      qBtn.textContent = '+ Q';
      qBtn.onclick = (e) => { e.stopPropagation(); addToQueue(item); };

      card.append(img, info, qBtn);
      el.searchResultsList.appendChild(card);
    }
  }

  // -------------------------------------------------------------------------
  // PiP Settings, Dynamic Opacity & Hotkeys
  // -------------------------------------------------------------------------
  function renderPipState(st) {
    state.pipState = st;
    if (!st) return;
    el.pipStatusDot.classList.toggle('on', Boolean(st.running));
    el.pipStatusText.textContent = st.running ? (st.locked ? t('pipLocked') : t('pipActive')) : t('pipOffline');
    el.pipLaunchBtn.hidden = Boolean(st.running);
    el.pipCloseBtn.hidden = !st.running;
    el.pipLockToggle.checked = Boolean(st.locked);

    const cfg = st.config || {};
    const opPct = Math.round((cfg.opacity ?? 0.92) * 100);
    el.pipOpacityRange.value = String(opPct);
    el.pipOpacityVal.textContent = `${opPct}%`;

    const dyn = cfg.dynamicOpacity || {};
    el.pipDynToggle.checked = Boolean(dyn.enabled);
    el.pipDynSettings.hidden = !dyn.enabled;
    const hPct = Math.round((dyn.hoverOpacity ?? 0.25) * 100);
    const iPct = Math.round((dyn.idleOpacity ?? 0.95) * 100);
    el.pipDynHoverRange.value = String(hPct);
    el.pipDynHoverVal.textContent = `${hPct}%`;
    el.pipDynIdleRange.value = String(iPct);
    el.pipDynIdleVal.textContent = `${iPct}%`;
    el.pipDynLock.checked = dyn.inLock !== false;
    el.pipDynUnlocked.checked = Boolean(dyn.inUnlocked);
    el.pipAutoQueueToggle.checked = cfg.autoAdvanceQueue !== false;
    if (el.ytAdblockToggle) el.ytAdblockToggle.checked = cfg.adblock !== false;

    const hks = cfg.hotkeys || DEFAULT_HOTKEYS;
    const labels = I18N[state.lang]?.hkLabels || I18N.en.hkLabels;
    el.pipHotkeysGrid.innerHTML = '';
    for (const key of Object.keys(DEFAULT_HOTKEYS)) {
      const row = document.createElement('div');
      row.className = 'hk-row';
      const lbl = document.createElement('span');
      lbl.textContent = labels[key] || key;
      const acts = document.createElement('div');
      acts.className = 'hk-acts';
      const rst = document.createElement('button');
      rst.type = 'button';
      rst.className = 'btn btn-secondary btn-xs';
      rst.textContent = '↺';
      rst.onclick = () => patchPipConfig({ hotkeys: { [key]: DEFAULT_HOTKEYS[key] } });
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hk-btn' + (state.recordingHotkey === key ? ' recording' : '');
      btn.textContent = state.recordingHotkey === key ? 'Press keys…' : (hks[key] || DEFAULT_HOTKEYS[key]);
      btn.onclick = () => {
        state.recordingHotkey = key;
        renderPipState(state.pipState);
      };
      acts.append(rst, btn);
      row.append(lbl, acts);
      el.pipHotkeysGrid.appendChild(row);
    }
  }

  async function patchPipConfig(patch) {
    try {
      const st = await api('/api/pip/config', { method: 'PATCH', body: JSON.stringify(patch) });
      renderPipState(st);
    } catch {}
  }

  async function launchPip() {
    try {
      const cur = window.YTTogetherBridge?.getCurrentVideo?.();
      const vid = cur?.videoId || '';
      const curTime = cur?.currentTime || 0;
      if (state.ytPlayer?.pauseVideo) {
        try { state.ytPlayer.pauseVideo(); } catch {}
      }
      await api('/api/pip/launch', { method: 'POST', body: JSON.stringify({ videoId: vid, currentTime: curTime }) });
      showToast('YouTube PiP launched!');
    } catch (err) {
      showToast(err.message, 4000);
    }
  }

  // Physical e.code hotkey recorder (works on any keyboard layout including Russian)
  window.addEventListener('keydown', (e) => {
    if (!state.recordingHotkey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      state.recordingHotkey = null;
      renderPipState(state.pipState);
      return;
    }
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    const modOnly = ['ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight', 'MetaLeft', 'MetaRight'];
    if (!modOnly.includes(e.code)) {
      let name = e.code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '');
      parts.push(name);
    } else if (state.recordingHotkey !== 'dragResize') {
      return;
    }
    if (parts.length === 0) return;
    const bind = parts.join('+');
    const k = state.recordingHotkey;
    state.recordingHotkey = null;
    patchPipConfig({ hotkeys: { [k]: bind } });
  }, true);

  // -------------------------------------------------------------------------
  // UI Events
  // -------------------------------------------------------------------------
  for (const b of document.querySelectorAll('.lang-btn')) {
    b.addEventListener('click', () => {
      state.lang = b.dataset.lang === 'ru' ? 'ru' : 'en';
      localStorage.setItem('yt_lang', state.lang);
      applyI18n();
    });
  }

  el.toggleSidebarBtn.addEventListener('click', () => {
    el.sidebar.classList.toggle('collapsed');
    setTimeout(syncYouTubeWebviewBounds, 200);
  });

  el.modeFeedBtn.addEventListener('click', () => setMode('feed'));
  el.modePlayerBtn.addEventListener('click', () => setMode('player'));

  for (const tabBtn of document.querySelectorAll('.side-tab')) {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.sideTab;
      for (const b of document.querySelectorAll('.side-tab')) b.classList.toggle('active', b.dataset.sideTab === target);
      el.sidePanelQueue.hidden = target !== 'queue';
      el.sidePanelSearch.hidden = target !== 'search';
    });
  }

  el.searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = el.searchInput.value.trim();
    if (!q) return;
    document.querySelector('.side-tab[data-side-tab="search"]')?.click();
    el.searchResultsList.innerHTML = `<div class="empty-msg">${t('searching')}</div>`;
    try {
      const r = await api(`/api/search?q=${encodeURIComponent(q)}`);
      state.searchResults = r.items || [];
      renderSearchResults();
    } catch (err) {
      el.searchResultsList.innerHTML = `<div class="empty-msg">${err.message}</div>`;
    }
  });

  el.queueAddBtn.addEventListener('click', () => {
    const u = el.queueUrlInput.value.trim();
    if (!u) return;
    addToQueue(u);
    el.queueUrlInput.value = '';
  });

  el.addCurrentToQueueBtn.addEventListener('click', () => {
    if (state.currentVideo) addToQueue(state.currentVideo);
  });

  el.prevQueueBtn.addEventListener('click', playPrevHistory);
  el.nextQueueBtn.addEventListener('click', playNextInQueue);
  el.playPauseBtn.addEventListener('click', () => {
    if (!state.ytPlayer) return;
    if (window.YTTogether?.isConnected?.() && !window.YTTogether.canLocalPause(true)) return;
    const st = state.ytPlayer.getPlayerState?.();
    if (st === 1) state.ytPlayer.pauseVideo();
    else state.ytPlayer.playVideo();
  });

  el.quickLaunchPipBtn.addEventListener('click', launchPip);
  el.openPipSettingsBtn.addEventListener('click', () => {
    el.pipDialog.showModal();
    api('/api/pip/state').then(renderPipState).catch(() => {});
  });
  el.pipLaunchBtn.addEventListener('click', launchPip);
  el.pipCloseBtn.addEventListener('click', () => api('/api/pip/close', { method: 'POST' }).then(renderPipState).catch(() => {}));

  el.pipOpacityRange.addEventListener('input', () => {
    el.pipOpacityVal.textContent = `${el.pipOpacityRange.value}%`;
  });
  el.pipOpacityRange.addEventListener('change', () => patchPipConfig({ opacity: Number(el.pipOpacityRange.value) / 100 }));
  el.pipDynToggle.addEventListener('change', () => {
    el.pipDynSettings.hidden = !el.pipDynToggle.checked;
    patchPipConfig({ dynamicOpacity: { enabled: el.pipDynToggle.checked } });
  });
  el.pipDynHoverRange.addEventListener('input', () => { el.pipDynHoverVal.textContent = `${el.pipDynHoverRange.value}%`; });
  el.pipDynHoverRange.addEventListener('change', () => patchPipConfig({ dynamicOpacity: { hoverOpacity: Number(el.pipDynHoverRange.value) / 100 } }));
  el.pipDynIdleRange.addEventListener('input', () => { el.pipDynIdleVal.textContent = `${el.pipDynIdleRange.value}%`; });
  el.pipDynIdleRange.addEventListener('change', () => patchPipConfig({ dynamicOpacity: { idleOpacity: Number(el.pipDynIdleRange.value) / 100 } }));
  el.pipDynLock.addEventListener('change', () => patchPipConfig({ dynamicOpacity: { inLock: el.pipDynLock.checked } }));
  el.pipDynUnlocked.addEventListener('change', () => patchPipConfig({ dynamicOpacity: { inUnlocked: el.pipDynUnlocked.checked } }));
  el.pipLockToggle.addEventListener('change', () => api('/api/pip/lock', { method: 'POST', body: JSON.stringify({ locked: el.pipLockToggle.checked }) }).then(renderPipState).catch(() => {}));
  el.pipAutoQueueToggle.addEventListener('change', () => patchPipConfig({ autoAdvanceQueue: el.pipAutoQueueToggle.checked }));
  el.ytAdblockToggle?.addEventListener('change', () => patchPipConfig({ adblock: el.ytAdblockToggle.checked }));

  // -------------------------------------------------------------------------
  // SSE Live Events from server.js (PiP state + youtube.com / yt-pip live video!)
  // -------------------------------------------------------------------------
  const es = new EventSource('/api/events');
  es.addEventListener('pip-state', (ev) => {
    try { renderPipState(JSON.parse(ev.data)); } catch {}
  });
  es.addEventListener('pip-cmd', (ev) => {
    try {
      const d = JSON.parse(ev.data);
      if (d.command === 'next') playNextInQueue();
      else if (d.command === 'prev') playPrevHistory();
      else if (d.command === 'return_to_app') {
        sendHubCtrl('youtube-focus');
        if (d.videoId && state.mode === 'player') {
          playVideo({ videoId: d.videoId }, { fromRemote: true, startAt: d.currentTime || 0, paused: false });
        }
      }
    } catch {}
  });
  es.addEventListener('queue-updated', (ev) => {
    try {
      const d = JSON.parse(ev.data);
      if (Array.isArray(d.queue)) {
        state.queue = d.queue;
        renderQueue();
      }
      if (d.added && window.YTTogether?.isConnected?.()) {
        window.YTTogether.addSharedQueueItem(d.added);
      }
    } catch {}
  });
  es.addEventListener('yt-fullscreen', (ev) => {
    try {
      const d = JSON.parse(ev.data);
      sendHubCtrl(d.fullscreen ? 'youtube-fullscreen?on=1' : 'youtube-fullscreen?on=0');
    } catch {}
  });
  es.addEventListener('yt-live', (ev) => {
    try {
      const d = JSON.parse(ev.data);
      if (!d || !d.videoId) return;
      const prev = state.currentVideo;
      const idChanged = !prev || prev.videoId !== d.videoId;
      const pauseChanged = !idChanged && prev && Boolean(prev.paused) !== Boolean(d.paused);
      state.currentVideo = {
        videoId: d.videoId,
        url: d.url,
        title: d.title || prev?.title || `YouTube (${d.videoId})`,
        author: d.author || prev?.author || 'YouTube',
        thumbnail: d.thumbnail,
        paused: Boolean(d.paused),
        currentTime: typeof d.currentTime === 'number' ? d.currentTime : 0,
        reportedAt: Date.now(),
      };
      el.nowPlayingLabel.textContent = state.currentVideo.title;
      el.playerBarTitle.textContent = state.currentVideo.title;
      if (idChanged && Date.now() >= state.suppressLocalUntil) {
        window.YTTogether?.onLocalVideoChanged?.(state.currentVideo);
      } else if (pauseChanged && Date.now() >= state.suppressLocalUntil) {
        window.YTTogether?.onLocalPlaybackChanged?.({
          paused: Boolean(d.paused),
          currentTime: state.currentVideo.currentTime,
          seek: true,
        });
      }
    } catch {}
  });

  // -------------------------------------------------------------------------
  // Bridge for public/together.js
  // -------------------------------------------------------------------------
  window.YTTogetherBridge = {
    showToast,
    renderQueue,
    getCurrentVideo: () => {
      if (state.mode === 'player' && state.ytPlayer && state.currentVideo) {
        const st = state.ytPlayer.getPlayerState?.();
        const curTime = state.ytPlayer.getCurrentTime?.() || state.currentVideo.currentTime || 0;
        return {
          ...state.currentVideo,
          paused: st === 2 || st === 5,
          currentTime: curTime,
        };
      }
      if (!state.currentVideo) return null;
      const extra = state.currentVideo.paused ? 0 : Math.min(2.5, Math.max(0, (Date.now() - (state.currentVideo.reportedAt || Date.now())) / 1000));
      return { ...state.currentVideo, currentTime: (state.currentVideo.currentTime || 0) + extra };
    },
    playRemoteVideo: (video) => {
      state.suppressLocalUntil = Date.now() + 1800;
      playVideo(video, { fromRemote: true, startAt: video.currentTime || 0, paused: Boolean(video.paused) });
    },
    applyRemotePlayback: ({ paused, currentTime, seek }) => {
      state.suppressLocalUntil = Date.now() + 1000;
      // Forward to both youtube_stage AND yt-pip.exe!
      pushLiveCmd({ cmd: 'playback', paused: Boolean(paused), currentTime, seek: Boolean(seek) });

      if (state.mode === 'player' && state.ytPlayer) {
        try {
          const cur = state.ytPlayer.getCurrentTime?.() || 0;
          if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
            const diff = currentTime - cur;
            const absDiff = Math.abs(diff);
            if (seek || absDiff > 2.4) {
              state.ytPlayer.seekTo(currentTime, true);
              state.ytPlayer.setPlaybackRate(1);
            } else if (!paused && absDiff > 0.4) {
              state.ytPlayer.setPlaybackRate(diff > 0 ? 1.1 : 0.9);
            } else {
              state.ytPlayer.setPlaybackRate(1);
            }
          }
          if (paused) state.ytPlayer.pauseVideo();
          else state.ytPlayer.playVideo();
        } catch {}
      }
    },
    sendLiveReaction: (emoji, senderName) => {
      pushLiveCmd({ cmd: 'reaction', emoji, senderName });
    },
  };

  // Init
  applyI18n();
  setMode(inHub ? 'feed' : 'player');
  loadQueue();
})();
