// 읽어 주기 순서
// API Key 있음: IndexedDB 캐시 → Gemini TTS → 앱에 넣어 둔 음성 → 기기 음성(Web Speech)
// API Key 없음: 앱에 넣어 둔 음성 → 기기 음성
// 속도는 재생 속도로 조절하므로 0.8x/1.0x/1.2x가 캐시 하나를 같이 쓴다.
import { idb } from './idb';
import { callGemini, hasKey } from './gemini';
import { ttsBlob } from './audio';
import { getData, settingsOf } from './store';
import { plain } from './text';
import { clean, voiceId } from './voiceId';
import voices from '../data/voices.json';

const STYLE = {
  script: 'Friendly native American English speaker, natural conversational pace, clear articulation for a learner to shadow',
  eva: 'Professional, friendly female interviewer in an English speaking test, standard American accent, clear and unhurried',
  word: 'Pronounce this single English word once, slowly and very clearly, standard American accent',
  ko: '차분하고 또렷한 한국어 내레이션',
};

const inflight = new Map();
let coolUntil = 0;
const listeners = new Set();
let source = ''; // 마지막 재생 소스: 'audio' | 'web'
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
  return { model: s.ttsModel, voice: kind === 'eva' ? s.evaVoice : s.scriptVoice, text: clean(plain(text)), kind };
}
const keyOf = (q) => hash(`${q.model}|${q.voice}|${q.kind}|${q.text}`);

// 기본 스크립트와 질문은 자연스러운 AI 음성으로 미리 녹음해 두었다(public/voice, tools/voice).
const bundledIds = new Set(voices.ids);
const appId = (text, kind) => voiceId(kind !== 'eva' && settingsOf(getData()).gender === 'm' ? `${kind}-m` : kind, clean(plain(text)));
async function bundled(text, kind) {
  const id = appId(text, kind);
  if (!bundledIds.has(id)) return null;
  const key = `app${voices.v}:${id}`;
  const hit = await idb.get('tts', key).catch(() => null);
  if (hit) return hit;
  const r = await fetch(`${import.meta.env.BASE_URL}voice/${id}.mp3`);
  if (!r.ok) throw new Error(`음성 파일 ${r.status}`);
  const blob = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' });
  await idb.set('tts', key, blob).catch(() => {});
  return blob;
}

export async function isCached(text, kind = 'script') {
  if (!hasKey()) return !!(await idb.get('tts', `app${voices.v}:${appId(text, kind)}`).catch(() => null));
  const v = await idb.get('tts', await keyOf(spec(text, kind))).catch(() => null);
  return !!v;
}

// 음성 Blob을 준비한다. force는 Gemini 음성을 꼭 받아야 할 때(미리 저장) 쓴다.
export async function fetchSpeech(text, kind = 'script', opt = {}) {
  if (hasKey()) {
    try { return await gemini(text, kind, opt); } catch (e) {
      const b = opt.force ? null : await bundled(text, kind).catch(() => null);
      if (b) return b;
      throw e;
    }
  }
  const b = await bundled(text, kind);
  if (b) return b;
  throw Object.assign(new Error('API Key 없음'), { reason: 'NO_KEY' });
}
// 같은 문장의 동시 요청은 하나로 합친다.
async function gemini(text, kind = 'script', { force = false } = {}) {
  const q = spec(text, kind);
  const key = await keyOf(q);
  const hit = await idb.get('tts', key).catch(() => null);
  if (hit) return hit;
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
// 앱에 든 음성을 미리 내려받아 둔다. 화면을 끄거나 인터넷이 끊겨도 이어서 들을 수 있다.
export async function warm(items) {
  for (const [text, kind] of items) { try { await bundled(text, kind); } catch { return; } }
}

// ── 재생 ──
const abortErr = () => new DOMException('중단됨', 'AbortError');
let el;
const audioEl = () => (el ??= Object.assign(new Audio(), { preload: 'auto' }));

// 잠금 화면의 일시정지/재생. 진행 중이던 순서를 잃지 않고 소리만 멈춘다.
export const pauseAudio = () => el?.pause();
export const resumeAudio = () => el?.play().catch(() => {});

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
  const list = await voicesReady();
  if (signal?.aborted) throw abortErr();
  speechSynthesis.cancel();
  return new Promise((res, rej) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    // 안드로이드는 'en_US'로 표기하기도 한다
    const v = list.find((x) => x.lang.replace('_', '-') === lang);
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
    // 앱을 벗어나면 안드로이드가 기기 음성을 끊는다. 오류가 아니므로 돌아왔을 때 그 문장부터 다시 읽는다.
    u.onerror = (e) => finish(rej, Object.assign(new Error('기기 음성으로 읽지 못했어요. 다시 눌러 주세요.'), { cut: /interrupted|canceled/.test(e.error) }));
    signal?.addEventListener('abort', stop);
    speechSynthesis.speak(u);
  });
}

// 끝까지 읽으면 resolve, signal로 멈추면 AbortError.
const untilVisible = (signal) => new Promise((res, rej) => {
  if (signal?.aborted) return rej(abortErr());
  if (document.visibilityState === 'visible') return res();
  const off = () => { document.removeEventListener('visibilitychange', see); signal?.removeEventListener('abort', stop); };
  const see = () => { if (document.visibilityState === 'visible') { off(); res(); } };
  const stop = () => { off(); rej(abortErr()); };
  document.addEventListener('visibilitychange', see);
  signal?.addEventListener('abort', stop);
});
async function deviceSpeak(text, opt) {
  for (let i = 0; ; i++) {
    await untilVisible(opt.signal);
    try { return await webSpeak(text, opt); } catch (e) {
      if (!e.cut || i >= 5) throw e;
      await wait(300, opt.signal);
    }
  }
}

export async function speak(text, { kind = 'script', rate = 1, signal } = {}) {
  let blob = null;
  try { blob = await fetchSpeech(text, kind); } catch { /* 아래에서 폴백 */ }
  if (signal?.aborted) throw abortErr();
  if (blob) {
    try {
      report('audio');
      return await playBlob(blob, { rate, signal });
    } catch (e) { if (e.name === 'AbortError') throw e; }
  }
  report('web', lastError);
  return deviceSpeak(plain(text), { rate: kind === 'word' ? rate * 0.85 : rate, lang: kind === 'ko' ? 'ko-KR' : 'en-US', signal });
}

// 선생님의 짧은 말은 바로 나와야 하므로 항상 앱에 든 음성을 쓴다. 없으면 조용히 넘어간다.
export async function say(text, { signal } = {}) {
  const b = await bundled(text, 'ko').catch(() => null);
  if (signal?.aborted) throw abortErr();
  if (b) await playBlob(b, { signal });
}

export const isAbort = (e) => e?.name === 'AbortError';
export const wait = (ms, signal) => new Promise((res, rej) => {
  if (signal?.aborted) return rej(abortErr());
  const stop = () => { clearTimeout(t); rej(abortErr()); };
  const t = setTimeout(() => { signal?.removeEventListener('abort', stop); res(); }, ms);
  signal?.addEventListener('abort', stop);
});
