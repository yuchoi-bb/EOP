import { useState } from 'react';
import { useTask } from '../lib/hooks';
import { allLines } from '../lib/text';
import { prefetch, speak, wait } from '../lib/tts';

export function usePlayer(script) {
  const task = useTask();
  const [active, setActive] = useState(-1);
  const [phase, setPhase] = useState(null); // {say:bool, rep, reps}
  const lines = allLines(script);
  const wrap = (fn, tag) => task.run(async (signal) => {
    try { await fn(signal); return true; } finally { if (signal.aborted === false) setActive(-1); setPhase(null); }
  }, tag);
  return {
    active, phase, lines, busy: task.busy,
    stop: () => { task.stop(); setPhase(null); },
    clear: () => setActive(-1),
    line: (l, { rate, repeat = 1 }) => wrap(async (signal) => {
      setActive(l.line);
      for (let r = 0; r < repeat; r++) { await speak(l.raw, { rate, signal }); if (r < repeat - 1) await wait(500, signal); }
    }, 'line'),
    all: ({ rate = 1, repeat = 1, gap = 250, onRound } = {}) => wrap(async (signal) => {
      for (let r = 0; r < repeat; r++) {
        for (let i = 0; i < lines.length; i++) {
          setActive(lines[i].line);
          if (lines[i + 1]) prefetch(lines[i + 1].raw);
          await speak(lines[i].raw, { rate, signal });
          await wait(gap, signal);
        }
        onRound?.(r + 1);
      }
    }, 'all'),
    // 문장마다 듣고 → 따라 말할 시간을 준다. 0.8x로 한 번, 1.0x로 나머지.
    shadow: ({ from = 0, reps = 3, onLine } = {}) => wrap(async (signal) => {
      for (let i = from; i < lines.length; i++) {
        setActive(lines[i].line);
        onLine?.(i);
        if (lines[i + 1]) prefetch(lines[i + 1].raw);
        for (let r = 1; r <= reps; r++) {
          const rate = r === 1 ? 0.8 : 1;
          setPhase({ say: false, rep: r, reps, rate });
          const t = Date.now();
          await speak(lines[i].raw, { rate, signal });
          setPhase({ say: true, rep: r, reps, rate });
          await wait(Math.min(12000, Math.max(1500, (Date.now() - t) * 1.1 + 400)), signal);
        }
      }
    }, 'shadow'),
  };
}
