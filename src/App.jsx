import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Btn, Icon, IconBtn, Note, Spinner } from './components/ui';
import Settings, { Account } from './components/Settings';
import { versionText } from './components/Version';
import ApkUpdate from './components/ApkUpdate';
import InstallCard from './components/InstallCard';
import DocsImport from './components/DocsImport';
import WeakDrill from './components/WeakDrill';
import Audiobook from './components/Audiobook';
import MockExam from './components/MockExam';
import Home from './tabs/Home';
import Tape from './components/Tape';
import Routine, { loadRoutine } from './tabs/Routine';
import Scripts from './tabs/Scripts';
import Plan from './tabs/Plan';
import Bus from './tabs/Bus';
import { recordingNow } from './lib/hooks';
import { setState, useStore } from './lib/store';
import { cloudConfigured } from './lib/cloud';
import { setDevice, useDevice } from './lib/device';
import { onTtsSource, ttsInfo } from './lib/tts';
import { forceUpdate, watchStuck, watchWebUpdate } from './lib/update';
import { hasKey } from './lib/gemini';

const TABS = [['home', 'home', '오늘'], ['routine', 'timer', '25분 루틴'], ['scripts', 'book', '스크립트'], ['plan', 'cal', '플랜']];

export default function App() {
  const { ready, mode, error, localPending } = useStore();
  const dev = useDevice();
  const [tab, setTab] = useState('home');
  const [open, setOpen] = useState(null);
  const [types, setTypes] = useState(null);
  const [tts, setTts] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const { needRefresh: [need, setNeed], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_, reg) => watchWebUpdate(reg) });
  // 잃을 작업이 없는 '오늘' 화면에서만 새 버전으로 스스로 바꾼다. 다른 화면에서는 안내만 한다.
  useEffect(() => { if (need && tab === 'home' && !open && !recordingNow()) updateServiceWorker(true); }, [need, tab, open]);
  const [stuck, setStuck] = useState('');
  useEffect(() => watchStuck(setStuck), []);
  useEffect(() => { if (stuck && tab === 'home' && !open && !recordingNow()) { localStorage.setItem('opic-forced', stuck); forceUpdate(); } }, [stuck, tab, open]);
  useEffect(() => { document.documentElement.classList.toggle('large', !!dev.large); }, [dev.large]);
  useEffect(() => { const f = () => setOnline(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []);
  // Gemini 음성이 실패해 기기 음성으로 바뀌면 이유를 한 번 알려 준다
  useEffect(() => onTtsSource(() => { const { source, lastError } = ttsInfo(); setTts(source === 'web' && lastError && hasKey() ? lastError : ''); }), []);
  const bus = !!dev.bus;
  const [warn, setWarn] = useState(false);
  // 녹음 중에는 화면을 옮기지 않는다(녹음이 사라지므로)
  const guard = () => { const r = recordingNow(); setWarn(r); return r; };
  useEffect(() => { if (warn) { const t = setTimeout(() => setWarn(false), 3500); return () => clearTimeout(t); } }, [warn]);
  const toggleBus = () => { if (!guard()) setDevice({ bus: !bus }); };
  const label = (k, t) => (k === 'routine' && bus ? '무음 훈련' : t);
  const go = (t) => { if (guard()) return; setTab(t); window.scrollTo(0, 0); };
  // 버스 모드에서는 마이크가 필요한 모의고사 대신 무음 훈련으로 보낸다
  const openIt = (k) => (k === 'mock' && bus ? go('routine') : setOpen(k));
  const routine = (t) => { if (!bus) setTypes(t); go('routine'); };

  if (!ready) return <div className="grid min-h-dvh place-items-center p-6"><div className="max-w-sm"><Spinner>기록을 불러오고 있어요</Spinner>{error && <Note tone="bad">{error}</Note>}</div></div>;
  const nav = (side) => TABS.map(([k, ic, t]) => (
    <button key={k} type="button" aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}
      className={side ? `flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-base ${tab === k ? 'bg-chalk text-board-deep' : 'text-white/85 active:bg-white/10'}`
        : `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold ${tab === k ? 'text-board' : 'text-sub'}`}>
      <span className={!side && tab === k ? 'rounded-full bg-chalk px-4 py-0.5' : !side ? 'px-4 py-0.5' : ''}><Icon n={ic} className="size-6" /></span>{label(k, t)}
    </button>
  ));
  return (
    <div className="md:pl-24 lg:pl-56">
      <nav aria-label="주 메뉴" className="fixed inset-y-0 left-0 z-20 hidden w-24 flex-col gap-2 bg-board p-2 pt-6 text-white md:flex lg:w-56 lg:p-4 lg:pt-8">
        <p className="mb-4 text-center text-sm font-bold leading-snug lg:px-4 lg:text-left lg:text-xl">AI 영어<br className="lg:hidden" /> 선생님</p>
        {nav(true)}
        <button type="button" onClick={() => setOpen('settings')} className="mt-auto flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold text-white/85 active:bg-white/10 lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-base"><Icon n="gear" className="size-6" />설정</button>
      </nav>
      <div className="safe-t mx-auto max-w-6xl px-4 pb-28 md:px-6 md:pb-8">
        <header className="flex min-h-16 items-center justify-between">
          <div><h1 className="text-xl font-bold">{label(tab, TABS.find((t) => t[0] === tab)[2])}</h1>{tab === 'home' && <p data-testid="version" className="text-xs tabular-nums text-sub">{versionText}</p>}</div>
          <div className="flex items-center">
            <button type="button" role="switch" aria-checked={bus} aria-label="버스 모드(무음)" onClick={toggleBus} className={`mr-1 min-h-11 whitespace-nowrap rounded-full border-2 px-3 text-sm font-bold ${bus ? 'border-chalk bg-chalk text-board-deep' : 'border-line bg-white text-sub'}`}>🚌 버스 모드<span className="hidden sm:inline">(무음)</span></button>
            <button type="button" aria-pressed={!!dev.large} aria-label="글자 크게 보기" onClick={() => setDevice({ large: !dev.large })} className={`min-h-11 min-w-11 rounded-xl font-bold ${dev.large ? 'bg-board-soft' : ''}`}><span className="text-sm">가</span><span className="text-lg">가</span></button>
            <IconBtn n="gear" label="설정" className="md:hidden" onClick={() => setOpen('settings')} />
          </div>
        </header>
        <div className="space-y-2 empty:hidden [&:not(:empty)]:mb-4">
          {error && <Note tone="bad"><span className="flex items-center justify-between gap-2">{error}<Btn v="ghost" onClick={() => setState({ error: '' })}>닫기</Btn></span></Note>}
          {warn && <Note tone="bad">녹음 중에는 이동할 수 없어요. 먼저 답변을 끝내세요.</Note>}
          {!online && <Note>오프라인이에요. 기록은 저장되고, 연결되면 이어서 동기화해요. AI 평가는 연결된 뒤에 쓸 수 있어요.</Note>}
          {tts && <Note><span className="flex items-center justify-between gap-2"><span>기기 기본 음성으로 읽고 있어요. {tts}</span><Btn v="ghost" onClick={() => setTts('')}>닫기</Btn></span></Note>}
          {need && !['routine', 'home'].includes(tab) && !open && <Note tone="info"><span className="flex items-center justify-between gap-2">새 버전이 있어요.<span className="flex"><Btn v="ghost" onClick={() => setNeed(false)}>나중에</Btn><Btn v="soft" onClick={() => updateServiceWorker(true)}>업데이트</Btn></span></span></Note>}
          {tab === 'home' && cloudConfigured && (mode === 'local' || localPending) && <div className="rounded-2xl border border-line bg-white p-4"><Account /></div>}
        </div>
        <main>
          {tab === 'home' && <><ApkUpdate /><InstallCard /></>}
          {tab === 'home' && <Home bus={bus} onRoutine={routine} onOpen={openIt} saved={!!loadRoutine()} />}
          {tab === 'routine' && bus && <Bus />}
          {tab === 'routine' && !bus && <Routine types={types} onStart={() => setTypes(null)} onExit={() => go('home')} />}
          {tab === 'scripts' && <Scripts bus={bus} onBus={() => go('routine')} onOpen={setOpen} onRoutine={routine} />}
          {tab === 'plan' && <Plan onOpen={openIt} />}
        </main>
      </div>
      <nav aria-label="주 메뉴" className="safe-b fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white md:hidden"><div className="flex">{nav(false)}</div></nav>
      {open === 'settings' && <Settings onClose={() => setOpen(null)} onImport={() => setTimeout(() => setOpen('import'), 0)} />}
      {open === 'import' && <DocsImport onClose={() => setOpen(null)} />}
      {open === 'weak' && <WeakDrill onClose={() => setOpen(null)} />}
      {(open === 'tape' || open?.tape) && <Tape scriptId={open.tape} onClose={() => setOpen(null)} />}
      {open === 'audio' && <Audiobook onClose={() => setOpen(null)} />}
      {open === 'mock' && <MockExam onClose={() => setOpen(null)} />}
    </div>
  );
}
