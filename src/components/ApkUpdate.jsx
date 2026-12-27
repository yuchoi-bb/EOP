import { useEffect, useState } from 'react';
import { Btn } from './ui';
import { apkVersion, download, latestApk, whenActive } from '../lib/update';
import { getDevice, setDevice } from '../lib/device';

// APK로 설치한 기기에서만: 새 APK가 올라오면 버전마다 한 번 자동으로 내려받는다.
// 안드로이드 보안 규칙상 마지막 '설치'는 사용자가 눌러야 한다.
export default function ApkUpdate() {
  const [apk, setApk] = useState(null);
  useEffect(() => {
    if (!apkVersion) return;
    return whenActive(async () => {
      try {
        const v = await latestApk();
        if (v.versionCode <= apkVersion) { setApk(null); return; }
        setApk(v);
        if ((getDevice().apkGot || 0) < v.versionCode) { setDevice({ apkGot: v.versionCode }); download(v); }
      } catch { /* 다음 확인 때 다시 시도 */ }
    });
  }, []);
  if (!apk) return null;
  return (
    <section className="mb-4 rounded-2xl border-2 border-chalk bg-chalk-soft p-4" aria-label="앱 업데이트">
      <p className="text-lg font-bold">새 앱 {apk.versionName} 버전이 나왔어요</p>
      <p className="mb-3 mt-1 leading-relaxed">자동으로 내려받아요. 화면 위 알림에서 받은 파일을 누르고 <b>업데이트</b>를 누르세요. 기록은 그대로 남아요.</p>
      <Btn v="primary" className="w-full" onClick={() => download(apk)}>알림이 없으면 다시 받기</Btn>
    </section>
  );
}
