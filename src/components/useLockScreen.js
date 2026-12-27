import { useCallback, useEffect, useRef } from 'react';
import { pcmToWav } from '../lib/audio';
import { playBlob } from '../lib/tts';

const silence = (sec) => pcmToWav(new Uint8Array(Math.round(8000 * sec) * 2), 8000);
// 화면이 꺼지면 타이머가 느려지므로, 쉬는 시간도 무음 재생으로 만든다.
export const quiet = (sec, signal) => playBlob(silence(sec), { signal });

// 안드로이드 잠금 화면 재생 컨트롤(Media Session).
// 짧은 음성만으로는 컨트롤이 뜨지 않아 재생 중에는 긴 무음을 함께 튼다.
export function useLockScreen({ busy, title, on }) {
  const keeper = useRef(null);
  const h = useRef(on);
  h.current = on;
  useEffect(() => {
    const url = URL.createObjectURL(silence(20));
    const a = new Audio(url);
    a.loop = true;
    keeper.current = a;
    const ms = navigator.mediaSession;
    const set = (k, f) => { try { ms?.setActionHandler(k, f); } catch { /* 미지원 동작 */ } };
    const acts = { play: () => h.current.play(), pause: () => h.current.pause(), stop: () => h.current.pause(), previoustrack: () => h.current.prev(), nexttrack: () => h.current.next() };
    Object.entries(acts).forEach(([k, f]) => set(k, f));
    return () => {
      a.pause(); URL.revokeObjectURL(url);
      Object.keys(acts).forEach((k) => set(k, null));
      if (ms) { ms.metadata = null; ms.playbackState = 'none'; }
    };
  }, []);
  useEffect(() => {
    if (!busy) keeper.current?.pause();
    if (navigator.mediaSession) navigator.mediaSession.playbackState = busy ? 'playing' : 'paused';
  }, [busy]);
  useEffect(() => {
    if (title && navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'AI 영어 선생님', album: 'OPIc IM3', artwork: [{ src: `${import.meta.env.BASE_URL}icons/icon-512.png`, sizes: '512x512', type: 'image/png' }] });
  }, [title]);
  return useCallback(() => { keeper.current?.play().catch(() => {}); }, []);
}
