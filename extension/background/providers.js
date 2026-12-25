function bytesToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function normalizeBaseUrl(url) {
  return (url || 'http://127.0.0.1:8787').replace(/\/+$/, '');
}

async function synthesizeLocal(text, lang, settings, signal) {
  const baseUrl = normalizeBaseUrl(settings.localUrl);
  const voice = lang === 'ar' ? settings.arVoice : settings.enVoice;
  let response;

  try {
    response = await fetch(baseUrl + '/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
      signal,
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    throw new Error('Local TTS service is offline at ' + baseUrl + '. Start select-speak-tts.service or run scripts/install_service.sh.');
  }

  if (!response.ok) {
    let detail = 'HTTP ' + response.status;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error) detail = errJson.error;
    } catch {}
    throw new Error('Local TTS error: ' + detail);
  }

  const buffer = await response.arrayBuffer();
  return 'data:audio/mpeg;base64,' + bytesToBase64(buffer);
}

async function synthesizeOpenAI(text, lang, settings, signal) {
  const apiKey = (settings.openaiApiKey || '').trim();
  if (!apiKey) {
    throw new Error('OpenAI API key is not configured in SelectSpeak settings.');
  }

  const voice = lang === 'ar' ? settings.openaiArVoice : settings.openaiEnVoice;
  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + apiKey,
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini-tts',
      voice: voice || 'ash',
      input: text,
      response_format: 'mp3',
    }),
    signal,
  });

  if (!response.ok) {
    let detail = 'HTTP ' + response.status;
    try {
      const errJson = await response.json();
      if (errJson && errJson.error && errJson.error.message) detail = errJson.error.message;
    } catch {}
    throw new Error('OpenAI TTS error: ' + detail);
  }

  const buffer = await response.arrayBuffer();
  return 'data:audio/mpeg;base64,' + bytesToBase64(buffer);
}

async function synthesizeElevenLabs(text, lang, settings, signal) {
  const apiKey = (settings.elevenlabsApiKey || '').trim();
  if (!apiKey) {
    throw new Error('ElevenLabs API key is not configured in SelectSpeak settings.');
  }

  const voiceId = (lang === 'ar' ? settings.elevenlabsArVoice : settings.elevenlabsEnVoice) || 'pNInz6obpgDQGcFmaJgB';
  const url = 'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=mp3_44100_128';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': apiKey,
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: settings.elevenlabsModel || 'eleven_multilingual_v2',
    }),
    signal,
  });

  if (!response.ok) {
    let detail = 'HTTP ' + response.status;
    try {
      const errJson = await response.json();
      if (errJson && errJson.detail && errJson.detail.message) detail = errJson.detail.message;
      else if (errJson && typeof errJson.detail === 'string') detail = errJson.detail;
    } catch {}
    throw new Error('ElevenLabs TTS error: ' + detail);
  }

  const buffer = await response.arrayBuffer();
  return 'data:audio/mpeg;base64,' + bytesToBase64(buffer);
}

export async function synthesizeSegment(text, lang, settings, signal) {
  if (settings.provider === 'openai') {
    return synthesizeOpenAI(text, lang, settings, signal);
  }
  if (settings.provider === 'elevenlabs') {
    return synthesizeElevenLabs(text, lang, settings, signal);
  }
  return synthesizeLocal(text, lang, settings, signal);
}

export async function checkLocalHealth(localUrl) {
  const baseUrl = normalizeBaseUrl(localUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(baseUrl + '/health', { signal: controller.signal });
    if (!response.ok) return { ok: false };
    const data = await response.json();
    return { ok: data && data.status === 'ok', engine: data.engine || 'edge-tts' };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}
