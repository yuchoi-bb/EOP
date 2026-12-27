import { useEffect, useRef, useState } from 'react';
import { useTask } from '../lib/hooks';
import { COACH } from '../data/coachLines';
import { openEars } from '../lib/listener';
import { allLines } from '../lib/text';
import { pauseAudio, prefetch, resumeAudio, say, speak, warm } from '../lib/tts';
import { quiet, useLockScreen } from './useLockScreen';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function usePlayer(script) {
  const task = useTask();
  const [active, setActive] = useState(-1);
  const [phase, setPhase] = useState(null); // {say, heard, coach, rep, reps, rate}
  const [mic, setMic] = useState(''); // 마이크를 못 쓰는 이유
  const ears = useRef(null);
  const lines = allLines(script);
  // 앱을 벗어나거나 화면을 꺼도 이어서 재생하고, 잠금 화면에서 멈췄다 이을 수 있다.
  const held = useRef(false);
  const mark = (h) => { held.current = h; if (navigator.mediaSession) navigator.mediaSession.playbackState = h ? 'paused' : 'playing'; };
  const hold = useLockScreen({ busy: !!task.busy, title: script && `유형 ${script.no}. ${script.title}`, on: { play: () => { if (!held.current) return; mark(false); hold(); resumeAudio(); }, pause: () => { if (!task.busy) return; mark(true); hold.pause(); pauseAudio(); } } });
  const { stop } = task;
  // 잠금 화면에서 멈춘 채 앱으로 돌아오면 화면의 버튼도 '멈춤'으로 맞춘다.
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && held.current) { held.current = false; stop(); } };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [stop]);
  const wrap = (fn, tag) => task.run(async (signal) => {
    held.current = false;
    hold();
    if (tag !== 'line') warm(lines.map((l) => [l.raw, 'script']));
    try { return (await fn(signal)) !== false; } finally { if (signal.aborted === false) setActive(-1); setPhase(null); }
  }, tag);
  return {
    active, phase, lines, busy: task.busy,
    stop: () => { task.stop(); setPhase(null); },
    clear: () => setActive(-1),
    line: (l, { rate, repeat = 1 }) => wrap(async (signal) => {
      setActive(l.line);
      for (let r = 0; r < repeat; r++) { await speak(l.raw, { rate, signal }); if (r < repeat - 1) await quiet(0.5, signal); }
    }, 'line'),
    all: ({ rate = 1, repeat = 1, gap = 250, onRound } = {}) => wrap(async (signal) => {
      for (let r = 0; r < repeat; r++) {
        for (let i = 0; i < lines.length; i++) {
          setActive(lines[i].line);
          if (lines[i + 1]) prefetch(lines[i + 1].raw);
          await speak(lines[i].raw, { rate, signal });
          await quiet(gap / 1000, signal);
        }
        onRound?.(r + 1);
      }
    }, 'all'),
    // 문장마다 읽어 주고, 학습자가 말을 마칠 때까지 들은 뒤 이어 간다. 0.8x로 한 번, 1.0x로 나머지.
    shadow: ({ from = 0, reps = 3, onLine } = {}) => wrap(async (signal) => {
      warm(Object.values(COACH).flat().map((t) => [t, 'ko']));
      const e = await openEars();
      ears.current = e;
      const coach = async (kind) => {
        const text = pick(COACH[kind]);
        setPhase((p) => ({ ...p, say: false, coach: text }));
        await say(text, { signal });
        await quiet(0.25, signal);
      };
      try {
        if (signal.aborted) throw new DOMException('중단됨', 'AbortError');
        setMic(e.error);
        setPhase({ say: false, rep: 1, reps, rate: 0.8 });
        await coach('start');
        for (let i = from; i < lines.length; i++) {
          setActive(lines[i].line);
          onLine?.(i);
          if (lines[i + 1]) prefetch(lines[i + 1].raw);
          let asked = false;
          for (let r = 1; r <= reps; r++) {
            const rate = r === 1 ? 0.8 : 1;
            let expected = 0;
            const read = async () => {
              setPhase({ say: false, rep: r, reps, rate });
              const t = Date.now();
              await speak(lines[i].raw, { rate, signal });
              expected = Date.now() - t;
            };
            await read();
            for (let idle = 0; ;) {
              const say1 = { say: true, rep: r, reps, rate };
              setPhase(say1);
              const got = await e.listen({ expected, startWithin: idle ? 12000 : 7000, signal, onHeard: (heard) => setPhase({ ...say1, heard }) });
              if (got === 'hidden') await quiet(Math.min(20, (expected * 1.6) / 1000 + 2), signal); // 화면을 끄면 마이크를 못 쓰므로 넉넉히 쉰다
              if (got === 'short' && !asked) { asked = true; await coach('short'); continue; }
              if (got !== 'none') break;
              idle += 1;
              if (idle === 1) await coach('wait');
              else if (idle === 2) { await coach('replay'); await read(); } else { await coach('rest'); return false; }
            }
            if (r === 1 && reps > 1) await coach('faster');
            else if (r < reps) await coach('again');
          }
          await coach(i < lines.length - 1 ? 'next' : 'done');
        }
        return true;
      } finally { e.close(); ears.current = null; }
    }, 'shadow'),
    mic,
    level: () => ears.current?.level() ?? 0,
    skip: () => ears.current?.skip(),
  };
}
