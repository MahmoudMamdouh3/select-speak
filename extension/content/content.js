(() => {
  if (window.__SELECT_SPEAK_INSTALLED__) return;
  window.__SELECT_SPEAK_INSTALLED__ = true;

  const SUPPORTED_RE = /[A-Za-z\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const ENGLISH_RE = /[A-Za-z]/;

  const MSG = {
    SPEAK: 'SELECT_SPEAK_START',
    PAUSE_RESUME: 'SELECT_SPEAK_PAUSE_RESUME',
    STOP: 'SELECT_SPEAK_STOP',
    GET_STATE: 'SELECT_SPEAK_GET_STATE',
    STATE_CHANGED: 'SELECT_SPEAK_STATE_CHANGED',
    GET_SELECTION: 'SELECT_SPEAK_GET_SELECTION',
  };

  const SPEAKER_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
  const PAUSE_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>';
  const PLAY_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
  const STOP_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"></rect></svg>';

  let showFloatingButton = true;
  let currentSelectionText = '';
  let hidePillTimer = 0;
  let errorHideTimer = 0;

  chrome.storage.local.get({ showFloatingButton: true }, stored => {
    showFloatingButton = stored.showFloatingButton !== false;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.showFloatingButton) {
      showFloatingButton = changes.showFloatingButton.newValue !== false;
      if (!showFloatingButton) hidePill();
    }
  });

  const host = document.createElement('select-speak-host');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;';
  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; }
    .pill {
      position: fixed;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.22);
      background: linear-gradient(135deg, #134B3D, #1C6E5A);
      color: #FBF7EF;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.28);
      transition: transform 0.12s ease, opacity 0.12s ease;
      user-select: none;
    }
    .pill:hover { transform: translateY(-1px); background: #134B3D; }
    .pill:active { transform: scale(0.96); }
    .pill[hidden] { display: none; }
    .pill-tag {
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 999px;
      background: rgba(255,255,255,0.2);
      letter-spacing: 0.4px;
    }
    .bar {
      position: fixed;
      right: 18px;
      bottom: 18px;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 14px;
      border: 1px solid rgba(255,255,255,0.16);
      background: #142227;
      color: #F2F7F6;
      font-size: 12px;
      font-weight: 600;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
      max-width: 340px;
    }
    .bar[hidden] { display: none; }
    .bar.error { background: #3D1A1A; border-color: #C44D4D; color: #FFD8D8; }
    .bar-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #3AD1A5;
      flex-shrink: 0;
    }
    .bar.loading .bar-dot { background: #F0B85A; animation: pulse 0.9s infinite alternate; }
    .bar.paused .bar-dot { background: #94A8B0; }
    .bar.error .bar-dot { background: #F26B6B; }
    .bar-label {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar-btn {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      border: 1px solid rgba(255,255,255,0.18);
      background: rgba(255,255,255,0.08);
      color: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
    }
    .bar-btn:hover { background: rgba(255,255,255,0.18); }
    .bar-btn[hidden] { display: none; }
    @keyframes pulse { from { opacity: 0.35; } to { opacity: 1; } }
  `;

  const pillBtn = document.createElement('button');
  pillBtn.type = 'button';
  pillBtn.className = 'pill';
  pillBtn.hidden = true;
  pillBtn.setAttribute('aria-label', 'Read selection aloud');

  const pillIcon = document.createElement('span');
  pillIcon.style.display = 'inline-flex';
  pillIcon.innerHTML = SPEAKER_SVG;
  const pillText = document.createElement('span');
  pillText.textContent = 'Listen';
  const pillTag = document.createElement('span');
  pillTag.className = 'pill-tag';
  pillBtn.appendChild(pillIcon);
  pillBtn.appendChild(pillText);
  pillBtn.appendChild(pillTag);

  const barEl = document.createElement('div');
  barEl.className = 'bar';
  barEl.hidden = true;

  const barDot = document.createElement('span');
  barDot.className = 'bar-dot';
  const barLabel = document.createElement('span');
  barLabel.className = 'bar-label';

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'bar-btn';
  pauseBtn.setAttribute('aria-label', 'Pause or resume');
  pauseBtn.innerHTML = PAUSE_SVG;

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'bar-btn';
  stopBtn.setAttribute('aria-label', 'Stop');
  stopBtn.innerHTML = STOP_SVG;

  barEl.appendChild(barDot);
  barEl.appendChild(barLabel);
  barEl.appendChild(pauseBtn);
  barEl.appendChild(stopBtn);

  shadow.appendChild(style);
  shadow.appendChild(pillBtn);
  if (window === window.top) {
    shadow.appendChild(barEl);
  }

  function mountHost() {
    if (!host.isConnected && document.documentElement) {
      document.documentElement.appendChild(host);
    }
  }

  function detectBadge(text) {
    let ar = 0;
    let en = 0;
    for (const ch of text) {
      if (ARABIC_RE.test(ch)) ar++;
      else if (ENGLISH_RE.test(ch)) en++;
    }
    if (ar > 0 && en > 0) return 'EN·AR';
    return ar > 0 ? 'AR' : 'EN';
  }

  function readSelection() {
    const active = document.activeElement;
    if (active && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && /^(text|search|url|email|tel)$/i.test(active.type)))) {
      const start = active.selectionStart;
      const end = active.selectionEnd;
      if (typeof start === 'number' && typeof end === 'number' && end > start) {
        return {
          text: active.value.slice(start, end).trim(),
          rect: active.getBoundingClientRect(),
        };
      }
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      return { text: '', rect: null };
    }
    const text = sel.toString().trim();
    if (!text) return { text: '', rect: null };

    const range = sel.getRangeAt(0);
    const rects = range.getClientRects();
    const rect = rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
    return { text, rect };
  }

  function hidePill() {
    pillBtn.hidden = true;
    currentSelectionText = '';
  }

  function showPillAt(text, rect) {
    if (!showFloatingButton || !text || !SUPPORTED_RE.test(text) || !rect) {
      hidePill();
      return;
    }

    mountHost();
    currentSelectionText = text;
    pillTag.textContent = detectBadge(text);
    pillBtn.hidden = false;

    const pillW = pillBtn.offsetWidth || 108;
    const pillH = pillBtn.offsetHeight || 32;
    const margin = 10;

    let left = rect.left + rect.width / 2 - pillW / 2;
    left = Math.max(margin, Math.min(window.innerWidth - pillW - margin, left));

    let top = rect.top - pillH - 10;
    if (top < margin) {
      top = Math.min(window.innerHeight - pillH - margin, rect.bottom + 10);
    }

    pillBtn.style.left = Math.round(left) + 'px';
    pillBtn.style.top = Math.round(top) + 'px';
  }

  function renderPlaybackBar(state) {
    if (window !== window.top) return;
    clearTimeout(errorHideTimer);

    if (!state || state.status === 'idle') {
      barEl.hidden = true;
      return;
    }

    mountHost();
    barEl.hidden = false;
    barEl.className = 'bar ' + state.status;

    if (state.status === 'error') {
      barLabel.textContent = state.error || 'Playback error';
      pauseBtn.hidden = true;
      errorHideTimer = setTimeout(() => {
        barEl.hidden = true;
      }, 5000);
      return;
    }

    const langTag = state.lang ? state.lang.toUpperCase() : '';
    const progress = state.totalChunks > 1 ? ' (' + state.chunkIndex + '/' + state.totalChunks + ')' : '';
    if (state.status === 'loading') {
      barLabel.textContent = 'Synthesizing ' + langTag + progress + '...';
      pauseBtn.hidden = true;
    } else if (state.status === 'paused') {
      barLabel.textContent = 'Paused ' + langTag + progress;
      pauseBtn.hidden = false;
      pauseBtn.innerHTML = PLAY_SVG;
    } else {
      barLabel.textContent = 'Speaking ' + langTag + progress;
      pauseBtn.hidden = false;
      pauseBtn.innerHTML = PAUSE_SVG;
    }
  }

  pillBtn.addEventListener('mousedown', e => {
    e.preventDefault();
    e.stopPropagation();
  });

  pillBtn.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    const textToSpeak = currentSelectionText || readSelection().text;
    hidePill();
    if (!textToSpeak) return;
    chrome.runtime.sendMessage({ type: MSG.SPEAK, text: textToSpeak }).catch(() => {});
  });

  pauseBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MSG.PAUSE_RESUME }).catch(() => {});
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: MSG.STOP }).catch(() => {});
  });

  function scheduleSelectionCheck() {
    clearTimeout(hidePillTimer);
    hidePillTimer = setTimeout(() => {
      const { text, rect } = readSelection();
      if (text && rect && (rect.width > 0 || rect.height > 0)) {
        showPillAt(text, rect);
      } else {
        hidePill();
      }
    }, 30);
  }

  document.addEventListener('mouseup', e => {
    if (e.target === host) return;
    scheduleSelectionCheck();
  });

  document.addEventListener('keyup', e => {
    if (e.key === 'Escape') {
      hidePill();
      return;
    }
    if (e.shiftKey || e.key === 'a' || e.key === 'A') {
      scheduleSelectionCheck();
    }
  });

  document.addEventListener('mousedown', e => {
    if (e.target !== host) hidePill();
  });

  window.addEventListener('scroll', hidePill, { passive: true });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;
    if (message.type === MSG.GET_SELECTION) {
      sendResponse({ text: readSelection().text });
      return false;
    }
    if (message.type === MSG.STATE_CHANGED) {
      renderPlaybackBar(message.state);
      return false;
    }
    return false;
  });

  if (window === window.top) {
    chrome.runtime.sendMessage({ type: MSG.GET_STATE }, res => {
      if (!chrome.runtime.lastError && res && res.state) {
        renderPlaybackBar(res.state);
      }
    });
  }
})();
