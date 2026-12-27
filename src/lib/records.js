// 학습 기록 쓰기 모음. 횟수는 inc()로 더해 여러 기기가 동시에 써도 사라지지 않는다.
import { getData, inc, put } from './store';
import { idb } from './idb';
import { dayKey } from './dates';

export function touchDay(patch = {}) {
  put('attendance', dayKey(), { day: dayKey(), ...patch });
}
const todayDoc = () => getData().attendance[dayKey()] || {};

// read: 스크립트를 보고 읽은 녹음. 연습과 출석에는 넣고 블라인드 횟수에는 넣지 않는다.
export function addPractice(scriptId, { stage, n = 1, read } = {}) {
  put('progress', scriptId, { count: inc(n), lastAt: dayKey(), ...(stage === 4 && !read && { blindCount: inc(1) }) });
  // 버스에서 무음 훈련을 한 날은 녹음 한 번으로 출석이 완성된다
  const complete = stage === 4 && todayDoc().bus;
  touchDay({ types: { [scriptId]: true }, ...(stage === 4 && { blind: true }), ...(complete && { done: true }) });
}
// 무음 훈련 한 세트 완료. 소리 내어 말한 횟수(count)와 섞지 않고 silent로 따로 센다.
export function completeBus(kind, { scriptId, ok, n, miss = [] } = {}) {
  if (scriptId) put('progress', scriptId, { silent: inc(1), lastAt: dayKey() });
  const done = todayDoc().blind;
  touchDay({ bus: { [kind]: inc(1) }, ...(done && { done: true }) });
  if (n) put('meta', 'bus', { [kind]: { ok: inc(ok), n: inc(n), ...(miss.length && { miss: Object.fromEntries([...new Set(miss)].map((id) => [id, inc(miss.filter((x) => x === id).length)])) }) } });
}
export const markCard = (id, hard) => put('meta', 'flash', { hard: { [id]: hard } });

export function completeDay(kind) {
  touchDay({ done: true, ...(kind === 'mock' ? { mock: true } : { routine: true }) });
}
export function saveEvaluation(scriptId, ev, extra = {}) {
  const ts = Date.now();
  const p = getData().progress[scriptId] || {};
  put('evaluations', `${ts}-${scriptId}`, {
    ts, day: dayKey(), scriptId, ...extra,
    estimated_level: ev.estimated_level, overall_score: ev.overall_score, pronunciation_score: ev.pronunciation_score,
    fluency_score: ev.fluency_score, completeness_score: ev.completeness_score, weak: ev.weak, comment: ev.comment,
  });
  put('progress', scriptId, {
    lastScore: ev.overall_score,
    bestScore: Math.max(p.bestScore ?? 0, ev.overall_score),
    bestPron: Math.max(p.bestPron ?? 0, ev.pronunciation_score),
  });
  for (const w of ev.weak) put('weakWords', w, { word: w, count: inc(1), lastAt: dayKey(), scriptId, mastered: false });
}

// ── Before & After 녹음(이 기기 전용) ──
export async function keepFirst(scriptId, blob) {
  if (await idb.get('rec', `${scriptId}:first`)) return false;
  await idb.set('rec', `${scriptId}:first`, { blob, day: dayKey(), score: null, ts: Date.now() });
  return true;
}
export async function keepBest(scriptId, blob, score, isFirstBlob) {
  const first = await idb.get('rec', `${scriptId}:first`);
  if (first && first.score == null && isFirstBlob) await idb.set('rec', `${scriptId}:first`, { ...first, score });
  const best = await idb.get('rec', `${scriptId}:best`);
  if (!best || score > best.score) await idb.set('rec', `${scriptId}:best`, { blob, day: dayKey(), score, ts: Date.now() });
}
