import { DEFAULT_SETTINGS, MSG } from '../shared/constants.js';
import { segmentEnglishArabic } from '../shared/language.js';
import { checkLocalHealth, synthesizeSegment } from './providers.js';

const CONTEXT_MENU_ID = 'select-speak-read-selection';
const OFFSCREEN_PATH = 'offscreen/offscreen.html';

let offscreenCreating = null;
let sessionId = 0;
let activeAbort = null;
let activeSegments = [];
let activePromises = new Map();
let activeIndex = -1;
let activeTabId = null;

let playbackState = {
  status: 'idle',
  lang: null,
  chunkIndex: 0,
  totalChunks: 0,
  error: '',
};

async function getSettings() {
  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

function broadcastState(patch) {
  playbackState = { ...playbackState, ...patch };
  chrome.runtime.sendMessage({ type: MSG.STATE_CHANGED, state: playbackState }).catch(() => {});
  if (activeTabId !== null) {
    chrome.tabs.sendMessage(activeTabId, { type: MSG.STATE_CHANGED, state: playbackState }).catch(() => {});
  }
}

async function ensureOffscreenDocument() {
  if (typeof chrome.runtime.getContexts === 'function') {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [chrome.runtime.getURL(OFFSCREEN_PATH)],
    });
    if (existing.length > 0) return;
  }

  if (!offscreenCreating) {
    offscreenCreating = chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Play synthesized neural speech audio independently of page CSP.',
    }).catch(err => {
      if (!String(err).includes('Only a single offscreen document')) {
        throw err;
      }
    }).finally(() => {
      offscreenCreating = null;
    });
  }

  await offscreenCreating;
}

function prefetchSegment(idx, currentSessionId, settings, signal) {
  if (idx < 0 || idx >= activeSegments.length) return null;
  if (activePromises.has(idx)) return activePromises.get(idx);

  const seg = activeSegments[idx];
  const promise = synthesizeSegment(seg.text, seg.lang, settings, signal).catch(err => {
    if (currentSessionId === sessionId) {
      return Promise.reject(err);
    }
    return null;
  });
  activePromises.set(idx, promise);
  return promise;
}

async function playSegmentAt(idx, currentSessionId, settings, signal) {
  if (currentSessionId !== sessionId) return;
  if (idx >= activeSegments.length) {
    await stopPlayback();
    return;
  }

  activeIndex = idx;
  const seg = activeSegments[idx];
  broadcastState({
    status: 'loading',
    lang: seg.lang,
    chunkIndex: idx + 1,
    totalChunks: activeSegments.length,
    error: '',
  });

  prefetchSegment(idx + 1, currentSessionId, settings, signal);

  let dataUrl;
  try {
    dataUrl = await prefetchSegment(idx, currentSessionId, settings, signal);
  } catch (err) {
    if (currentSessionId !== sessionId || (err && err.name === 'AbortError')) return;
    broadcastState({
      status: 'error',
      error: err && err.message ? err.message : 'Speech synthesis failed.',
    });
    return;
  }

  if (currentSessionId !== sessionId || !dataUrl) return;

  try {
    await ensureOffscreenDocument();
    const res = await chrome.runtime.sendMessage({
      type: MSG.OFFSCREEN_PLAY,
      dataUrl,
      rate: settings.rate,
      sessionId: currentSessionId,
      index: idx,
    });
    if (currentSessionId !== sessionId) return;
    if (!res || !res.ok) {
      throw new Error((res && res.error) || 'Failed to play audio.');
    }
    broadcastState({
      status: 'playing',
      lang: seg.lang,
      chunkIndex: idx + 1,
      totalChunks: activeSegments.length,
      error: '',
    });
  } catch (err) {
    if (currentSessionId !== sessionId) return;
    broadcastState({
      status: 'error',
      error: err && err.message ? err.message : 'Audio playback error.',
    });
  }
}

async function stopPlayback(silentError = '') {
  sessionId++;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  activeSegments = [];
  activePromises.clear();
  activeIndex = -1;

  try {
    await chrome.runtime.sendMessage({ type: MSG.OFFSCREEN_STOP });
  } catch {}

  broadcastState({
    status: silentError ? 'error' : 'idle',
    lang: null,
    chunkIndex: 0,
    totalChunks: 0,
    error: silentError,
  });
}

async function startSpeaking(rawText, tabId = null) {
  const prevTab = activeTabId;
  await stopPlayback();
  if (tabId !== null) {
    activeTabId = tabId;
  } else if (prevTab !== null) {
    activeTabId = prevTab;
  }

  const parsed = segmentEnglishArabic(rawText);
  if (!parsed.supported) {
    broadcastState({
      status: 'error',
      lang: null,
      chunkIndex: 0,
      totalChunks: 0,
      error: 'Only English and Arabic text is supported.',
    });
    return { ok: false, error: 'Only English and Arabic text is supported.' };
  }

  const currentSessionId = sessionId;
  activeAbort = new AbortController();
  activeSegments = parsed.segments;
  activePromises = new Map();
  const settings = await getSettings();

  playSegmentAt(0, currentSessionId, settings, activeAbort.signal);
  return { ok: true, primary: parsed.primary, totalChunks: parsed.segments.length };
}

async function togglePauseResume() {
  if (playbackState.status !== 'playing' && playbackState.status !== 'paused') {
    return { ok: false };
  }
  try {
    const res = await chrome.runtime.sendMessage({ type: MSG.OFFSCREEN_PAUSE_RESUME });
    if (res && res.ok) {
      broadcastState({ status: res.paused ? 'paused' : 'playing' });
      return { ok: true, paused: res.paused };
    }
  } catch {}
  return { ok: false };
}

async function getSelectedTextFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return { text: '', tabId: null };

  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: MSG.GET_SELECTION });
    if (res && res.text) return { text: res.text, tabId: tab.id };
  } catch {}

  try {
    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => (window.getSelection ? window.getSelection().toString().trim() : ''),
    });
    const match = injected.find(frame => frame && frame.result);
    if (match) return { text: match.result, tabId: tab.id };
  } catch {}

  return { text: '', tabId: tab.id };
}

function registerContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Read aloud with SelectSpeak (EN / AR)',
      contexts: ['selection'],
    });
  });
}

chrome.runtime.onInstalled.addListener(registerContextMenu);
chrome.runtime.onStartup.addListener(registerContextMenu);

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CONTEXT_MENU_ID && info.selectionText) {
    startSpeaking(info.selectionText, tab && tab.id ? tab.id : null);
  }
});

chrome.commands.onCommand.addListener(async command => {
  if (command === 'speak-selection') {
    const { text, tabId } = await getSelectedTextFromActiveTab();
    if (text) startSpeaking(text, tabId);
  } else if (command === 'toggle-pause') {
    togglePauseResume();
  } else if (command === 'stop-playback') {
    stopPlayback();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.rate) {
    chrome.runtime.sendMessage({
      type: MSG.OFFSCREEN_SET_RATE,
      rate: changes.rate.newValue,
    }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === MSG.SPEAK) {
    const tabId = sender && sender.tab && sender.tab.id ? sender.tab.id : null;
    startSpeaking(message.text || '', tabId).then(sendResponse);
    return true;
  }

  if (message.type === MSG.PAUSE_RESUME) {
    togglePauseResume().then(sendResponse);
    return true;
  }

  if (message.type === MSG.STOP) {
    stopPlayback().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === MSG.GET_STATE) {
    sendResponse({ state: playbackState });
    return false;
  }

  if (message.type === MSG.CHECK_HEALTH) {
    getSettings()
      .then(s => checkLocalHealth(message.localUrl || s.localUrl))
      .then(sendResponse);
    return true;
  }

  if (message.type === MSG.OFFSCREEN_ENDED) {
    if (message.sessionId === sessionId && message.index === activeIndex) {
      getSettings().then(settings => {
        if (activeAbort && message.sessionId === sessionId) {
          playSegmentAt(activeIndex + 1, sessionId, settings, activeAbort.signal);
        }
      });
    }
    return false;
  }

  if (message.type === MSG.OFFSCREEN_ERROR) {
    if (message.sessionId === sessionId) {
      stopPlayback(message.error || 'Audio playback failed.');
    }
    return false;
  }

  return false;
});
