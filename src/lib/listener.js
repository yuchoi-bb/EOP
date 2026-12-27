// 학습자가 말을 마칠 때까지 듣는다. 소리는 크기만 재고 저장하거나 보내지 않는다.
import { micError } from './recorder';

// 소리 크기(rms)를 시간 순으로 받아 말의 시작과 끝을 판단한다. expected: 원어민이 그 문장을 읽은 시간(ms)
export class TurnDetector {
  constructor({ expected, floor = 0.002, startWithin = 7000 }) {
    Object.assign(this, { expected, floor, startWithin, t0: null, streak: 0, began: null, last: null, heard: false });
  }

  feed(rms, t) {
    this.t0 ??= t;
    // 주변 소음 기준: 조용해지면 빨리, 시끄러워지면 천천히 따라간다
    this.floor = Math.max(0.0005, rms < this.floor ? this.floor * 0.7 + rms * 0.3 : this.floor * 1.004);
    const on = rms > (this.heard ? Math.max(0.0035, this.floor * 1.8) : Math.max(0.005, this.floor * 2.8));
    if (!this.heard) {
      this.streak = on ? this.streak + 1 : 0;
      if (this.streak === 1) this.began = t;
      if (this.streak >= 3) { this.heard = true; this.last = t; } else return t - this.t0 > this.startWithin ? 'none' : null;
    }
    if (on) this.last = t;
    const span = this.last - this.began;
    const quiet = t - this.last;
    // 기침이나 부딪히는 소리는 말로 치지 않는다
    if (quiet > 700 && span < 300 && this.expected > 1200) { this.heard = false; this.streak = 0; return null; }
    // 문장을 거의 다 말했으면 1.2초, 아직 중간이면 생각하는 중일 수 있어 2.5초를 기다린다
    if (quiet > (span >= this.expected * 0.6 ? 1200 : 2500)) return this.expected > 1500 && span < this.expected * 0.35 ? 'short' : 'done';
    if (t - this.began > this.expected * 4 + 10000) return 'done'; // 계속되는 소음
    return null;
  }
}

// 마이크를 열지 못하면 error를 담아 돌려주고, 그때는 버튼으로만 넘어간다.
export async function openEars() {
  let stream = null; let ctx = null; let error = '';
  try {
    // 에코 제거를 켜면 안드로이드가 통화 모드로 바뀌어 선생님 목소리가 작아진다
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: false } });
  } catch (e) { error = micError(e); }
  let an; let buf;
  if (stream) {
    ctx = new AudioContext();
    ctx.resume().catch(() => {});
    an = ctx.createAnalyser();
    an.fftSize = 2048;
    buf = new Float32Array(an.fftSize);
    ctx.createMediaStreamSource(stream).connect(an);
  }
  const usable = () => { const t = stream?.getAudioTracks()[0]; return !!t && t.readyState === 'live' && !t.muted; };
  const rms = () => { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; return Math.sqrt(s / buf.length); };
  let floor = 0.002;
  let skip = null;
  return {
    error, usable,
    level: () => (usable() ? Math.min(1, rms() * 8) : 0),
    skip: () => skip?.(),
    close: () => { stream?.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {}); },
    // 'done' 다 말함 | 'short' 앞부분만 | 'none' 시작 안 함 | 'skip' 버튼 | 'hidden' 화면을 벗어남
    listen: ({ expected, startWithin, signal, onHeard }) => new Promise((res, rej) => {
      const d = new TurnDetector({ expected, floor, startWithin });
      const t0 = performance.now();
      const end = (v, err) => {
        clearInterval(timer);
        skip = null;
        floor = d.floor;
        signal?.removeEventListener('abort', stop);
        if (err) rej(err); else res(v);
      };
      const stop = () => end(null, new DOMException('중단됨', 'AbortError'));
      const timer = setInterval(() => {
        if (document.visibilityState !== 'visible') return end('hidden');
        // 스피커에 남은 선생님 목소리를 듣지 않게 조금 쉬고 시작한다
        if (!usable() || performance.now() - t0 < 250) return undefined;
        const before = d.heard;
        const r = d.feed(rms(), performance.now());
        if (d.heard !== before) onHeard?.(d.heard);
        return r ? end(r) : undefined;
      }, 50);
      skip = () => end('skip');
      if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop);
    }),
  };
}
