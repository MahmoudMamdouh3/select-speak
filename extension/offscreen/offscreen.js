import { MSG } from '../shared/constants.js';

const player = new Audio();
let activeSessionId = 0;
let activeIndex = -1;

player.addEventListener('ended', () => {
  if (!activeSessionId) return;
  const sessionId = activeSessionId;
  const index = activeIndex;
  chrome.runtime.sendMessage({ type: MSG.OFFSCREEN_ENDED, sessionId, index }).catch(() => {});
});

player.addEventListener('error', () => {
  if (!activeSessionId) return;
  const sessionId = activeSessionId;
  const index = activeIndex;
  chrome.runtime.sendMessage({
    type: MSG.OFFSCREEN_ERROR,
    sessionId,
    index,
    error: 'Audio playback failed.',
  }).catch(() => {});
});

function applyRate(rate) {
  const safeRate = Math.min(2.0, Math.max(0.5, Number(rate) || 1.0));
  player.playbackRate = safeRate;
  if ('preservesPitch' in player) player.preservesPitch = true;
  if ('webkitPreservesPitch' in player) player.webkitPreservesPitch = true;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === MSG.OFFSCREEN_PLAY) {
    activeSessionId = message.sessionId;
    activeIndex = message.index;
    player.pause();
    player.src = message.dataUrl;
    applyRate(message.rate);
    player.play()
      .then(() => sendResponse({ ok: true }))
      .catch(err => sendResponse({ ok: false, error: err && err.message ? err.message : 'Playback blocked' }));
    return true;
  }

  if (message.type === MSG.OFFSCREEN_PAUSE_RESUME) {
    if (!activeSessionId || !player.src) {
      sendResponse({ ok: false, paused: false });
      return false;
    }
    if (player.paused) {
      player.play()
        .then(() => sendResponse({ ok: true, paused: false }))
        .catch(() => sendResponse({ ok: false, paused: true }));
      return true;
    }
    player.pause();
    sendResponse({ ok: true, paused: true });
    return false;
  }

  if (message.type === MSG.OFFSCREEN_STOP) {
    activeSessionId = 0;
    activeIndex = -1;
    player.pause();
    player.removeAttribute('src');
    player.load();
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === MSG.OFFSCREEN_SET_RATE) {
    applyRate(message.rate);
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
