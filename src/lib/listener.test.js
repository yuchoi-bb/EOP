import { expect, it } from 'vitest';
import { TurnDetector } from './listener';

// [[초, 크기], ...] → 결과와 끝난 시각(초)
function run(parts, opt) {
  const d = new TurnDetector({ expected: 3000, ...opt });
  let t = 0;
  for (const [sec, v] of parts) for (let i = 0; i < sec * 20; i++) { t += 50; const r = d.feed(v * (0.85 + 0.3 * ((i * 7) % 10) / 10), t); if (r) return [r, t / 1000]; }
  return [null, t / 1000];
}
const Q = 0.001; const V = 0.05;
it('끝까지 말하면 1.2초 뒤 넘어간다', () => { const [r, t] = run([[2, Q], [3.5, V], [5, Q]]); expect(r).toBe('done'); expect(t).toBeGreaterThan(6.6); expect(t).toBeLessThan(7); });
it('느리게 말해도 끊지 않는다', () => expect(run([[1, Q], [12, V]])[0]).toBe(null));
it('중간에 2초 멈춰도 기다린다', () => { const [r, t] = run([[1, Q], [1.2, V], [2, Q], [2, V], [5, Q]]); expect(r).toBe('done'); expect(t).toBeGreaterThan(7.2); });
it('앞부분만 말하면 short', () => expect(run([[1, Q], [0.8, V], [5, Q]])[0]).toBe('short'));
it('기침은 무시하고 계속 기다린다', () => expect(run([[1, Q], [0.2, V], [3, Q], [3, V], [3, Q]])).toEqual(['done', expect.closeTo(8.4, 0)]));
it('말을 안 하면 none', () => expect(run([[9, Q]])[0]).toBe('none'));
it('시끄러운 곳에서도 말의 끝을 안다', () => expect(run([[2, 0.01], [3, 0.08], [4, 0.01]], { floor: 0.009 })[0]).toBe('done'));
it('작은 목소리도 듣는다', () => expect(run([[1, 0.0008], [3, 0.012], [3, 0.0008]])[0]).toBe('done'));
