import { useEffect, useMemo, useRef } from 'react';
import { pcmToWav } from '../lib/audio';
import { playBlob } from '../lib/tts';

const ACTS = [['play', 'play'], ['pause', 'pause'], ['stop', 'pause'], ['previoustrack', 'prev'], ['nexttrack', 'next']];
const handle = (k, f) => { try { navigator.mediaSession.setActionHandler(k, f); } catch { /* 미지원 동작 */ } };
const silence = (sec) => pcmToWav(new Uint8Array(Math.round(8000 * sec) * 2), 8000);
// 화면이 꺼지면 타이머가 느려지므로, 쉬는 시간도 무음 재생으로 만든다.
export const quiet = (sec, signal) => playBlob(silence(sec), { signal });

// 안드로이드 잠금 화면 재생 컨트롤(Media Session).
// 짧은 음성만으로는 컨트롤이 뜨지 않아 재생 중에는 긴 무음을 함께 튼다.
let owner = null; // 컨트롤을 쥔 화면. 뒤에 깔린 화면이 닫히며 지우지 않게 한다.
export function useLockScreen({ busy, title, on }) {
  const me = useRef({});
  const keeper = useRef(null);
  const h = useRef(on);
  h.current = on;
  useEffect(() => {
    const url = URL.createObjectURL(silence(20));
    const a = new Audio(url);
    a.loop = true;
    keeper.current = a;
    const ms = navigator.mediaSession;
    const id = me.current;
    return () => {
      a.pause(); URL.revokeObjectURL(url);
      if (ms && owner === id) {
        owner = null;
        ACTS.forEach(([k]) => handle(k, null));
        ms.metadata = null;
        ms.playbackState = 'none';
      }
    };
  }, []);
  useEffect(() => {
    if (!busy) keeper.current?.pause();
    else if (navigator.mediaSession) {
      owner = me.current;
      ACTS.forEach(([k, f]) => handle(k, h.current[f] ? () => h.current[f]() : null));
    }
    if (navigator.mediaSession && owner === me.current) navigator.mediaSession.playbackState = busy ? 'playing' : 'paused';
  }, [busy]);
  useEffect(() => {
    if (title && busy && navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'AI 영어 선생님', album: 'OPIc IM3', artwork: [{ src: `${import.meta.env.BASE_URL}icons/icon-512.png`, sizes: '512x512', type: 'image/png' }] });
  }, [title, busy]);
  return useMemo(() => Object.assign(() => { keeper.current?.play().catch(() => {}); }, { pause: () => keeper.current?.pause() }), []);
}
