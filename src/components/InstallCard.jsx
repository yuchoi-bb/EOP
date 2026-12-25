import { Btn } from './ui';
import { chromeLink, install, notChrome, useInstall } from '../lib/install';
import { setDevice, useDevice } from '../lib/device';

export default function InstallCard() {
  const { prompt, installed } = useInstall();
  const { hideInstall } = useDevice();
  if (installed || hideInstall) return null;
  return (
    <section className="mb-4 rounded-2xl border-2 border-chalk bg-chalk-soft p-4" aria-label="앱 설치">
      <p className="text-lg font-bold">홈 화면에 앱으로 설치하기</p>
      {notChrome ? <>
        <p className="mb-3 mt-1 leading-relaxed">지금 브라우저에서는 설치할 수 없어요. Chrome에서 열어 주세요.</p>
        <a href={chromeLink} className="flex min-h-14 items-center justify-center rounded-xl bg-board px-5 text-lg font-semibold text-white">Chrome으로 열기</a>
      </> : prompt ? <Btn big v="primary" className="mt-3 w-full" onClick={install}>앱 설치하기</Btn>
        : <p className="mt-1 leading-relaxed">Chrome 오른쪽 위 메뉴(⋮)를 누르고 <b>홈 화면에 추가</b>, <b>설치</b>를 차례로 누르세요.</p>}
      <Btn v="ghost" className="mt-1 w-full" onClick={() => setDevice({ hideInstall: true })}>다시 보지 않기</Btn>
    </section>
  );
}
