import { useEffect, useRef, useState } from 'react';
import { Btn, Card, H, Icon, IconBtn, Note, Practice, Spinner, Toggle, useBack } from '../components/ui';
import ScriptView, { Keywords } from '../components/ScriptView';
import Blind, { Aid, FillerBar, useAid } from '../components/Blind';
import { WordDrill } from '../components/WeakDrill';
import { usePlayer } from '../components/usePlayer';
import { chime, useCountdown, useWakeLock } from '../lib/hooks';
import { MORE, shadowTime } from '../lib/shadow';
import { allLines } from '../lib/text';
import { isAbort } from '../lib/tts';
import { getData, inc, put, useData, useSettings } from '../lib/store';
import { dayKey, mmss } from '../lib/dates';
import { sortScripts, todayPlan } from '../lib/plan';
import { addPractice, completeDay, touchDay } from '../lib/records';
import { routineFeedback } from '../lib/coach';

const STEPS = [
  { t: '귀 열기', min: 3, d: '자막을 보며 1.0x로 두 번 들어요.' },
  { t: '입 풀기 쉐도잉', min: 7, d: '문장마다 0.8x에서 1.0x로 세 번 따라 읽어요.' },
  { t: '4칸 키워드 인출', min: 10, d: '키워드만 보고 멈추지 말고 다섯 번 말해요.' },
  { t: '실전 블라인드', min: 5, d: '질문을 듣고 60초 답한 뒤 발음을 교정해요.' },
];
const REPS = 5;
const KEY = 'opic-routine';
export function loadRoutine() {
  try { const r = JSON.parse(localStorage.getItem(KEY)); return r?.day === dayKey() ? r : null; } catch { return null; }
}
const store = (r) => { try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY); } catch { /* 저장소 차단 */ } };

export default function Routine({ types, onStart, onExit }) {
  const data = useData();
  const { examDate, sayMore } = useSettings();
  const [run, setRun] = useState(() => {
    const s = loadRoutine();
    return s && s.types.every((id) => data.scripts[id]) ? s : null;
  });
  const [done, setDone] = useState(null);
  const begin = (t) => { const r = { day: dayKey(), types: t, step: 0, left: STEPS[0].min * 60, reps: 0, id: Date.now() }; store(r); setDone(null); setRun(r); };
  useEffect(() => { if (types) { if (!run) begin(types); onStart(); } }, [types]);
  if (done) return <Finished info={done} onAgain={() => setDone(null)} onHome={onExit} />;
  if (run && run.types.every((id) => data.scripts[id])) {
    return <Session key={run.id} init={run} onQuit={() => { store(null); setRun(null); }} onDone={(d) => { store(null); setRun(null); setDone(d); }} />;
  }
  const plan = todayPlan({ ...data, examDate });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card>
        <H>25분 루틴</H>
        <ol className="space-y-3">{STEPS.map((s, i) => <li key={s.t} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-board font-bold text-white">{i + 1}</span><span><b>{s.t}</b> <span className="text-sm text-sub">{i === 1 && plan.types.length ? `약 ${Math.ceil(shadowTime(allLines(data.scripts[plan.types[0]]), { more: sayMore }) / 60)}` : s.min}분</span><span className="block text-sm leading-relaxed text-sub">{s.d}</span></span></li>)}</ol>
        <Btn big v="primary" icon="play" className="mt-5 w-full" disabled={!plan.types.length} onClick={() => begin(plan.types)}>오늘 배정: 유형 {plan.types.map((id) => data.scripts[id].no).join('·')} 시작</Btn>
      </Card>
      <Card><H>다른 유형으로 하기</H><div className="grid gap-2 sm:grid-cols-2">{sortScripts(data.scripts).map((s) => <Btn key={s.id} className="!justify-start text-left" onClick={() => begin([s.id])}>유형 {s.no}. {s.title}</Btn>)}</div></Card>
    </div>
  );
}

function Session({ init, onQuit, onDone }) {
  const data = useData();
  const [st, setSt] = useState(init);
  const [cur, setCur] = useState(init.types[0]);
  const [ev, setEv] = useState(null);
  const [evals, setEvals] = useState([]);
  const [sub, setSub] = useState('rec1'); // rec1 → drill → rec2
  const [taken, setTaken] = useState({});
  const [recording, setRecording] = useState(false);
  const [hint, setHint] = useState({ en: false, ko: false });
  const [over, setOver] = useState(false);
  const [quit, setQuit] = useState(false);
  const [err, setErr] = useState('');
  const step = STEPS[st.step];
  const focus = data.scripts[st.types[0]];
  const script = st.step === 2 ? data.scripts[cur] : focus;
  const timer = useCountdown(init.left, () => { setOver(true); if (!recRef.current) chime(); });
  const aid = useAid();
  const words = evals[0]?.weak.slice(0, 3) || [];
  const recRef = useRef(false);
  recRef.current = recording;
  const player = usePlayer(script);
  const [line, setLine] = useState(init.line || 0);
  const { sayMore } = useSettings();
  // 쉐도잉은 정해진 7분이 아니라, 남은 문장을 모두 세 번씩 할 수 있는 시간을 준다.
  const pace = useRef(1);
  const need = (from) => shadowTime(player.lines, { from, more: sayMore, pace: pace.current });
  const needRef = useRef(need);
  needRef.current = need;
  const total = (n) => (n === 1 ? need(0) : STEPS[n].min * 60);
  const [rounds, setRounds] = useState(0);
  useWakeLock(true);

  const tick = Math.ceil(timer.left / 5);
  useEffect(() => { store({ ...st, left: timer.left, line }); }, [st, tick, timer.running, line]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (st.step !== 1 || rounds === 9) return;
    setOver(false);
    if (timer.running) timer.start(need(line)); else timer.reset(need(line));
  }, [sayMore]);

  const play = async (f) => {
    setErr('');
    if (!timer.running && timer.left > 0) timer.start();
    try { return await f(); } catch (e) { if (!isAbort(e)) setErr(e.message); }
  };
  // 남은 시간은 단계마다 기억한다. 거의 다 쓴 단계로 돌아가면 처음 시간부터 다시 준다.
  const go = (n) => {
    player.stop(); player.clear();
    if (n > st.step) touchDay({ steps: { [`s${st.step + 1}`]: true } });
    const lefts = { ...st.lefts, [st.step]: timer.left };
    setSt({ ...st, step: n, lefts }); setOver(false); setErr(''); setQuit(false); setHint({ en: false, ko: false });
    timer.start(n === 1 ? need(rounds === 9 ? 0 : line) : lefts[n] > 60 ? lefts[n] : STEPS[n].min * 60);
    window.scrollTo(0, 0);
  };
  // 한 칸 뒤로: 4단계 안에서는 재녹음 → 교정 → 첫 녹음, 그다음은 이전 단계. 1단계에서는 그만둘지 묻는다.
  const back = () => {
    if (recording) return;
    if (quit) setQuit(false);
    else if (st.step === 3 && sub !== 'rec1') { player.stop(); setEv(null); setSub(sub === 'rec2' && words.length ? 'drill' : 'rec1'); window.scrollTo(0, 0); }
    else if (st.step > 0) go(st.step - 1);
    else setQuit(true);
  };
  useBack(back);
  const rep = () => {
    if (st.reps >= REPS) return;
    addPractice(cur, { stage: 3 });
    setSt({ ...st, reps: st.reps + 1, log: [...(st.log || []), cur] });
    if (st.types.length > 1) setCur(st.types[(st.types.indexOf(cur) + 1) % st.types.length]);
    if (!timer.running && timer.left > 0) timer.start();
  };
  const undo = () => {
    const id = st.log.at(-1);
    addPractice(id, { stage: 3, n: -1 });
    setSt({ ...st, reps: st.reps - 1, log: st.log.slice(0, -1) });
    setCur(id);
  };
  const shadow = (from) => play(async () => { 
    setRounds(0); setLine(from); setOver(false);
    // 문장을 시작할 때마다 남은 문장에 필요한 시간으로 맞춘다. 그래서 중간에 시간이 끝나지 않는다.
    const onLine = (i) => { setLine(i); timer.start(needRef.current(i)); };
    if (await player.shadow({ from, onLine, onPace: (p) => { pace.current = pace.current * 0.7 + Math.min(2, Math.max(0.6, p)) * 0.3; } })) setRounds(9);
  });
  const move = (d) => { const n = Math.min(player.lines.length - 1, Math.max(0, line + d)); if (player.busy) shadow(n); else { setRounds(0); setLine(n); } };
  const finish = () => {
    const counted = taken.rec1 || taken.rec2;
    touchDay({ steps: { s4: true } });
    if (counted) completeDay('routine');
    onDone({ scriptIds: st.types, reps: st.reps, evals, counted: !!counted });
  };
  const doneEval = (r) => {
    setEv(r);
    if (r) setEvals((a) => (sub === 'rec1' ? [r] : [...a.slice(0, 1), r]));
  };

  const top = (
    <section className="rounded-2xl bg-board p-4 text-white shadow-lg md:shadow-none" aria-label="루틴 타이머">
      <div className="mb-3 flex gap-1.5" aria-hidden="true">{STEPS.map((s, i) => <span key={s.t} className="h-1.5 overflow-hidden rounded-full bg-white/25" style={{ flex: s.min }}><span className="block h-full bg-chalk" style={{ width: i < st.step ? '100%' : i === st.step ? `${100 - Math.min(1, timer.left / total(i)) * 100}%` : 0 }} /></span>)}</div>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><p className="font-bold leading-tight">{st.step + 1}단계 {step.t}</p><p className={`text-3xl font-bold tabular-nums ${over ? 'text-chalk' : ''}`} role="timer">{mmss(timer.left)}</p></div>
      </div>
      <div className="mt-2 flex gap-1 text-sm font-semibold">
        {[
          ['back', '이전', back, recording],
          timer.running ? ['pause', '일시정지', () => { timer.pause(); player.stop(); }] : ['play', '계속', () => timer.start(), over],
          st.step < 3 && ['next', '건너뛰기', () => go(st.step + 1)],
          ['close', '그만두기', () => setQuit(!quit), recording],
        ].filter(Boolean).map(([n, t, f, off]) => <button key={t} type="button" disabled={off} onClick={f} className="flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 text-xs active:bg-white/20 disabled:opacity-40"><Icon n={n} className="size-5" />{t}</button>)}
      </div>
      {quit && <div className="mt-3 text-sm"><p className="mb-2">오늘 루틴을 그만둘까요? 연습 횟수는 남아요.</p><div className="flex gap-2"><Btn className="flex-1" onClick={() => setQuit(false)}>계속하기</Btn><Btn v="chalk" className="flex-1" onClick={onQuit}>루틴 끝내기</Btn></div></div>}
      {over && st.step === 1 && rounds !== 9 && <p className="mt-3 text-sm leading-relaxed">시간이 지났지만 괜찮아요. {player.lines.length - line}문장이 남았어요. 이어서 끝까지 하세요.</p>}
      {over && st.step < 3 && (st.step !== 1 || rounds === 9) && <Btn v="chalk" className="mt-3 w-full" onClick={() => go(st.step + 1)}>시간 끝! 다음 단계로</Btn>}
    </section>
  );
  const title = <p className="font-bold">유형 {script.no}. {script.title}</p>;

  if (st.step === 0) {
    return <Practice dock top={top} left={<>{title}<ScriptView script={script} activeLine={player.active} onLine={(l) => play(() => player.line(l, { rate: 1 }))} /></>}
      right={<Card className="shadow-lg md:shadow-none">
        <p className="mb-3 hidden leading-relaxed md:block">{step.d}</p>
        <Btn big v={rounds >= 2 ? 'soft' : 'primary'} icon={player.busy ? 'stop' : 'play'} className="w-full" onClick={() => (player.busy ? player.stop() : play(() => { setRounds(0); return player.all({ rate: 1, repeat: 2, onRound: setRounds }); }))}>{player.busy ? `멈추기 (${Math.min(2, rounds + 1)}/2회)` : rounds >= 2 ? '다시 두 번 듣기' : '두 번 연속 듣기'}</Btn>
        {rounds >= 2 && <Btn big v="primary" className="mt-2 w-full" onClick={() => go(1)}>쉐도잉으로 넘어가기</Btn>}
        {err && <Note tone="bad" className="mt-2">{err}</Note>}
      </Card>} />;
  }
  if (st.step === 1) {
    const ph = player.phase;
    const last = line >= player.lines.length - 1 && !player.busy && rounds === 9;
    return <Practice dock top={top} left={<>{title}
      <Card className="space-y-2">
        <p className="font-bold">따라 말할 시간</p>
        <div className="grid grid-cols-3 gap-1" role="group" aria-label="따라 말할 시간">{MORE.map(([v, t]) => <button key={v} type="button" aria-pressed={v === sayMore} onClick={() => put('meta', 'settings', { sayMore: v })} className={`min-h-11 rounded-lg text-sm font-semibold ${v === sayMore ? 'bg-board text-white' : 'bg-board-soft text-board'}`}>{t}</button>)}</div>
        <p className="text-sm leading-relaxed text-sub">{player.lines.length}문장을 세 번씩 하는 데 약 {Math.ceil(need(0) / 60)}분 걸려요.</p>
      </Card>
      <ScriptView script={script} activeLine={player.busy ? player.active : (player.lines[line]?.line ?? -1)} onLine={(l) => { player.stop(); setLine(player.lines.findIndex((x) => x.line === l.line)); }} /></>}
      right={<Card className="shadow-lg md:shadow-none">
        <p className="mb-2 text-center font-semibold" role="status">{ph ? (ph.say ? `따라 말하세요 (${ph.rep}/${ph.reps})` : `듣기 ${ph.rate.toFixed(1)}x (${ph.rep}/${ph.reps})`) : last ? '끝까지 따라 읽었어요' : `${line + 1}/${player.lines.length}번째 문장부터`}</p>
        {ph?.say && <div className="mb-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true"><div key={`${line}-${ph.rep}`} className="h-full origin-left rounded-full bg-chalk" style={{ animation: `drain ${ph.sec}s linear forwards` }} /></div>}
        <div className="flex items-center gap-1">
          <IconBtn n="prev" label="이전 문장" disabled={line === 0} onClick={() => move(-1)} />
          <Btn big v={last ? 'soft' : 'primary'} icon={player.busy ? 'stop' : 'play'} className="flex-1" onClick={() => (player.busy ? player.stop() : shadow(last ? 0 : line))}>{player.busy ? '멈추기' : last ? '처음부터 다시' : '쉐도잉 시작'}</Btn>
          <IconBtn n="next" label="다음 문장" disabled={line >= player.lines.length - 1} onClick={() => move(1)} />
        </div>
        {last && <Btn big v="primary" className="mt-2 w-full" onClick={() => go(2)}>키워드 인출로 넘어가기</Btn>}
        {err && <Note tone="bad" className="mt-2">{err}</Note>}
      </Card>} />;
  }
  if (st.step === 2) {
    return <Practice dock top={top} left={<>
      {st.types.length > 1 && <div className="flex gap-2">{st.types.map((id) => <button key={id} type="button" aria-pressed={id === cur} onClick={() => setCur(id)} className={`min-h-11 flex-1 rounded-xl font-semibold ${id === cur ? 'bg-board text-white' : 'bg-board-soft text-board'}`}>유형 {data.scripts[id].no}</button>)}</div>}
      {title}<Keywords script={script} big />
      <Card className="py-1"><Toggle on={hint.ko} onChange={(v) => setHint({ ...hint, ko: v })}>힌트: 한글 해석</Toggle><Toggle on={hint.en} onChange={(v) => setHint({ ...hint, en: v })}>힌트: 영어 문장</Toggle></Card>
      {hint.en ? <ScriptView script={script} showKo={hint.ko} /> : hint.ko && <Card className="space-y-2">{script.sentences.map((s, i) => <p key={i} className="leading-relaxed">{s.ko}</p>)}</Card>}
      <FillerBar /></>}
      right={<Card className="shadow-lg md:shadow-none">
        <div className="mb-3 flex items-center justify-between"><span className="font-semibold">말하기</span><span className="flex gap-2" aria-label={`${st.reps}/${REPS}회`}>{Array.from({ length: REPS }, (_, i) => <span key={i} className={`size-4 rounded-full ${i < st.reps ? 'bg-board-mid' : 'bg-line'}`} />)}</span></div>
        {st.reps < REPS ? <Btn big v="primary" className="w-full" onClick={rep}>{st.reps + 1}번째 끝까지 말했어요</Btn> : <Btn big v="primary" className="w-full" onClick={() => go(3)}>실전 블라인드로 넘어가기</Btn>}
        {!!st.log?.length && <Btn icon="replay" className="mt-2 w-full" onClick={undo}>방금 1회 취소</Btn>}
      </Card>} />;
  }
  return <Practice rightFirst top={top} left={<>
    {title}
    {ev ? <ScriptView script={script} ev={ev} /> : <>
      <Note tone="info">{sub === 'drill' ? '지적된 단어를 입에 붙인 다음 한 번 더 녹음해요.' : aid === 'full' ? '스크립트를 보고 읽어도 괜찮아요. 익숙해지면 키워드, 그다음 안 보기로 바꿔 보세요.' : '막히면 필러로 시간을 버세요. 아직 어려우면 스크립트를 보면서 말해도 돼요.'}</Note>
      {sub !== 'drill' && <div className="hidden md:block"><Aid script={script} /></div>}
      <FillerBar muted={recording} /></>}
  </>} right={<>
    {sub === 'drill' ? (
      <Card><H>집중 교정</H><div className="space-y-6">{words.map((w) => <WordDrill key={w} word={w} onDone={() => put('weakWords', w, { drills: inc(1) })} />)}</div></Card>
    ) : (
      <Blind key={sub} script={script} prev={sub === 'rec2' ? evals[0] : null} allowRetry={false} onRecordingChange={setRecording} onEvaluated={doneEval}
        onRecorded={(t) => setTaken((x) => ({ ...x, [sub]: x[sub] || t.counted, [`${sub}_any`]: true }))} />
    )}
    {!recording && (sub === 'rec1'
      ? taken.rec1_any && <Btn big v={ev ? 'primary' : 'line'} className="w-full" onClick={() => { setEv(null); setSub(words.length ? 'drill' : 'rec2'); }}>{words.length ? `지적된 단어 ${words.length}개 교정하기` : '한 번 더 녹음하기'}</Btn>
      : sub === 'drill' ? <Btn big v="primary" className="w-full" icon="mic" onClick={() => setSub('rec2')}>교정 끝, 다시 녹음하기</Btn>
        : <Btn big v={taken.rec2_any ? 'primary' : 'line'} className="w-full" onClick={finish}>{taken.rec2_any ? '루틴 완료하기' : '재녹음 없이 완료하기'}</Btn>)}
  </>} />;
}

function Finished({ info, onAgain, onHome }) {
  const [msg, setMsg] = useState(null);
  const data = useData();
  useEffect(() => { let on = true; if (info.counted) routineFeedback(getData(), info).then((m) => on && setMsg(m)); return () => { on = false; }; }, [info]);
  return (
    <div className="mx-auto max-w-xl space-y-4 text-center">
      <Card className="py-8" data-testid="routine-done">
        {info.counted ? <>
          <span className="stamp stamp-in mx-auto grid size-32 place-items-center text-2xl font-black text-pen">참<br />잘했어요</span>
          <p className="mt-6 text-lg font-bold">오늘 출석 완료</p>
          <p className="mt-1 text-sub">{info.scriptIds.map((id) => `유형 ${data.scripts[id]?.no} ${data.progress[id]?.count || 0}회`).join(' · ')}</p>
          <div className="mt-6 text-left">{msg ? <div className="rounded-xl bg-chalk-soft p-4 leading-relaxed"><p>{msg.message}</p><p className="mt-2 font-semibold">{msg.next}</p></div> : <Spinner>선생님이 피드백을 쓰고 있어요</Spinner>}</div>
        </> : <><p className="text-lg font-bold">오늘은 부분 출석이에요</p><p className="mt-2 leading-relaxed text-sub">4단계에서 10초 이상 녹음해야 출석이 완료돼요.</p></>}
      </Card>
      <div className="flex gap-2"><Btn className="flex-1" onClick={onAgain}>한 번 더 하기</Btn><Btn v="primary" className="flex-1" onClick={onHome}>오늘 화면으로</Btn></div>
    </div>
  );
}
