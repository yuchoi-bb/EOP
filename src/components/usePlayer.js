import { useEffect, useRef, useState } from 'react';
import { useTask } from '../lib/hooks';
import { allLines } from '../lib/text';
import { estimate, RATES, REPS, sayTime } from '../lib/shadow';
import { getData, settingsOf } from '../lib/store';
import { pauseAudio, prefetch, resumeAudio, speak, warm } from '../lib/tts';
import { quiet, useLockScreen } from './useLockScreen';

export function usePlayer(script) {
  const task = useTask();
  const [active, setActive] = useState(-1);
  const [phase, setPhase] = useState(null); // {say:bool, rep, reps}
  const lines = allLines(script);
  // 앱을 벗어나거나 화면을 꺼도 이어서 재생하고, 잠금 화면에서 멈췄다 이을 수 있다.
  const held = useRef(false);
  const mine = useRef(null); // 가장 최근 재생. 바로 이어 새로 시작하면 이전 재생이 화면 상태를 지우지 않게 한다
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
    mine.current = signal;
    hold();
    if (tag !== 'line') warm(lines.map((l) => [l.raw, 'script']));
    try { await fn(signal); return true; } finally { if (signal.aborted === false) setActive(-1); if (mine.current === signal) setPhase(null); }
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
    // 문장마다 듣고 → 따라 말할 시간을 준다. 0.8x로 한 번, 1.0x로 나머지. onPace: 어림한 읽기 시간 대비 실제 비율
    shadow: ({ from = 0, reps = REPS, onLine, onPace } = {}) => wrap(async (signal) => {
      for (let i = from; i < lines.length; i++) {
        setActive(lines[i].line);
        onLine?.(i);
        if (lines[i + 1]) prefetch(lines[i + 1].raw);
        for (let r = 1; r <= reps; r++) {
          const rate = RATES[r - 1];
          setPhase({ say: false, rep: r, reps, rate });
          const t = Date.now();
          await speak(lines[i].raw, { rate, signal });
          const heard = (Date.now() - t) / 1000;
          onPace?.(heard / estimate(lines[i].raw, rate));
          const sec = sayTime(heard, settingsOf(getData()).sayMore);
          setPhase({ say: true, rep: r, reps, rate, sec });
          await quiet(sec, signal);
        }
      }
    }, 'shadow'),
  };
}
