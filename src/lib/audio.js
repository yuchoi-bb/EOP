// base64/PCM/WAV 변환 도구
export function b64ToBytes(b64) {
  const s = atob(b64);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
export const blobToB64 = (blob) => new Promise((res, rej) => {
  const f = new FileReader();
  f.onload = () => res(String(f.result).split(',')[1]);
  f.onerror = () => rej(f.error);
  f.readAsDataURL(blob);
});
export function pcmToWav(pcm, rate = 24000) {
  const buf = new ArrayBuffer(44 + pcm.byteLength);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.byteLength, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.byteLength, true);
  new Uint8Array(buf, 44).set(pcm);
  return new Blob([buf], { type: 'audio/wav' });
}
// TTS 응답: 3.8은 WAV(RIFF), 이전 모델은 헤더 없는 PCM을 준다.
export function ttsBlob(inline) {
  const bytes = b64ToBytes(inline.data);
  const mime = inline.mimeType || '';
  if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF') return new Blob([bytes], { type: 'audio/wav' });
  if (/l16|pcm/i.test(mime) || !mime) return pcmToWav(bytes, Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000);
  return new Blob([bytes], { type: mime });
}
// 녹음(webm)을 16kHz 모노 WAV로. API가 webm을 거절할 때만 쓴다.
export async function toWav16k(blob) {
  const ctx = new OfflineAudioContext(1, 1, 16000);
  const a = await ctx.decodeAudioData(await blob.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(a.duration * 16000)), 16000);
  const src = off.createBufferSource();
  src.buffer = a;
  src.connect(off.destination);
  src.start();
  const f = (await off.startRendering()).getChannelData(0);
  const pcm = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) pcm[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
  return pcmToWav(new Uint8Array(pcm.buffer), 16000);
}
