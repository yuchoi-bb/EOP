import { useState } from 'react';
import { Bar, Btn, Card, IconBtn, Note, Practice, Seg, Toggle, useBack } from '../components/ui';
import ScriptView, { Keywords } from '../components/ScriptView';
import Blind, { Aid, FillerBar } from '../components/Blind';
import BeforeAfter from '../components/BeforeAfter';
import ScriptEditor, { newScript } from '../components/ScriptEditor';
import { VoicePick } from '../components/VoicePick';
import { usePlayer } from '../components/usePlayer';
import { useData } from '../lib/store';
import { GOAL, sortScripts } from '../lib/plan';
import { addPractice } from '../lib/records';
import { isAbort } from '../lib/tts';
import { shortDate } from '../lib/dates';

export default function Scripts({ bus, onBus, onOpen, onRoutine }) {
  const { scripts, progress } = useData();
  const [id, setId] = useState(null);
  const [adding, setAdding] = useState(null);
  const list = sortScripts(scripts);
  if (id && scripts[id]) return <Detail key={id} bus={bus} onBus={onBus} script={scripts[id]} onOpen={onOpen} onBack={() => setId(null)} onRoutine={onRoutine} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2"><Btn v="chalk" icon="replay" onClick={() => onOpen('tape')}>되감기 암기</Btn><Btn icon="ear" onClick={() => onOpen('audio')}>연속 듣기</Btn><Btn onClick={() => onOpen('import')}>구글 문서 가져오기</Btn><Btn icon="plus" onClick={() => setAdding(newScript())}>유형 추가</Btn></div>
      {!list.length && <Note tone="info">스크립트가 없어요. 유형을 추가하거나 구글 문서에서 가져오세요.</Note>}
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => {
          const p = progress[s.id] || {};
          return (
            <li key={s.id}><button type="button" onClick={() => { setId(s.id); window.scrollTo(0, 0); }} className="flex h-full w-full flex-col rounded-2xl border border-line bg-white p-4 text-left active:bg-board-soft">
              <span className="text-sm font-semibold text-board-mid">유형 {s.no} · {s.category}</span>
              <span className="mt-0.5 flex-1 text-lg font-bold leading-snug">{s.title}</span>
              <span className="mb-1.5 mt-3 flex justify-between text-sm"><b className="tabular-nums">{p.count || 0}/{GOAL}회</b><span className="text-sub">{p.bestScore != null ? `최고 ${p.bestScore}점` : '점수 없음'} · {p.lastAt ? shortDate(p.lastAt) : '연습 전'}</span></span>
              <Bar value={p.count || 0} max={GOAL} label={`유형 ${s.no} 연습 횟수`} />
            </button></li>
          );
        })}
      </ul>
      {adding && <ScriptEditor isNew script={adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function Detail({ onOpen, bus, onBus, script, onBack, onRoutine }) {
  const { progress } = useData();
  const p = progress[script.id] || {};
  const [stage, setStage] = useState(1);
  const [edit, setEdit] = useState(false);
  const [rate, setRate] = useState(1);
  const [repeat, setRepeat] = useState(1);
  const [ko, setKo] = useState(true);
  const [hint, setHint] = useState(false);
  const [reps, setReps] = useState(0);
  const [ev, setEv] = useState(null);
  const [rec, setRec] = useState(false);
  const [err, setErr] = useState('');
  const [reset, setReset] = useState(0);
  const [tick, setTick] = useState(0);
  const player = usePlayer(script);
  useBack(onBack);
  const play = (f) => { setErr(''); f().catch((e) => !isAbort(e) && setErr(e.message)); };
  const change = (n) => { player.stop(); player.clear(); setEv(null); setReps(0); setErr(''); setStage(n); };
  const rep = () => { addPractice(script.id, { stage }); setReps(reps + 1); };

  const count = <Btn v="soft" icon="check" className="flex-1" onClick={rep}>{stage === 3 ? '끝까지 말했어요' : '1회 기록'}{reps > 0 && ` (+${reps})`}</Btn>;
  const listen = <Btn v="primary" icon={player.busy ? 'stop' : 'play'} className="flex-1" onClick={() => (player.busy ? player.stop() : play(() => player.all({ rate, repeat })))}>{player.busy ? '멈추기' : '전체 듣기'}</Btn>;
  const body = {
    1: { dock: true, left: <ScriptView script={script} showKo={ko} activeLine={player.active} onLine={(l) => play(() => player.line(l, { rate, repeat }))} />,
      right: <Card className="space-y-3 shadow-lg md:shadow-none">
        <div className="grid grid-cols-[3fr_2fr] gap-2"><Seg label="속도" value={rate} onChange={(v) => { player.stop(); setRate(v); }} options={[[0.8, '0.8x'], [1, '1.0x'], [1.2, '1.2x']]} /><Seg label="반복" value={repeat} onChange={(v) => { player.stop(); setRepeat(v); }} options={[[1, '1회'], [3, '3회']]} /></div>
        <div className="flex gap-2">{listen}{count}</div>
        <div className="hidden md:block"><VoicePick /></div>
        <div className="hidden md:block"><Toggle on={ko} onChange={setKo}>한글 해석 보기</Toggle></div>
        <p className="hidden text-sm text-sub md:block">문장을 누르면 그 문장만 들려줘요.</p>
      </Card> },
    2: { dock: true, left: <ScriptView key={reset} script={script} mode="blank" showKo={ko} />,
      right: <Card className="space-y-3 shadow-lg md:shadow-none"><p className="hidden leading-relaxed md:block">빈칸을 먼저 말한 뒤 눌러서 확인하세요.</p><div className="flex gap-2"><Btn icon="replay" className="flex-1" onClick={() => setReset(reset + 1)}>다시 가리기</Btn>{count}</div><div className="hidden md:block"><Toggle on={ko} onChange={setKo}>한글 해석 보기</Toggle></div></Card> },
    3: { dock: true, left: <><Keywords script={script} big /><Card className="py-1"><Toggle on={hint} onChange={setHint}>힌트: 전체 스크립트</Toggle></Card>{hint && <ScriptView script={script} />}<FillerBar /></>,
      right: <Card className="space-y-3 shadow-lg md:shadow-none"><p className="hidden leading-relaxed md:block">네 칸을 순서대로, 멈추지 말고 1분 동안 말하세요.</p><div className="flex">{count}</div></Card> },
    4: { rightFirst: true, left: <>{ev ? <ScriptView script={script} ev={ev} /> : <><Note tone="info">질문을 듣고 답하세요. 처음에는 스크립트를 보고 읽고, 익숙해지면 안 보고 말해 보세요. 평가를 받으면 단어별 채점이 나와요.</Note><div className="hidden md:block"><Aid script={script} /></div><FillerBar muted={rec} /></>}<BeforeAfter scriptId={script.id} refresh={tick} /></>,
      right: <Blind key={script.id} script={script} onRecordingChange={setRec} onRecorded={() => setTick((t) => t + 1)} onEvaluated={(r) => { setEv(r); setTick((t) => t + 1); }} /> },
  }[stage];
  if (stage === 4 && bus) { body.left = <Keywords script={script} />; body.right = <Card className="space-y-3"><p className="leading-relaxed">버스 모드에서는 녹음 대신 무음 훈련을 해요. 조용한 곳에서 버스 모드를 끄면 바로 녹음할 수 있어요.</p><Btn big v="chalk" icon="ear" className="w-full" onClick={onBus}>무음 훈련 하러 가기</Btn></Card>; }
  return (
    <div className="space-y-4">
      <header className="flex items-start gap-1">
        <IconBtn n="back" label="목록으로" className="-ml-2" onClick={onBack} />
        <div className="min-w-0 flex-1 pt-1"><h2 className="text-lg font-bold leading-snug">유형 {script.no}. {script.title}</h2><p className="text-sm text-sub">{p.count || 0}/{GOAL}회{p.bestScore != null && ` · 최고 ${p.bestScore}점`}</p></div>
        <IconBtn n="edit" label="스크립트 편집" onClick={() => setEdit(true)} /><IconBtn n="timer" label={bus ? '무음 훈련' : '이 유형으로 25분 루틴'} onClick={() => onRoutine([script.id])} />
      </header>
      <Btn v="chalk" icon="replay" className="w-full" disabled={rec} onClick={() => { player.stop(); onOpen({ tape: script.id }); }}>되감기 암기로 입에 붙이기</Btn>
      <Seg label="훈련 단계" value={stage} onChange={(n) => !rec && change(n)} options={[[1, '1 듣기'], [2, '2 빈칸'], [3, '3 키워드'], [4, '4 블라인드']]} />
      {err && <Note tone="bad">{err}</Note>}
      <Practice {...body} />
      {edit && <ScriptEditor script={script} onClose={() => setEdit(false)} onDeleted={onBack} />}
    </div>
  );
}
