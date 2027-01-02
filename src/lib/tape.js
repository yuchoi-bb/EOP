// 되감기 암기: 카세트를 되감듯 짧은 구절을 돌리고, 앞에서부터 이어 붙여 한 문장을 입에 붙인다.
import cuts from '../data/cuts.json';
import { pcmToWav } from './audio';
import { leads, parts, phrases } from './phrases';
import { appVoice, playBlob, speak } from './tts';
import { allLines, plain } from './text';
import { voiceId } from './voiceId';

export const memoKey = (raw) => voiceId('memo', plain(raw).trim());

// 한 문장을 외우는 순서. from~to: 구절 번호, lead: 연음을 살리려고 앞 구절에서 물고 들어오는 단어 수, show: full(다 보임) | hint(첫 글자만) | none(안 보임), recall: 먼저 말하고 나서 확인
export function tapeSteps(script, reps = 5) {
  const all = allLines(script);
  const out = [];
  all.forEach((l, i) => {
    const ph = phrases(l.raw);
    const last = ph.length - 1;
    const n = leads(ph);
    const add = (o) => out.push({ i, ph, from: 0, to: last, reps, show: 'full', ...o });
    for (let k = 0; k <= last; k++) {
      if (last) add({ kind: n[k] ? '이어서 한 구절' : '한 구절', from: k, to: k, lead: n[k] });
      if (k > 0 && k < last) add({ kind: '이어 붙이기', to: k, reps: Math.max(2, reps - 2) });
    }
    add({ kind: '한 문장' });
    add({ kind: '첫 글자만 보고', show: 'hint', reps: Math.max(2, reps - 2) });
    add({ kind: '안 보고 먼저 말하기', show: 'none', recall: true, reps: 2 });
    // 같은 문단에서 앞서 외운 문장부터 이어 말한다
    const first = all.findIndex((x) => x.b === l.b);
    if (i > first) for (let j = first; j <= i; j++) out.push({ i, at: j, ph: phrases(all[j].raw), from: 0, to: phrases(all[j].raw).length - 1, reps: 1, show: 'hint', recall: true, kind: '앞 문장부터 이어서', chain: j - first + 1, of: i - first + 1 });
  });
  return out;
}

export const hint = (text) => text.replace(/[A-Za-z][A-Za-z’'-]*/g, (w) => w[0] + '·'.repeat(Math.min(6, w.length - 1)));

// 녹음에서 from~to 구절만 잘라 낸다. 원래 억양과 리듬이 그대로 남는다.
const pieces = new Map();
async function piece(raw, ph, from, to, lead) {
  const { list, at: idx } = parts(ph);
  const v = await appVoice(raw);
  const cut = v && cuts[v.id];
  if (!v || (list.length > 1 && cut?.length !== list.length - 1)) return null;
  const key = `${v.id}:${from}-${to}:${lead}`;
  if (pieces.has(key)) return pieces.get(key);
  const ctx = new OfflineAudioContext(1, 1, 24000);
  const a = (await ctx.decodeAudioData(await v.blob.arrayBuffer())).getChannelData(0);
  const at = [0, ...(cut || []), a.length / 24000].map((t) => Math.round(t * 24000));
  const f = a.subarray(at[lead ? idx[from].from : idx[from].own], at[idx[to].to]);
  const pcm = new Int16Array(f.length);
  // 자른 자리에서 '툭' 소리나 앞 단어의 끝소리가 나지 않게, 이어지던 소리는 더 천천히 올린다
  const up = lead ? 720 : 120;
  const down = 240;
  for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-1, Math.min(1, f[i] * Math.min(1, i / up, (f.length - 1 - i) / down))) * 32767;
  const out = { blob: pcmToWav(new Uint8Array(pcm.buffer), 24000), sec: f.length / 24000 };
  pieces.set(key, out);
  return out;
}
const leadWords = (ph, k, n) => (n ? ph[k - 1].split(' ').slice(-n) : []);
// 구절을 읽고 걸린 시간(초)을 돌려준다. 녹음이 없는 문장은 구절만 따로 읽는다.
export async function playPhrase(raw, ph, from, to, { rate, signal, lead = 0 }) {
  const p = await piece(raw, ph, from, to, lead).catch(() => null);
  if (signal.aborted) throw new DOMException('중단됨', 'AbortError');
  if (p) { await playBlob(p.blob, { rate, signal }); return p.sec / rate; }
  const t = Date.now();
  await speak([...leadWords(ph, from, lead), ...ph.slice(from, to + 1)].join(' '), { rate, signal });
  return (Date.now() - t) / 1000;
}
export const roughSec = (ph, from, to, rate) => (ph.slice(from, to + 1).join(' ').length / 16 + 0.2) / rate;
