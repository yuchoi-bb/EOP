import { PHRASES } from '../data/phrases';
import { plain } from './text';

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
