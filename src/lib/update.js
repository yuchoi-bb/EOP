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

// 화면에 보여 줄 APK 버전 이름. 1.4부터 시작 주소의 v로 받고, 그전 버전은 번호로 안다.
const OLD = { 1: '1.0', 2: '1.1', 3: '1.2', 4: '1.3' };
export const apkName = (() => {
  if (!apkVersion) return '';
  let v = new URLSearchParams(location.search).get('v') || '';
  try { if (/^[\d.]{1,12}$/.test(v)) sessionStorage.setItem('opic-apk-name', v); else v = sessionStorage.getItem('opic-apk-name') || ''; } catch { /* 저장소 차단 */ }
  return OLD[apkVersion] || v || String(apkVersion);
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

// 지금 화면의 버전 {id, at}
export const BUILD = typeof __BUILD__ === 'undefined' ? { id: 'dev', at: '' } : __BUILD__;
export async function latestWeb() {
  const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`version.json ${r.status}`);
  const j = await r.json();
  if (!j.id) throw new Error('version.json 형식 오류');
  return j;
}
// 저장해 둔 화면 파일을 버리고 새로 받는다. 학습 기록(localStorage, IndexedDB, Firestore)은 건드리지 않는다.
export async function forceUpdate() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      // 같은 주소(github.io)를 쓰는 다른 웹앱의 캐시는 지우지 않는다
      for (const k of await caches.keys()) if (k.endsWith(reg.scope)) await caches.delete(k);
      await reg.unregister();
    }
  } catch { /* 그래도 새로 연다 */ }
  location.reload();
}
// 정상 갱신(서비스 워커)이 25초 안에 안 되면 stuck()을 부른다. 새 버전마다 한 번만 해서 새로고침이 반복되지 않는다.
export function watchStuck(stuck) {
  let t;
  const off = whenActive(async () => {
    try {
      const v = await latestWeb();
      clearTimeout(t);
      if (v.id !== BUILD.id && localStorage.getItem('opic-forced') !== v.id) t = setTimeout(() => stuck(v.id), 25000);
    } catch { /* 다음 확인 때 다시 */ }
  });
  return () => { off(); clearTimeout(t); };
}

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
