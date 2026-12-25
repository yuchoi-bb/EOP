// 읽어 주기: IndexedDB 캐시 → Gemini TTS → 브라우저 음성(Web Speech) 순서.
// 속도는 재생 속도로 조절하므로 0.8x/1.0x/1.2x가 캐시 하나를 같이 쓴다.
import { idb } from './idb';
import { callGemini, hasKey } from './gemini';
import { ttsBlob } from './audio';
import { getData, settingsOf } from './store';
import { plain } from './text';

const STYLE = {
  script: 'Friendly native American English speaker, natural conversational pace, clear articulation for a learner to shadow',
  eva: 'Professional, friendly female interviewer in an English speaking test, standard American accent, clear and unhurried',
  word: 'Pronounce this single English word once, slowly and very clearly, standard American accent',
  ko: '차분하고 또렷한 한국어 내레이션',
};

const inflight = new Map();
let coolUntil = 0;
const listeners = new Set();
let source = ''; // 마지막 재생 소스: 'gemini' | 'web'
let lastError = '';
export const onTtsSource = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const ttsInfo = () => ({ source, lastError });
function report(s, err = '') {
  if (s === source && err === lastError) return;
  source = s; lastError = err;
  listeners.forEach((f) => f());
}

async function hash(s) {
  if (!globalThis.crypto?.subtle) return s;
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
function spec(text, kind) {
  const s = settingsOf(getData());
  return { model: s.ttsModel, voice: kind === 'eva' ? s.evaVoice : s.scriptVoice, text: plain(text).replace(/\s+/g, ' ').trim(), kind };
}
const keyOf = (q) => hash(`${q.model}|${q.voice}|${q.kind}|${q.text}`);

export async function isCached(text, kind = 'script') {
  const v = await idb.get('tts', await keyOf(spec(text, kind))).catch(() => null);
  return !!v;
}

// 음성 Blob을 준비한다. 같은 문장의 동시 요청은 하나로 합친다.
export async function fetchSpeech(text, kind = 'script', { force = false } = {}) {
  const q = spec(text, kind);
  const key = await keyOf(q);
  const hit = await idb.get('tts', key).catch(() => null);
  if (hit) return hit;
  if (!hasKey()) throw Object.assign(new Error('API Key 없음'), { reason: 'NO_KEY' });
  if (!force && Date.now() < coolUntil) throw new Error(lastError || '잠시 쉬는 중');
  if (inflight.has(key)) return inflight.get(key);
  const job = (async () => {
    const part = { text: q.text };
    if (!/gemini-(2|3\.[0-7])/.test(q.model)) part.speechMetadata = { style: STYLE[kind] };
    try {
      const j = await callGemini(q.model, {
        contents: [{ role: 'user', parts: [part] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: q.voice } } },
        },
      }, { timeout: 25000 });
      const inline = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!inline) throw new Error('음성이 비어 있어요');
      const blob = ttsBlob(inline);
      await idb.set('tts', key, blob).catch(() => {});
      return blob;
    } catch (e) {
      coolUntil = Date.now() + (e.status === 429 ? 60000 : e.reason === 'NETWORK' ? 10000 : 20000);
      report(source, e.message);
      throw e;
    }
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}
export const prefetch = (text, kind) => { fetchSpeech(text, kind).catch(() => {}); };

// ── 재생 ──
const abortErr = () => new DOMException('중단됨', 'AbortError');
let el;
const audioEl = () => (el ??= Object.assign(new Audio(), { preload: 'auto' }));

export function playBlob(blob, { rate = 1, signal } = {}) {
  return new Promise((res, rej) => {
    if (signal?.aborted) return rej(abortErr());
    const a = audioEl();
    const url = URL.createObjectURL(blob);
    const done = (fn, v) => {
      a.onended = a.onerror = null;
      signal?.removeEventListener('abort', stop);
      URL.revokeObjectURL(url);
      fn(v);
    };
    const stop = () => { a.pause(); done(rej, abortErr()); };
    a.src = url;
    a.preservesPitch = true;
    a.defaultPlaybackRate = rate;
    a.playbackRate = rate;
    a.onended = () => done(res);
    a.onerror = () => done(rej, new Error('재생 오류'));
    signal?.addEventListener('abort', stop);
    a.play().catch((e) => { if (a.onended) done(rej, e); });
  });
}

const voicesReady = () => new Promise((res) => {
  const v = speechSynthesis.getVoices();
  if (v.length) return res(v);
  const t = setTimeout(() => res(speechSynthesis.getVoices()), 800);
  speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); res(speechSynthesis.getVoices()); }, { once: true });
});

async function webSpeak(text, { rate = 1, lang = 'en-US', signal } = {}) {
  if (!('speechSynthesis' in window)) throw new Error('이 브라우저는 음성 읽기를 지원하지 않아요.');
  const voices = await voicesReady();
  if (signal?.aborted) throw abortErr();
  speechSynthesis.cancel();
  return new Promise((res, rej) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    // 안드로이드는 'en_US'로 표기하기도 한다
    const v = voices.find((x) => x.lang.replace('_', '-') === lang);
    if (v) u.voice = v;
    // 안드로이드 Chrome은 onend가 누락될 때가 있어 예상 시간으로 보호한다
    const guard = setTimeout(() => finish(res), (text.length * (lang === 'ko-KR' ? 260 : 110)) / rate + 5000);
    const stop = () => { speechSynthesis.cancel(); finish(rej, abortErr()); };
    const finish = (fn, val) => {
      clearTimeout(guard);
      u.onend = u.onerror = null;
      signal?.removeEventListener('abort', stop);
      fn(val);
    };
    u.onend = () => finish(res);
    u.onerror = (e) => finish(rej, new Error(`음성 읽기 오류(${e.error})`));
    signal?.addEventListener('abort', stop);
    speechSynthesis.speak(u);
  });
}

// 끝까지 읽으면 resolve, signal로 멈추면 AbortError.
export async function speak(text, { kind = 'script', rate = 1, signal } = {}) {
  let blob = null;
  try { blob = await fetchSpeech(text, kind); } catch { /* 아래에서 폴백 */ }
  if (signal?.aborted) throw abortErr();
  if (blob) {
    try {
      report('gemini');
      return await playBlob(blob, { rate, signal });
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  report('web', lastError);
  return webSpeak(plain(text), { rate: kind === 'word' ? rate * 0.85 : rate, lang: kind === 'ko' ? 'ko-KR' : 'en-US', signal });
}

export const isAbort = (e) => e?.name === 'AbortError';
export const wait = (ms, signal) => new Promise((res, rej) => {
  if (signal?.aborted) return rej(abortErr());
  const stop = () => { clearTimeout(t); rej(abortErr()); };
  const t = setTimeout(() => { signal?.removeEventListener('abort', stop); res(); }, ms);
  signal?.addEventListener('abort', stop);
});
