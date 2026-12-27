// 안드로이드 Chrome 최적 포맷 우선 녹음기
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
export const pickMime = () => TYPES.find((t) => window.MediaRecorder?.isTypeSupported(t)) || '';

export function micError(e) {
  if (e.name === 'NotAllowedError') return '마이크가 차단돼 있어요. 주소창 왼쪽 아이콘(또는 앱 정보 → 권한)에서 마이크를 허용하세요.';
  if (e.name === 'NotFoundError') return '마이크를 찾을 수 없어요.';
  if (e.name === 'NotReadableError') return '다른 앱이 마이크를 쓰고 있어요. 통화·녹음 앱을 닫고 다시 시도하세요.';
  return `마이크 오류: ${e.message}`;
}

// {stop(): Promise<{blob, peak, seconds}>, cancel(), level(): 0..1}
export async function startRecording({ onInterrupted } = {}) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('이 브라우저는 녹음을 지원하지 않아요. HTTPS 주소의 Chrome에서 열어 주세요.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (e) { throw new Error(micError(e)); }
  const mimeType = pickMime();
  const rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const ctx = new AudioContext();
  ctx.resume().catch(() => {});
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  let peak = 0;
  const level = () => {
    an.getFloatTimeDomainData(buf);
    let s = 0;
    for (const x of buf) s += x * x;
    const v = Math.min(1, Math.sqrt(s / buf.length) * 6);
    peak = Math.max(peak, v);
    return v;
  };
  const t0 = performance.now();
  const cleanup = () => { stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); };
  let stopping = null;
  const stop = () => (stopping ??= new Promise((res) => {
    const finish = () => {
      cleanup();
      res({ blob: new Blob(chunks, { type: rec.mimeType || mimeType || 'audio/webm' }), peak, seconds: (performance.now() - t0) / 1000 });
    };
    if (rec.state === 'inactive') return finish();
    rec.onstop = finish;
    rec.stop();
  }));
  // 전화 등으로 마이크가 끊기면 지금까지의 녹음을 살린다
  stream.getAudioTracks()[0].onended = () => { if (!stopping) onInterrupted?.(); };
  rec.start(1000);
  return { stop, level, cancel: () => { stopping ??= Promise.resolve(null); if (rec.state !== 'inactive') rec.stop(); cleanup(); } };
}
