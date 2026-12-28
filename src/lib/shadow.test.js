import { expect, it } from 'vitest';
import { SEED_SCRIPTS } from '../data/seed';
import { allLines } from './text';
import { sayTime, shadowTime } from './shadow';

it('고른 비율만큼 말할 시간이 늘어난다', () => {
  expect(sayTime(5, 20) / sayTime(5)).toBeCloseTo(1.2);
  expect(sayTime(20, 100)).toBeCloseTo(44.8); // 긴 문장도 자르지 않는다
});
it('스크립트마다 필요한 시간이 다르고, 진행할수록 줄어든다', () => {
  const t = SEED_SCRIPTS.map((s) => shadowTime(allLines(s), { more: 20 }));
  expect(new Set(t).size).toBeGreaterThan(4);
  for (const x of t) { expect(x).toBeGreaterThan(240); expect(x).toBeLessThan(1200); }
  const l = allLines(SEED_SCRIPTS[0]);
  expect(shadowTime(l, { from: 5 })).toBeLessThan(shadowTime(l));
  expect(shadowTime(l, { from: l.length })).toBe(0);
});
