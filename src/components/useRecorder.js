import { useCallback, useEffect, useRef, useState } from 'react';
import { startRecording } from '../lib/recorder';
import { stopAll, useRecordingFlag } from '../lib/hooks';

// 제한 시간이 되면 스스로 멈추고 onDone({blob, seconds, silent})을 부른다.
export function useRecorder({ limit = 60, onDone }) {
  const [state, setState] = useState('idle'); // idle | opening | recording
  const [left, setLeft] = useState(limit);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState('');
  const rec = useRef(null);
  const alive = useRef(true);
  const cb = useRef(onDone);
  cb.current = onDone;

  const stop = useCallback(async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    clearInterval(r.timer);
    const out = await r.stop();
    if (!alive.current || !out) return;
    setState('idle'); setLevel(0);
    if (!out.blob.size) { setError('녹음이 비어 있어요. 다시 시도하세요.'); return; }
    cb.current?.({ blob: out.blob, seconds: Math.min(limit, out.seconds), silent: out.peak < 0.02 });
  }, [limit]);

  // 지금 녹음을 버리고 처음으로 되돌린다
  const cancel = useCallback(() => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    clearInterval(r.timer);
    r.cancel();
    setState('idle'); setLevel(0); setLeft(limit);
  }, [limit]);

  const start = useCallback(async () => {
    if (rec.current || state !== 'idle') return;
    stopAll();
    setError(''); setState('opening'); setLeft(limit);
    try {
      const r = await startRecording({ onInterrupted: stop });
      if (!alive.current) { r.cancel(); return; }
      const end = Date.now() + limit * 1000;
      rec.current = r;
      setState('recording');
      r.timer = setInterval(() => {
        const l = (end - Date.now()) / 1000;
        setLeft(Math.max(0, l)); setLevel(r.level());
        if (l <= 0) stop();
      }, 100);
    } catch (e) { if (alive.current) { setState('idle'); setError(e.message); } }
  }, [limit, state, stop]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; if (rec.current) { clearInterval(rec.current.timer); rec.current.cancel(); rec.current = null; } };
  }, []);
  useRecordingFlag(state !== 'idle');
  return { state, left, level, error, start, stop, cancel, recording: state === 'recording' };
}
