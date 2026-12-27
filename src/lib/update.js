// 업데이트 감시. 화면·기능은 서비스 워커로, 설치 파일(APK)은 apk/latest.json으로 확인한다.
const HOUR = 3600000;

// 지금 화면을 연 APK의 버전 번호. 브라우저나 PWA로 열었으면 0.
// APK는 시작 주소에 ?apk=번호를 붙인다. 번호가 없던 첫 APK(1.0)는 referrer로 알아본다.
export function detectApk(search, referrer, saved) {
  const n = Number(new URLSearchParams(search).get('apk'));
  if (Number.isInteger(n) && n > 0) return n;
  if (Number(saved) > 0) return Number(saved);
  return referrer.startsWith('android-app://app.opic.coach') ? 1 : 0;
}
export const apkVersion = (() => {
  if (typeof window === 'undefined') return 0;
  let saved = 0;
  try { saved = sessionStorage.getItem('opic-apk'); } catch { /* 저장소 차단 */ }
  const n = detectApk(location.search, document.referrer, saved);
  try { if (n) sessionStorage.setItem('opic-apk', n); } catch { /* 저장소 차단 */ }
  return n;
})();

// 처음, 1시간마다, 앱으로 돌아올 때(5분 간격 제한) 실행
export function whenActive(fn) {
  let last = 0;
  const run = (gap) => { if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - last > gap) { last = Date.now(); fn(); } };
  const back = () => run(HOUR / 12);
  run(-1);
  const t = setInterval(() => run(0), HOUR);
  document.addEventListener('visibilitychange', back);
  addEventListener('online', back);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); removeEventListener('online', back); };
}
export function watchWebUpdate(reg) { if (reg) whenActive(() => reg.update().catch(() => {})); }

export async function latestApk() {
  const r = await fetch(`${import.meta.env.BASE_URL}apk/latest.json`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`latest.json ${r.status}`);
  const j = await r.json();
  if (!Number.isInteger(j.versionCode) || !/^[\w.-]+\.apk$/.test(j.file)) throw new Error('latest.json 형식 오류');
  return { ...j, url: `${import.meta.env.BASE_URL}apk/${j.file}` };
}
export function download({ url, file }) {
  const a = Object.assign(document.createElement('a'), { href: url, download: file });
  document.body.append(a);
  a.click();
  a.remove();
}
