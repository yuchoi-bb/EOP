import { PHRASES } from '../data/phrases.js';
import { plain } from './text.js';

// 한 번에 입에 붙일 짧은 구절로 나눈다(보통 2~5단어). 쉼표 뒤와 전치사·접속사 앞에서 끊는다.
const HEAD = new Set('and but because so when if after before to for with in on at by from about than that who which while during inside even once since'.split(' '));
const GLUE = new Set("a an the my our your his her their its this that to of in on at for with from by and but i we you he she it they is are was were am be been have has had do does did can can't could will would don't very really so too not i'm it's that's let i've we're no".split(' '));
const w = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9'-]/g, '');
const made = new Map(PHRASES.map((p) => [p.join(' '), p]));
export function phrases(raw) {
  const hit = made.get(plain(raw).trim());
  if (hit) return hit;
  const words = plain(raw).split(/\s+/).filter(Boolean);
  const out = [];
  let from = 0;
  const N = 5;
  while (words.length - from > N) {
    let best = null;
    // 다음 구절이 두 단어보다 짧아지지 않게 하면서 가장 자연스러운 자리에서 끊는다
    for (let i = from + 2; i <= Math.min(from + N, words.length - 2); i++) {
      const prev = words[i - 1];
      let s = -Math.abs(i - from - 4) * 0.6;
      if (/[,.!?;:]$/.test(prev)) s += 5;
      else if (HEAD.has(w(words[i]))) s += 2.5;
      if (GLUE.has(w(prev)) && !/[,.!?;:]$/.test(prev)) s -= 4;
      if (!best || s > best.s) best = { i, s };
    }
    out.push(words.slice(from, best.i).join(' '));
    from = best.i;
  }
  out.push(words.slice(from).join(' '));
  return out;
}

// 구절마다 앞 구절에서 물고 들어올 단어 수. 쉼표 없이 이어지는 자리는 소리가 연결되므로(work out‿is)
// 앞의 한두 단어부터 이어 말한다. 쉼표로 쉬는 자리는 0.
export function leads(ph) {
  return ph.map((_, k) => {
    if (!k || /[,.!?;:]$/.test(ph[k - 1])) return 0;
    const p = ph[k - 1].split(' ');
const n = p.length > 1 && !GLUE.has(w(p.at(-2))) && !/[,.!?;:]$/.test(p.at(-2)) ? 2 : 1;
    return p.length - n < 2 ? p.length : n; // 한 단어만 남으면 앞 구절 전체를 물고 들어온다
  });
}

// 녹음을 자를 가장 잘게 나눈 조각. 앞 구절에서 물고 들어올 단어 앞에서도 자른다.
// at: 구절마다 {from: 물고 들어오는 단어부터, own: 구절 자체, to: 끝} 조각 번호
export function parts(ph) {
  const n = leads(ph);
  const out = [];
  const at = [];
  ph.forEach((p, k) => {
    const own = out.length;
    const next = n[k + 1] || 0;
    const ws = p.split(' ');
    if (next && ws.length > next) out.push(ws.slice(0, -next).join(' '), ws.slice(-next).join(' ')); else out.push(p);
    at.push({ from: n[k] ? own - 1 : own, own, to: out.length });
  });
  return { list: out, at };
}
