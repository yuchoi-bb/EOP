import { useState } from 'react';
import { Btn, Note, Spinner } from './ui';
import { apkName, apkVersion, BUILD, download, forceUpdate, latestApk, latestWeb } from '../lib/update';

// 한 줄 버전 표시: APK 버전 · 화면 버전(만든 시각)
export const versionText = `${apkVersion ? `앱 ${apkName} · ` : ''}화면 ${BUILD.at.slice(5).replace('-', '/')}`;

export default function Version() {
  const [st, setSt] = useState(null);
  const check = async () => {
    setSt('busy');
    try {
      const [web, apk] = await Promise.all([latestWeb(), apkVersion ? latestApk() : null]);
      setSt({ web: web.id !== BUILD.id && web, apk: apk?.versionCode > apkVersion && apk });
    } catch { setSt('err'); }
  };
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-sub">설치된 앱(APK)</dt><dd className="font-bold">{apkVersion ? apkName : '브라우저로 열었어요'}</dd>
        <dt className="text-sub">화면 버전</dt><dd className="font-bold tabular-nums">{BUILD.at || '개발용'}</dd>
      </dl>
      {st === 'busy' ? <Spinner>새 버전을 확인하고 있어요</Spinner> : <Btn className="w-full" icon="replay" onClick={check}>새 버전 확인</Btn>}
      {st === 'err' && <Note tone="bad">확인하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</Note>}
      {st?.web && <Btn v="primary" className="w-full" onClick={forceUpdate}>새 화면으로 바꾸기 ({st.web.at})</Btn>}
      {st?.apk && <Btn v="primary" className="w-full" onClick={() => download(st.apk)}>새 앱 {st.apk.versionName} 받기</Btn>}
      {st && typeof st === 'object' && !st.web && !st.apk && <Note tone="good">최신 버전이에요.</Note>}
    </div>
  );
}
