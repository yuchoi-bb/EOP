// 버스 모드(무음) 훈련의 순수 로직: 문장 짝짓기, 청크 나누기, 카드 만들기
import { layoutScript, plain, splitSentences } from './text';

export const BUS_KINDS = { shadow: '무음 쉐도잉', chunk: '문장 조립', flash: '플래시카드', match: '3초 매칭' };

// 영어와 한글 문장 수가 같은 문단은 문장끼리, 다르면 문단 전체 해석을 붙인다.
export function pairLines(script) {
  return layoutScript(script).flatMap((bk) => {
    const ko = splitSentences(bk.ko);
    const same = ko.length === bk.lines.length;
    return bk.lines.map((l, i) => ({ ...l, ko: same ? ko[i] : bk.ko, exact: same }));
  });
}

const CONJ = new Set('and or but so because when if after before while that which who even once'.split(' '));
const PREP = new Set('in on at for with from about to near during into by like'.split(' '));
const GLUE = new Set("a an the my our your his her their its is are was were am be i i'm it's we he she they it very really pretty so too of to in on at for with and but or as from about more no can can't".split(' '));
const SUBJ = new Set("i i'm we she he they it it's everyone my our the a".split(' '));
const TAIL = new Set('ago times time it there'.split(' ')); // 앞말과 붙여 두는 말
const bare = (w) => w.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9'-]/g, '');

// 문장을 4~5개 의미 덩어리로. 쉼표·접속사·전치사 앞에서 끊고, 관사·주어 뒤에서는 끊지 않는다.
export function chunkSentence(text) {
  const w = plain(text).trim().split(/\s+/);
  if (w.length < 6) return null;
  const k = w.length >= 10 ? 5 : 4;
  const avg = w.length / k;
  const gain = (i) => { // i번째 단어 앞에서 끊을 때의 점수
    const prev = w[i - 1];
    const next = bare(w[i]);
    if (/[,.!?;:]$/.test(prev)) return 6;
    let s = CONJ.has(next) ? 4 : PREP.has(next) ? 3 : next === 'to' ? 2.5 : SUBJ.has(next) ? 1.5 : -1.5;
    if (TAIL.has(next) && s < 4) s -= 4;
    if (GLUE.has(bare(prev))) s -= 6;
    return s;
  };
  const cost = (b, e) => -0.6 * (e - b - avg) ** 2 - (e - b === 1 && !/[,.!?]$/.test(w[b]) ? 3 : 0);
  const n = w.length;
  const best = Array.from({ length: k + 1 }, () => Array(n + 1).fill(-Infinity));
  const from = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0));
  best[0][0] = 0;
  for (let c = 1; c <= k; c++) for (let e = c; e <= n; e++) for (let b = c - 1; b < e; b++) {
    const v = best[c - 1][b] + cost(b, e) + (b ? gain(b) : 0);
    if (v > best[c][e]) { best[c][e] = v; from[c][e] = b; }
  }
  const out = [];
  for (let c = k, e = n; c > 0; c--) { const b = from[c][e]; out.unshift(w.slice(b, e).join(' ')); e = b; }
  return out;
}

export function shuffle(a, rnd = Math.random) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
// 원래 순서와 다르게 섞는다
export function scramble(chunks) {
  const idx = chunks.map((_, i) => i);
  let s = shuffle(idx);
  if (s.every((x, i) => x === i)) s = [...idx.slice(1), 0];
  return s.map((i) => ({ i, text: chunks[i] }));
}

// kind: 'ko'(한글 문장) | 'kw'(4칸 키워드)
export function makeCards(script, kind) {
  if (kind === 'kw') {
    return script.keywords.map((k, i) => ({ id: `${script.id}:kw:${i}`, scriptId: script.id, no: script.no, front: k, back: plain(script.sentences[i]?.en) })).filter((c) => c.front && c.back);
  }
  const out = [];
  const lines = pairLines(script);
  const blocks = new Set();
  for (const l of lines) {
    if (!l.exact) {
      if (blocks.has(l.b) || !l.ko) continue;
      blocks.add(l.b);
      out.push({ id: `${script.id}:kb:${l.b}`, scriptId: script.id, no: script.no, front: l.ko, back: plain(script.sentences[l.b].en) });
    } else if (l.words.length >= 5) out.push({ id: `${script.id}:ko:${l.line}`, scriptId: script.id, no: script.no, front: l.ko, back: l.text });
  }
  return out;
}
export const allCards = (scripts) => scripts.flatMap((s) => [...makeCards(s, 'ko'), ...makeCards(s, 'kw')]);
