export const DEFAULT_SETTINGS = {
  provider: 'local',
  localUrl: 'http://127.0.0.1:8787',
  enVoice: 'en-US-AndrewMultilingualNeural',
  arVoice: 'ar-EG-ShakirNeural',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini-tts',
  openaiEnVoice: 'ash',
  openaiArVoice: 'onyx',
  elevenlabsApiKey: '',
  elevenlabsModel: 'eleven_multilingual_v2',
  elevenlabsEnVoice: 'pNInz6obpgDQGcFmaJgB',
  elevenlabsArVoice: 'pNInz6obpgDQGcFmaJgB',
  rate: 1.0,
  showFloatingButton: true,
};

export const LOCAL_VOICES = {
  en: [
    { id: 'en-US-AndrewMultilingualNeural', label: 'Andrew Multilingual — US Male (HD)' },
    { id: 'en-US-BrianMultilingualNeural', label: 'Brian Multilingual — US Male (HD)' },
    { id: 'en-US-AvaMultilingualNeural', label: 'Ava Multilingual — US Female (HD)' },
    { id: 'en-US-EmmaMultilingualNeural', label: 'Emma Multilingual — US Female (HD)' },
    { id: 'en-GB-RyanNeural', label: 'Ryan — UK Male (HD)' },
    { id: 'en-GB-SoniaNeural', label: 'Sonia — UK Female (HD)' },
  ],
  ar: [
    { id: 'ar-EG-ShakirNeural', label: 'Shakir — مصري ذكر (HD)' },
    { id: 'ar-EG-SalmaNeural', label: 'Salma — مصري أنثى (HD)' },
    { id: 'ar-SA-HamedNeural', label: 'Hamed — سعودي ذكر (HD)' },
    { id: 'ar-SA-ZariyahNeural', label: 'Zariyah — سعودي أنثى (HD)' },
    { id: 'ar-AE-HamdanNeural', label: 'Hamdan — إماراتي ذكر (HD)' },
    { id: 'ar-AE-FatimaNeural', label: 'Fatima — إماراتي أنثى (HD)' },
    { id: 'ar-JO-TaimNeural', label: 'Taim — أردني ذكر (HD)' },
    { id: 'ar-JO-SanaNeural', label: 'Sana — أردني أنثى (HD)' },
  ],
};

export const OPENAI_MODELS = [
  { id: 'gpt-4o-mini-tts', label: 'gpt-4o-mini-tts (Latest HD)' },
  { id: 'tts-1-hd', label: 'tts-1-hd (Studio HD)' },
];

export const OPENAI_VOICES = [
  { id: 'ash', label: 'Ash (Male)' },
  { id: 'onyx', label: 'Onyx (Deep Male)' },
  { id: 'echo', label: 'Echo (Male)' },
  { id: 'alloy', label: 'Alloy (Neutral)' },
  { id: 'nova', label: 'Nova (Female)' },
  { id: 'shimmer', label: 'Shimmer (Female)' },
];

export const ELEVENLABS_MODELS = [
  { id: 'eleven_multilingual_v2', label: 'Multilingual v2 (Highest Quality)' },
  { id: 'eleven_flash_v2_5', label: 'Flash v2.5 (Ultra Low Latency)' },
];

export const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5];

export const MSG = {
  SPEAK: 'SELECT_SPEAK_START',
  PAUSE_RESUME: 'SELECT_SPEAK_PAUSE_RESUME',
  STOP: 'SELECT_SPEAK_STOP',
  GET_STATE: 'SELECT_SPEAK_GET_STATE',
  STATE_CHANGED: 'SELECT_SPEAK_STATE_CHANGED',
  CHECK_HEALTH: 'SELECT_SPEAK_CHECK_HEALTH',
  GET_SELECTION: 'SELECT_SPEAK_GET_SELECTION',
  OFFSCREEN_PLAY: 'OFFSCREEN_PLAY',
  OFFSCREEN_PAUSE_RESUME: 'OFFSCREEN_PAUSE_RESUME',
  OFFSCREEN_STOP: 'OFFSCREEN_STOP',
  OFFSCREEN_SET_RATE: 'OFFSCREEN_SET_RATE',
  OFFSCREEN_ENDED: 'OFFSCREEN_ENDED',
  OFFSCREEN_ERROR: 'OFFSCREEN_ERROR',
};
