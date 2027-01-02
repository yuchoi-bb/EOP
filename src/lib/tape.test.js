import { expect, it } from 'vitest';
import { SEED_SCRIPTS } from '../data/seed';
import cuts from '../data/cuts.json';
import { PHRASES } from '../data/phrases';
import { hint, tapeSteps } from './tape';
import { leads, parts, phrases } from './phrases';
import { allLines, plain } from './text';
import { clean, voiceId } from './voiceId';

const lines = SEED_SCRIPTS.flatMap(allLines);
it('구절을 이으면 원래 문장이고, 길지 않다', () => {
  for (const l of lines) { const p = phrases(l.raw); expect(p.join(' ')).toBe(plain(l.raw).trim()); for (const x of p) expect(x.split(' ').length).toBeLessThanOrEqual(9); }
  const own = 'My daughter and I went to the big market near the station because we wanted some fresh fruit.';
  expect(phrases(own).join(' ')).toBe(own);
  const t = new Set(lines.map((l) => plain(l.raw).trim()));
  for (const p of PHRASES) expect(t.has(p.join(' '))).toBe(true);
});
it('기본 문장은 두 목소리 모두 자를 위치가 있다', () => {
  for (const l of lines) for (const k of ['script', 'script-m']) { const n = parts(phrases(l.raw)).list.length; const c = cuts[voiceId(k, clean(plain(l.raw)))]; if (n > 1) { expect(c?.length, l.raw).toBe(n - 1); c.forEach((x, i) => expect(x).toBeGreaterThan(c[i - 1] || 0)); } }
});
it('구절 → 이어 붙이기 → 문장 → 첫 글자 → 안 보고 → 앞 문장부터', () => {
  const s = tapeSteps(SEED_SCRIPTS[0], 5);
  const n = allLines(SEED_SCRIPTS[0]).findIndex((l) => l.raw.startsWith('Every'));
  expect(s.filter((x) => x.i === n).map((x) => x.kind)).toEqual(expect.arrayContaining(['한 구절', '이어 붙이기', '한 문장', '첫 글자만 보고', '안 보고 먼저 말하기', '앞 문장부터 이어서']));
  expect(s[0]).toMatchObject({ i: 0, kind: '한 문장', reps: 5 });
  expect(hint('I can’t go.')).toBe('I c···· g·.');
});
it('쉼표 없이 이어지는 구절은 앞 단어를 물고 시작한다', () => {
  const ph = ['Well, my favorite place to work out', 'is the big gym at my company.'];
  expect(leads(ph)).toEqual([0, 2]);
  const { list, at } = parts(ph);
  expect(list.slice(at[1].from, at[1].to).join(' ')).toBe('work out is the big gym at my company.');
  expect(list.slice(at[1].own, at[1].to).join(' ')).toBe(ph[1]);
  expect(leads(['You know,', 'my bike is black'])).toEqual([0, 0]);
  for (const l of lines) { const p = phrases(l.raw); const r = parts(p); expect(r.list.join(' ')).toBe(p.join(' ')); p.forEach((x, k) => expect(r.list.slice(r.at[k].own, r.at[k].to).join(' ')).toBe(x)); }
});
