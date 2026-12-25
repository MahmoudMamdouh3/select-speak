import {
  DEFAULT_SETTINGS,
  ELEVENLABS_MODELS,
  LOCAL_VOICES,
  MSG,
  OPENAI_MODELS,
  OPENAI_VOICES,
  SPEED_OPTIONS,
} from '../shared/constants.js';

const statusBadgeEl = document.getElementById('statusBadge');
const playbackCardEl = document.getElementById('playbackCard');
const playbackLabelEl = document.getElementById('playbackLabel');
const pauseBtn = document.getElementById('pauseBtn');
const stopBtn = document.getElementById('stopBtn');
const providerSelect = document.getElementById('providerSelect');
const localSection = document.getElementById('localSection');
const openaiSection = document.getElementById('openaiSection');
const elevenlabsSection = document.getElementById('elevenlabsSection');
const localUrlInput = document.getElementById('localUrlInput');
const enVoiceSelect = document.getElementById('enVoiceSelect');
const arVoiceSelect = document.getElementById('arVoiceSelect');
const openaiKeyInput = document.getElementById('openaiKeyInput');
const openaiModelSelect = document.getElementById('openaiModelSelect');
const openaiEnSelect = document.getElementById('openaiEnSelect');
const openaiArSelect = document.getElementById('openaiArSelect');
const elevenKeyInput = document.getElementById('elevenKeyInput');
const elevenModelSelect = document.getElementById('elevenModelSelect');
const elevenEnInput = document.getElementById('elevenEnInput');
const elevenArInput = document.getElementById('elevenArInput');
const speedGroupEl = document.getElementById('speedGroup');
const floatingToggle = document.getElementById('floatingToggle');
const testEnBtn = document.getElementById('testEnBtn');
const testArBtn = document.getElementById('testArBtn');
const errorBoxEl = document.getElementById('errorBox');

let settings = { ...DEFAULT_SETTINGS };

function fillSelect(selectEl, items) {
  selectEl.innerHTML = '';
  for (const item of items) {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = item.label;
    selectEl.appendChild(opt);
  }
}

function renderSpeedButtons() {
  speedGroupEl.innerHTML = '';
  for (const rate of SPEED_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'speed-btn' + (Number(settings.rate) === rate ? ' active' : '');
    btn.textContent = rate + '×';
    btn.addEventListener('click', () => {
      updateSetting({ rate });
      renderSpeedButtons();
    });
    speedGroupEl.appendChild(btn);
  }
}

function updateProviderSections() {
  localSection.hidden = settings.provider !== 'local';
  openaiSection.hidden = settings.provider !== 'openai';
  elevenlabsSection.hidden = settings.provider !== 'elevenlabs';
}

async function refreshHealth() {
  if (settings.provider !== 'local') {
    const hasKey = settings.provider === 'openai'
      ? Boolean((settings.openaiApiKey || '').trim())
      : Boolean((settings.elevenlabsApiKey || '').trim());
    statusBadgeEl.textContent = hasKey ? 'API Ready' : 'Key Required';
    statusBadgeEl.className = 'status-badge ' + (hasKey ? 'ok' : 'offline');
    return;
  }

  statusBadgeEl.textContent = 'Checking...';
  statusBadgeEl.className = 'status-badge';
  try {
    const res = await chrome.runtime.sendMessage({
      type: MSG.CHECK_HEALTH,
      localUrl: settings.localUrl,
    });
    if (res && res.ok) {
      statusBadgeEl.textContent = 'HD Ready';
      statusBadgeEl.className = 'status-badge ok';
      errorBoxEl.hidden = true;
    } else {
      statusBadgeEl.textContent = 'Server Offline';
      statusBadgeEl.className = 'status-badge offline';
    }
  } catch {
    statusBadgeEl.textContent = 'Server Offline';
    statusBadgeEl.className = 'status-badge offline';
  }
}

function renderPlaybackState(state) {
  if (!state || state.status === 'idle') {
    playbackCardEl.hidden = true;
    return;
  }

  if (state.status === 'error') {
    playbackCardEl.hidden = true;
    errorBoxEl.textContent = state.error || 'Playback error.';
    errorBoxEl.hidden = false;
    return;
  }

  errorBoxEl.hidden = true;
  playbackCardEl.hidden = false;
  const langTag = state.lang ? state.lang.toUpperCase() : '';
  const count = state.totalChunks > 1 ? ' (' + state.chunkIndex + '/' + state.totalChunks + ')' : '';

  if (state.status === 'loading') {
    playbackLabelEl.textContent = 'Synthesizing ' + langTag + count + '...';
    pauseBtn.hidden = true;
  } else if (state.status === 'paused') {
    playbackLabelEl.textContent = 'Paused ' + langTag + count;
    pauseBtn.hidden = false;
    pauseBtn.textContent = 'Resume';
  } else {
    playbackLabelEl.textContent = 'Speaking ' + langTag + count;
    pauseBtn.hidden = false;
    pauseBtn.textContent = 'Pause';
  }
}

function updateSetting(patch) {
  settings = { ...settings, ...patch };
  chrome.storage.local.set(patch);
}

async function init() {
  fillSelect(enVoiceSelect, LOCAL_VOICES.en);
  fillSelect(arVoiceSelect, LOCAL_VOICES.ar);
  fillSelect(openaiModelSelect, OPENAI_MODELS);
  fillSelect(openaiEnSelect, OPENAI_VOICES);
  fillSelect(openaiArSelect, OPENAI_VOICES);
  fillSelect(elevenModelSelect, ELEVENLABS_MODELS);

  const stored = await chrome.storage.local.get(DEFAULT_SETTINGS);
  settings = { ...DEFAULT_SETTINGS, ...stored };

  providerSelect.value = settings.provider;
  localUrlInput.value = settings.localUrl;
  enVoiceSelect.value = settings.enVoice;
  arVoiceSelect.value = settings.arVoice;
  openaiKeyInput.value = settings.openaiApiKey;
  openaiModelSelect.value = settings.openaiModel;
  openaiEnSelect.value = settings.openaiEnVoice;
  openaiArSelect.value = settings.openaiArVoice;
  elevenKeyInput.value = settings.elevenlabsApiKey;
  elevenModelSelect.value = settings.elevenlabsModel;
  elevenEnInput.value = settings.elevenlabsEnVoice;
  elevenArInput.value = settings.elevenlabsArVoice;
  floatingToggle.checked = settings.showFloatingButton !== false;

  updateProviderSections();
  renderSpeedButtons();
  refreshHealth();

  chrome.runtime.sendMessage({ type: MSG.GET_STATE }, res => {
    if (!chrome.runtime.lastError && res && res.state) {
      renderPlaybackState(res.state);
    }
  });
}

providerSelect.addEventListener('change', () => {
  updateSetting({ provider: providerSelect.value });
  updateProviderSections();
  refreshHealth();
});

localUrlInput.addEventListener('change', () => {
  updateSetting({ localUrl: localUrlInput.value.trim() || DEFAULT_SETTINGS.localUrl });
  refreshHealth();
});

enVoiceSelect.addEventListener('change', () => updateSetting({ enVoice: enVoiceSelect.value }));
arVoiceSelect.addEventListener('change', () => updateSetting({ arVoice: arVoiceSelect.value }));
openaiKeyInput.addEventListener('change', () => {
  updateSetting({ openaiApiKey: openaiKeyInput.value.trim() });
  refreshHealth();
});
openaiModelSelect.addEventListener('change', () => updateSetting({ openaiModel: openaiModelSelect.value }));
openaiEnSelect.addEventListener('change', () => updateSetting({ openaiEnVoice: openaiEnSelect.value }));
openaiArSelect.addEventListener('change', () => updateSetting({ openaiArVoice: openaiArSelect.value }));
elevenKeyInput.addEventListener('change', () => {
  updateSetting({ elevenlabsApiKey: elevenKeyInput.value.trim() });
  refreshHealth();
});
elevenModelSelect.addEventListener('change', () => updateSetting({ elevenlabsModel: elevenModelSelect.value }));
elevenEnInput.addEventListener('change', () => updateSetting({ elevenlabsEnVoice: elevenEnInput.value.trim() }));
elevenArInput.addEventListener('change', () => updateSetting({ elevenlabsArVoice: elevenArInput.value.trim() }));
floatingToggle.addEventListener('change', () => updateSetting({ showFloatingButton: floatingToggle.checked }));

pauseBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: MSG.PAUSE_RESUME }).catch(() => {});
});

stopBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: MSG.STOP }).catch(() => {});
});

testEnBtn.addEventListener('click', () => {
  errorBoxEl.hidden = true;
  chrome.runtime.sendMessage({
    type: MSG.SPEAK,
    text: 'Select any English or Arabic text on any page to hear it spoken clearly.',
  }).catch(() => {});
});

testArBtn.addEventListener('click', () => {
  errorBoxEl.hidden = true;
  chrome.runtime.sendMessage({
    type: MSG.SPEAK,
    text: 'حدد أي كلمة أو جملة باللغة العربية أو الإنجليزية في أي صفحة للاستماع إلى نطقها بوضوح.',
  }).catch(() => {});
});

chrome.runtime.onMessage.addListener(message => {
  if (message && message.type === MSG.STATE_CHANGED) {
    renderPlaybackState(message.state);
  }
});

init();
