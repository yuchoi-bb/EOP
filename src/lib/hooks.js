import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isAbort } from './tts';

// active 동안 화면 꺼짐 방지. 다른 앱에 다녀오면 다시 잡는다.
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock = null;
    let off = false;
    const get = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try { lock = await navigator.wakeLock.request('screen'); if (off) lock.release(); } catch { /* 절전 모드 등 */ }
    };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { off = true; document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, [active]);
}

// 동시에 하나만 도는 재생/작업. run(fn)은 이전 작업을 멈추고 시작한다.
let current = null;
export function stopAll() { current?.abort(); current = null; }
export function useTask() {
  const own = useRef(null);
  const alive = useRef(true);
  const [busy, setBusy] = useState(null);
  const stop = useCallback(() => own.current?.abort(), []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; own.current?.abort(); }; }, []);
  const run = useCallback(async (fn, tag = true) => {
    current?.abort();
    const c = new AbortController();
    current = own.current = c;
    setBusy(tag);
    try { return await fn(c.signal); } catch (e) { if (!isAbort(e)) throw e; } finally {
      if (current === c) current = null;
      if (own.current === c && alive.current) { own.current = null; setBusy(null); }
    }
  }, []);
  return { run, stop, busy };
}

// 시각 기준 카운트다운(백그라운드에서도 정확)
export function useCountdown(seconds, onEnd) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);
  const end = useRef(0);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const l = (end.current - Date.now()) / 1000;
      if (l <= 0) { setLeft(0); setRunning(false); cb.current?.(); } else setLeft(l);
    }, 200);
    return () => clearInterval(t);
  }, [running]);
  return {
    left, running,
    start: (from = left) => { end.current = Date.now() + from * 1000; setLeft(from); setRunning(from > 0); },
    pause: () => setRunning(false),
    reset: (s) => { setRunning(false); setLeft(s); },
  };
}

const mq = typeof matchMedia !== 'undefined' ? matchMedia('(min-width: 768px)') : null;
export const useTablet = () => useSyncExternalStore((f) => { mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, () => mq.matches);

export function chime() {
  navigator.vibrate?.([120, 80, 120]);
  try {
    const c = new AudioContext();
    [660, 880].forEach((f, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.value = f; o.connect(g).connect(c.destination);
      const t = c.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.start(t); o.stop(t + 0.32);
    });
    setTimeout(() => c.close(), 900);
  } catch { /* 소리 없이 진행 */ }
}

// 녹음 중에는 탭 이동·모드 전환을 막기 위한 전역 표시
let recCount = 0;
export const recordingNow = () => recCount > 0;
export function useRecordingFlag(on) {
  useEffect(() => { if (!on) return; recCount++; return () => { recCount--; }; }, [on]);
}
