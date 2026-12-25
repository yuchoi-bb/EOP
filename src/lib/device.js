// 이 기기에만 남는 값(API Key, 글자 크기). 클라우드·백업 파일에 절대 포함하지 않는다.
import { useSyncExternalStore } from 'react';
const KEY = 'opic-device';
let v = {};
try { v = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 저장소 차단 */ }
const subs = new Set();
export const getDevice = () => v;
export function setDevice(patch) {
  v = { ...v, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장소 차단 */ }
  subs.forEach((f) => f());
}
export const useDevice = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getDevice);
