const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ENGLISH_CHAR_RE = /[A-Za-z]/;
const MAX_CHUNK_CHARS = 380;

export function classifyChar(ch) {
  if (ARABIC_CHAR_RE.test(ch)) return 'ar';
  if (ENGLISH_CHAR_RE.test(ch)) return 'en';
  return null;
}

export function detectPrimaryLanguage(text) {
  let arCount = 0;
  let enCount = 0;
  for (const ch of text) {
    if (ARABIC_CHAR_RE.test(ch)) arCount++;
    else if (ENGLISH_CHAR_RE.test(ch)) enCount++;
  }
  if (arCount === 0 && enCount === 0) return null;
  return arCount >= enCount ? 'ar' : 'en';
}

function splitLongText(text, maxChars) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const sentences = cleaned.split(/(?<=[.!?\u061F\u061B])\s+/);
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      const words = sentence.split(/\s+/);
      let part = '';
      for (const word of words) {
        const candidate = part ? part + ' ' + word : word;
        if (candidate.length > maxChars && part) {
          chunks.push(part);
          part = word;
        } else {
          part = candidate;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    const candidate = current ? current + ' ' + sentence : sentence;
    if (candidate.length > maxChars && current) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export function segmentEnglishArabic(rawText) {
  const normalized = (rawText || '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { supported: false, segments: [] };
  }

  const primary = detectPrimaryLanguage(normalized);
  if (!primary) {
    return { supported: false, segments: [] };
  }

  const tokens = normalized.split(/(\s+)/);
  const rawRuns = [];
  let activeLang = null;
  let buffer = '';

  for (const token of tokens) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      if (buffer) buffer += ' ';
      continue;
    }

    const tokenLang = detectPrimaryLanguage(token);
    if (!tokenLang) {
      buffer += token;
      continue;
    }

    if (activeLang && tokenLang !== activeLang) {
      const trimmed = buffer.trim();
      if (trimmed) rawRuns.push({ lang: activeLang, text: trimmed });
      buffer = token;
      activeLang = tokenLang;
    } else {
      if (!activeLang) activeLang = tokenLang;
      buffer += token;
    }
  }

  if (buffer.trim()) {
    rawRuns.push({ lang: activeLang || primary, text: buffer.trim() });
  }

  const segments = [];
  for (const run of rawRuns) {
    if (!detectPrimaryLanguage(run.text)) continue;
    for (const piece of splitLongText(run.text, MAX_CHUNK_CHARS)) {
      segments.push({ lang: run.lang, text: piece });
    }
  }

  return {
    supported: segments.length > 0,
    primary,
    segments,
  };
}
