// 앱 데이터 저장소. 화면은 항상 useData()로 읽고 put/remove로만 쓴다.
// - 로컬 모드: 메모리 + IndexedDB
// - 클라우드 모드: Firestore 실시간 구독(오프라인 캐시 포함). 쓰기는 즉시 로컬에 반영된다.
import { useSyncExternalStore } from 'react';
import { idb } from './idb';
import { SEED_SCRIPTS } from '../data/seed';
import { dayKey } from './dates';

export const COLS = ['meta', 'scripts', 'progress', 'attendance', 'evaluations', 'weakWords'];
export const DEFAULTS = {
  examDate: '2027-02-15',
  textModel: 'gemini-3.8-flash',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  docId: '1AzbaclKoGop9Piobsv7fPCdycARxeGqpBH2xwWR_QSE',
  gender: 'f', // 앱에 넣어 둔 음성: 'f' 여자, 'm' 남자
  sayMore: 20, // 쉐도잉에서 따라 말할 시간을 더 주는 비율(%)
  scriptVoice: 'Puck',
  evaVoice: 'Kore',
};

export const inc = (n = 1) => ({ __inc: n });
const isInc = (v) => v && typeof v === 'object' && '__inc' in v;
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

export function mergeDoc(base, patch) {
  const out = { ...(base || {}) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (isInc(v)) out[k] = (Number(out[k]) || 0) + v.__inc;
    else if (isObj(v)) out[k] = mergeDoc(isObj(out[k]) ? out[k] : {}, v);
    else out[k] = v;
  }
  return out;
}

export const emptyData = () => Object.fromEntries(COLS.map((c) => [c, {}]));
export function seedData() {
  const d = emptyData();
  for (const s of SEED_SCRIPTS) d.scripts[s.id] = structuredClone(s);
  d.meta.info = { seeded: true, startedAt: dayKey() };
  return d;
}

let state = { ready: false, mode: 'local', user: null, data: emptyData(), localPending: false, error: '' };
let cloud = null; // {write, remove, ...} firebase.js가 넣어 준다
const subs = new Set();
export const getState = () => state;
export const getData = () => state.data;
export function setState(patch) {
  state = { ...state, ...patch };
  subs.forEach((f) => f());
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, getState);
export const useData = () => useStore().data;
export const settingsOf = (data) => ({ ...DEFAULTS, ...(data.meta.settings || {}) });
export const useSettings = () => settingsOf(useData());

// ── 로컬 저장 ──────────────────────────────
let saveChain = Promise.resolve();
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('opic-local') : null;
function saveLocal() {
  const snap = state.data;
  saveChain = saveChain
    .then(() => idb.set('kv', 'data', snap))
    .then(() => bc?.postMessage('changed'))
    .catch((e) => setState({ error: `기기 저장 실패: ${e?.message || e}` }));
  return saveChain;
}
bc?.addEventListener('message', async () => {
  if (state.mode === 'local' && state.ready) {
    const d = await idb.get('kv', 'data');
    if (d && state.mode === 'local') setState({ data: { ...emptyData(), ...d } });
  }
});

export async function readLocal() {
  const d = await idb.get('kv', 'data').catch(() => null);
  return d ? { ...emptyData(), ...d } : null;
}
export async function startLocal() {
  cloud = null;
  const d = (await readLocal()) || seedData();
  setState({ mode: 'local', user: null, data: d, ready: true, localPending: false });
  saveLocal();
}
export const clearLocalRecords = () => idb.del('kv', 'data');
export function attachCloud(adapter) { cloud = adapter; }

// ── 쓰기 ──────────────────────────────
export function put(col, id, patch, { replace = false } = {}) {
  if (state.mode === 'cloud') { cloud?.write(col, id, patch, replace); return; }
  const prev = replace ? {} : state.data[col][id];
  setState({ data: { ...state.data, [col]: { ...state.data[col], [id]: mergeDoc(prev, patch) } } });
  saveLocal();
}
export function remove(col, id) {
  if (state.mode === 'cloud') { cloud?.remove(col, id); return; }
  const next = { ...state.data[col] };
  delete next[id];
  setState({ data: { ...state.data, [col]: next } });
  saveLocal();
}

// ── 백업 / 복원 ──────────────────────────────
export function exportBackup() {
  return { app: 'opic-im3-coach', version: 1, exportedAt: new Date().toISOString(), data: state.data };
}
export function validateBackup(json) {
  if (json?.app !== 'opic-im3-coach' || !isObj(json.data)) throw new Error('이 앱의 백업 파일이 아니에요.');
  const data = emptyData();
  for (const c of COLS) {
    for (const [id, doc] of Object.entries(json.data[c] || {})) {
      if (!isObj(doc) || !id || id.includes('/')) throw new Error(`백업 파일의 ${c} 항목이 손상됐어요.`);
      data[c][id] = doc;
    }
  }
  if (!Object.keys(data.scripts).length) throw new Error('백업 파일에 스크립트가 없어요.');
  for (const s of Object.values(data.scripts)) {
    if (!s.id || !['sentences', 'keywords', 'questions'].every((k) => Array.isArray(s[k]))) throw new Error('백업 파일의 스크립트 형식이 맞지 않아요.');
  }
  data.meta.info = { startedAt: dayKey(), ...(data.meta.info || {}), seeded: true };
  return data;
}
export async function restoreBackup(data) {
  if (state.mode === 'cloud') return cloud.replaceAll(data);
  setState({ data });
  return saveLocal();
}

// 로컬 기록을 클라우드에 더하기 위한 쓰기 목록. 횟수는 더하고, 최고 점수는 큰 값을 남긴다.
export function mergeOps(local, remote) {
  const ops = [];
  for (const [id, p] of Object.entries(local.progress)) {
    const r = remote.progress[id] || {};
    const patch = { count: inc(p.count || 0), blindCount: inc(p.blindCount || 0), silent: inc(p.silent || 0) };
    for (const k of ['bestScore', 'bestPron']) if (p[k] != null) patch[k] = Math.max(p[k], r[k] ?? 0);
    if (p.lastAt && p.lastAt > (r.lastAt || '')) { patch.lastAt = p.lastAt; if (p.lastScore != null) patch.lastScore = p.lastScore; }
    ops.push(['progress', id, patch]);
  }
  for (const [id, a] of Object.entries(local.attendance)) {
    ops.push(['attendance', id, a.bus ? { ...a, bus: Object.fromEntries(Object.entries(a.bus).map(([k, n]) => [k, inc(n)])) } : a]);
  }
  for (const [id, e] of Object.entries(local.evaluations)) ops.push(['evaluations', id, e]);
  for (const [id, w] of Object.entries(local.weakWords)) ops.push(['weakWords', id, { ...w, count: inc(w.count || 0), drills: inc(w.drills || 0) }]);
  if (local.meta.flash) ops.push(['meta', 'flash', local.meta.flash]);
  if (local.meta.memo) ops.push(['meta', 'memo', local.meta.memo]);
  const ls = local.meta.info?.startedAt;
  if (ls && ls < (remote.meta.info?.startedAt || '9')) ops.push(['meta', 'info', { startedAt: ls }]);
  return ops;
}
export const hasRecords = (d) => !!d && ['progress', 'attendance', 'evaluations', 'weakWords'].some((c) => Object.keys(d[c]).length);
