// 홈 화면 설치. Chrome이 주는 설치 이벤트를 잡아 두었다가 버튼으로 띄운다.
import { useSyncExternalStore } from 'react';
import { apkVersion } from './update';
let state = { prompt: null, installed: matchMedia('(display-mode: standalone)').matches || apkVersion > 0 };
const subs = new Set();
const set = (p) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set({ prompt: e }); });
addEventListener('appinstalled', () => set({ prompt: null, installed: true }));
export const useInstall = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export async function install() {
  const e = state.prompt;
  if (!e) return;
  set({ prompt: null }); // 이벤트는 한 번만 쓸 수 있다
  await e.prompt();
}
const ua = navigator.userAgent;
// 카카오톡·네이버 등 앱 안의 브라우저와 삼성 인터넷은 Chrome 설치를 지원하지 않는다
export const notChrome = /Android/.test(ua) && /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|; wv\)|SamsungBrowser|Firefox|EdgA|OPR/i.test(ua);
export const chromeLink = `intent://${location.host}${import.meta.env.BASE_URL}#Intent;scheme=https;package=com.android.chrome;end`;
