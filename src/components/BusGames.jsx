// 버스 모드(무음) 훈련 4종. 마이크를 쓰지 않고, 조작 버튼은 모두 화면 아래 엄지 영역에 둔다.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, Btn, Card, IconBtn, Modal, Note, Seg } from './ui';
import { quiet, useLockScreen } from './useLockScreen';
import { useTask, useWakeLock } from '../lib/hooks';
import { isAbort, prefetch, speak } from '../lib/tts';
import { allCards, chunkSentence, makeCards, pairLines, scramble, shuffle } from '../lib/bus';
import { completeBus, markCard } from '../lib/records';
import { sortScripts } from '../lib/plan';
import { useData } from '../lib/store';

const buzz = () => navigator.vibrate?.([90, 50, 90]);
const SILENT = 3.5;
const Done = ({ children, onAgain, onClose }) => (
  <div className="py-8 text-center" data-testid="bus-done"><span className="stamp stamp-in mx-auto grid size-28 place-items-center text-xl font-black text-pen">무음<br />완료</span>
    <div className="mt-6 leading-relaxed">{children}</div>
    <p className="mt-2 text-sm text-sub">오늘 출석에 반영했어요. 저녁에 녹음 한 번이면 완전 출석이에요.</p>
    <div className="mt-6 flex gap-2"><Btn big className="flex-1" onClick={onAgain}>한 번 더</Btn><Btn big v="primary" className="flex-1" onClick={onClose}>다른 훈련</Btn></div></div>
);

// 1) 영어 한 문장 → 3.5초 무음(속으로 따라 말하기) → 다음 문장
export function SilentShadow({ script, onClose }) {
  const lines = useMemo(() => pairLines(script), [script]);
  const { run, stop, busy } = useTask();
  const [pos, setPos] = useState(0);
  const [say, setSay] = useState(false);
  const [rate, setRate] = useState(1);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const heard = useRef(new Set());
  const rateRef = useRef(rate);
  rateRef.current = rate;
  useWakeLock(!!busy);
  const start = async (from = pos) => {
    setErr(''); setDone(false); hold();
    try {
      const end = await run(async (signal) => {
        for (let i = from; i < lines.length; i++) {
          setPos(i); setSay(false);
          if (lines[i + 1]) prefetch(lines[i + 1].raw);
          await speak(lines[i].raw, { rate: rateRef.current, signal });
          setSay(true);
          await quiet(SILENT, signal);
          heard.current.add(i);
        }
        return true;
      });
      if (end) {
        // 건너뛰지 않고 대부분 들었을 때만 한 세트로 센다
        const full = heard.current.size >= lines.length * 0.8;
        heard.current = new Set();
        setPos(0);
        if (full) { completeBus('shadow', { scriptId: script.id }); setDone(true); }
      }
    } catch (e) { if (!isAbort(e)) setErr(e.message); }
    setSay(false);
  };
  const move = (d) => { const p = Math.max(0, Math.min(lines.length - 1, pos + d)); setPos(p); setSay(false); if (busy) start(p); };
  const hold = useLockScreen({ busy: !!busy, title: `무음 쉐도잉 · 유형 ${script.no}`, on: { play: () => start(), pause: stop, prev: () => move(-1), next: () => move(1) } });
  const l = lines[pos];
  return (
    <Modal title="무음 쉐도잉" onClose={onClose} footer={!done && (
      <div className="flex flex-1 items-center justify-between px-2">
        <IconBtn n="prev" label="이전 문장" className="!size-14" onClick={() => move(-1)} />
        <Btn big v="primary" icon={busy ? 'pause' : 'play'} className="mx-3 flex-1" onClick={() => (busy ? stop() : start())}>{busy ? '일시정지' : pos ? '이어서 하기' : '시작하기'}</Btn>
        <IconBtn n="next" label="다음 문장" className="!size-14" onClick={() => move(1)} />
      </div>)}>
      {done ? <Done onAgain={() => start(0)} onClose={onClose}><p className="font-bold">유형 {script.no}을 속으로 끝까지 따라 했어요.</p></Done> : (
        <div className="space-y-4">
          <Bar value={pos + 1} max={lines.length} label="문장 진행" />
          <div className="flex min-h-64 flex-col justify-center rounded-2xl bg-board p-5 text-white">
            <p className="mb-3 text-sm font-semibold text-chalk" role="status">{!busy ? `${pos + 1}/${lines.length}문장` : say ? '속으로 따라 말하세요' : '들으세요'}</p>
            <p lang="en" className="font-serif text-2xl leading-snug">{l.text}</p>
            <p className="mt-3 text-white/80">{l.ko}</p>
            <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/20" data-testid="silent-bar">{say && busy && <div key={pos} className="drain h-full rounded-full bg-chalk" style={{ animationDuration: `${SILENT}s` }} />}</div>
          </div>
          <Seg label="속도" value={rate} onChange={setRate} options={[[0.8, '0.8x'], [1, '1.0x'], [1.2, '1.2x']]} />
          <p className="text-sm text-sub">이어폰을 꽂고 시작하세요. 문장이 끝나면 {SILENT}초 동안 조용해져요.</p>
          {err && <Note tone="bad">{err}</Note>}
        </div>
      )}
    </Modal>
  );
}

// 2) 의미 덩어리를 순서대로 탭해 문장 완성
export function ChunkQuiz({ script, onClose }) {
  const make = () => pairLines(script).map((l) => ({ ...l, chunks: chunkSentence(l.text) })).filter((x) => x.chunks).map((x) => ({ ...x, opts: scramble(x.chunks) }));
  const [qs, setQs] = useState(make);
  const [i, setI] = useState(0);
  const [used, setUsed] = useState([]);
  const [bad, setBad] = useState(null);
  const [miss, setMiss] = useState([]);
  const [done, setDone] = useState(false);
  const { run } = useTask();
  const q = qs[i];
  if (!q) return <Modal title="문장 조립 퀴즈" onClose={onClose}><Note>덩어리로 나눌 만큼 긴 문장이 없어요. 다른 유형을 고르세요.</Note></Modal>;
  const full = used.length === q.chunks.length;
  const tap = (o) => {
    if (full || used.includes(o.i)) return;
    if (o.text === q.chunks[used.length]) {
      const next = [...used, o.i];
      setUsed(next); setBad(null);
      if (next.length === q.chunks.length) run((signal) => speak(q.raw, { signal })).catch(() => {});
    } else {
      buzz();
      setBad({ i: o.i, k: Date.now() });
      if (!miss.includes(i)) setMiss([...miss, i]);
    }
  };
  const next = () => {
    if (i + 1 < qs.length) { setI(i + 1); setUsed([]); setBad(null); return; }
    completeBus('chunk', { scriptId: script.id, ok: qs.length - miss.length, n: qs.length });
    setDone(true);
  };
  const again = () => { setQs(make()); setI(0); setUsed([]); setMiss([]); setDone(false); };
  return (
    <Modal title="문장 조립 퀴즈" onClose={onClose} footer={!done && (
      <div className="flex-1">
        <div className="flex min-h-52 flex-wrap content-end gap-2" data-testid="chunks">
          {!full && q.opts.map((o) => <button key={o.i + (bad?.i === o.i ? `-${bad.k}` : '')} type="button" lang="en" disabled={used.includes(o.i)} onClick={() => tap(o)}
            className={`min-h-14 rounded-xl border-2 px-4 font-serif text-lg font-semibold ${used.includes(o.i) ? 'invisible' : bad?.i === o.i ? 'shake border-pen bg-pen-soft text-pen' : 'border-line bg-paper active:bg-chalk-soft'}`}>{o.text}</button>)}
          {full && <Btn big v="primary" className="w-full" onClick={next}>{i + 1 < qs.length ? '다음 문장' : '결과 보기'}</Btn>}
        </div>
      </div>)}>
      {done ? <Done onAgain={again} onClose={onClose}><p className="font-bold">{qs.length}문장 중 {qs.length - miss.length}문장을 한 번에 맞혔어요.</p></Done> : (
        <div className="space-y-4">
          <div className="flex items-center gap-3"><div className="flex-1"><Bar value={i} max={qs.length} label="퀴즈 진행" /></div><span className="text-sm tabular-nums text-sub">{i + 1}/{qs.length}</span></div>
          <p className="text-lg font-semibold leading-relaxed">{q.ko}</p>
          <div className={`min-h-32 rounded-2xl border-2 p-4 ${full ? 'border-good bg-good-soft' : 'border-dashed border-line bg-white'}`} aria-live="polite">
            <p lang="en" className="font-serif text-xl leading-relaxed">{q.chunks.map((c, k) => <span key={k} className={k < used.length ? '' : 'text-transparent'}><span className={k < used.length ? '' : 'mr-1 inline-block w-14 border-b-2 border-line'}>{k < used.length ? c : ' '}</span>{' '}</span>)}</p>
          </div>
          <p className="min-h-6 text-sm font-semibold text-pen" role="status">{bad && !full ? '순서가 아니에요. 다른 덩어리를 골라 보세요.' : ''}</p>
        </div>
      )}
    </Modal>
  );
}

// 3) 앞면 한글/키워드 → 탭하면 영어. 헷갈린 카드만 다시 낸다.
export function Flashcards({ script, onClose }) {
  const { scripts, meta } = useData();
  const hard = meta.flash?.hard || {};
  const hardCards = allCards(sortScripts(scripts)).filter((c) => hard[c.id]);
  const [kind, setKind] = useState('ko');
  const deal = (k) => shuffle(k === 'hard' ? hardCards : makeCards(script, k));
  const [deck, setDeck] = useState(() => deal('ko'));
  const [round, setRound] = useState(1);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [again, setAgain] = useState([]);
  const [end, setEnd] = useState(null);
  const { run, stop } = useTask();
  const c = deck[i];
  const reset = (k) => { stop(); setKind(k); setDeck(deal(k)); setRound(1); setI(0); setFlip(false); setAgain([]); setEnd(null); };
  const answer = (known) => {
    stop();
    if (!!hard[c.id] !== !known) markCard(c.id, !known);
    const wrong = known ? again : [...again, c];
    setAgain(wrong); setFlip(false);
    if (i + 1 < deck.length) return setI(i + 1);
    // 첫 바퀴를 끝까지 돌면 한 세트로 기록한다
    if (round === 1) completeBus('flash', { scriptId: kind === 'hard' ? undefined : script.id, ok: deck.length - wrong.length, n: deck.length });
    setEnd({ total: deck.length, wrong });
  };
  const retry = () => { setDeck(shuffle(end.wrong)); setRound(round + 1); setI(0); setAgain([]); setEnd(null); };
  return (
    <Modal title="플래시카드" onClose={onClose} footer={c && !end && (flip
      ? <><Btn big v="line" className="flex-1 !border-pen !text-pen" onClick={() => answer(false)}>헷갈려요</Btn><Btn big v="primary" className="flex-1" onClick={() => answer(true)}>알아요</Btn></>
      : <Btn big v="soft" className="flex-1" onClick={() => setFlip(true)}>영어로 떠올린 뒤 뒤집기</Btn>)}>
      <div className="space-y-4">
        <Seg label="카드 종류" value={kind} onChange={reset} options={[['ko', '한글 문장'], ['kw', '4칸 키워드'], ['hard', `헷갈린 카드 ${hardCards.length}`]]} />
        {!c ? <Note tone="info">{kind === 'hard' ? '헷갈린 카드가 없어요. 다른 카드로 시작해 보세요.' : '카드로 만들 문장이 없어요.'}</Note>
          : end ? (end.wrong.length ? (
            <Card className="py-8 text-center"><p className="text-lg font-bold">{end.total}장 중 {end.wrong.length}장이 헷갈렸어요.</p><p className="mb-5 mt-1 text-sub">그 카드만 모아서 다시 볼게요.</p><Btn big v="primary" className="w-full" onClick={retry}>헷갈린 {end.wrong.length}장 다시 풀기</Btn></Card>
          ) : <Done onAgain={() => reset(kind === 'hard' && !hardCards.length ? 'ko' : kind)} onClose={onClose}><p className="font-bold">{round > 1 ? `${round}바퀴 만에 전부 외웠어요.` : `${end.total}장을 모두 알고 있어요.`}</p></Done>)
            : <>
              <div className="flex justify-between text-sm text-sub"><span>유형 {c.no}{round > 1 && ` · 재출제 ${round - 1}회차`}</span><span className="tabular-nums">{i + 1}/{deck.length}</span></div>
              <button type="button" onClick={() => setFlip(!flip)} aria-label={flip ? '카드 앞면 보기' : '카드 뒤집기'} className={`flex min-h-72 w-full flex-col items-center justify-center gap-4 rounded-2xl border-2 p-6 text-center ${flip ? 'border-board bg-board text-white' : 'border-line bg-white'}`}>
                {flip ? <><span lang="en" className="font-serif text-2xl leading-snug">{c.back}</span><span className="text-sm text-white/80">{c.front}</span></> : <span className="text-2xl font-bold leading-relaxed">{c.front}</span>}
              </button>
              {flip && <Btn icon="ear" className="w-full" onClick={() => run((signal) => speak(c.back, { signal })).catch(() => {})}>이어폰으로 듣기</Btn>}
            </>}
      </div>
    </Modal>
  );
}

// 4) 질문을 듣고 3초 안에 유형 고르기
const ROUNDS = 10;
const LIMIT = 3000;
export function MatchQuiz({ onClose }) {
  const { scripts } = useData();
  const list = sortScripts(scripts);
  const make = () => {
    const all = list.flatMap((s) => (s.questions || []).map((q) => ({ s, q })));
    return shuffle(all).slice(0, ROUNDS);
  };
  const [qs, setQs] = useState(make);
  const [i, setI] = useState(-1);
  const [phase, setPhase] = useState('ready'); // ready | listen | count | shown
  const [pick, setPick] = useState(null);
  const [log, setLog] = useState([]);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const { run, stop } = useTask();
  const t0 = useRef(0);
  const st = useRef({});
  const q = qs[i];
  st.current = { phase, q };
  const settle = (s) => {
    if (!['listen', 'count'].includes(st.current.phase)) return;
    const ok = s?.id === q.s.id;
    const ms = st.current.phase === 'listen' ? 0 : Date.now() - t0.current;
    st.current.phase = 'shown';
    stop();
    if (!ok) buzz();
    setPick(s || 'timeout');
    setLog((l) => [...l, { ok, ms: Math.min(ms, LIMIT), id: q.s.id }]);
    setPhase('shown');
  };
  const latest = useRef(settle);
  latest.current = settle;
  const ask = async (n) => {
    setI(n); setPick(null); setErr(''); setPhase('listen');
    if (qs[n + 1]) prefetch(qs[n + 1].q.en, 'eva');
    try { if (await run(async (signal) => { await speak(qs[n].q.en, { kind: 'eva', signal }); return true; })) { t0.current = Date.now(); setPhase('count'); } } catch (e) { if (!isAbort(e)) { setErr(e.message); setPhase('ready'); setI(n - 1); } }
  };
  useEffect(() => {
    if (phase !== 'count') return;
    const t = setTimeout(() => latest.current(null), LIMIT);
    return () => clearTimeout(t);
  }, [phase, i]);
  const next = () => {
    if (i + 1 < qs.length) return ask(i + 1);
    completeBus('match', { ok: log.filter((x) => x.ok).length, n: log.length, miss: log.filter((x) => !x.ok).map((x) => x.id) });
    setDone(true);
  };
  const again = () => { setQs(make()); setI(-1); setLog([]); setPhase('ready'); setDone(false); };
  const good = log.filter((x) => x.ok);
  const wrongNos = [...new Set(log.filter((x) => !x.ok).map((x) => scripts[x.id]?.no))];
  const live = phase === 'listen' || phase === 'count';
  return (
    <Modal title="3초 매칭 퀴즈" onClose={onClose} footer={!done && !!qs.length && (
      <div className="flex-1 space-y-2">
        {phase !== 'ready' && <div className="grid grid-cols-2 gap-2">{list.map((s) => {
          const right = phase === 'shown' && s.id === q.s.id;
          const wrong = phase === 'shown' && pick?.id === s.id && !right;
          return <button key={s.id} type="button" disabled={!live} onClick={() => settle(s)} className={`min-h-14 rounded-xl border-2 px-3 text-left font-semibold leading-tight ${right ? 'border-good bg-good-soft text-good' : wrong ? 'shake border-pen bg-pen-soft text-pen' : 'border-line bg-paper active:bg-chalk-soft'}`}><b className="mr-1.5 tabular-nums">{s.no}</b>{s.category || s.title}</button>;
        })}</div>}
        {phase === 'ready' && <Btn big v="primary" icon="ear" className="w-full" onClick={() => ask(Math.max(0, i + 1))}>첫 질문 듣기</Btn>}
        {phase === 'shown' && <Btn big v="primary" className="w-full" onClick={next}>{i + 1 < qs.length ? '다음 질문' : '결과 보기'}</Btn>}
      </div>)}>
      {!qs.length ? <Note>기출 질문이 없어요. 스크립트 편집에서 질문을 추가하세요.</Note>
        : done ? <Done onAgain={again} onClose={onClose}><p className="font-bold">{log.length}문제 중 {good.length}문제 정답</p>{!!good.length && <p>질문이 끝난 뒤 평균 {(good.reduce((a, x) => a + x.ms, 0) / good.length / 1000).toFixed(1)}초 만에 골랐어요.</p>}{!!wrongNos.length && <p>헷갈린 유형: {wrongNos.join(', ')}</p>}</Done>
          : phase === 'ready' ? <div className="space-y-3 py-4 leading-relaxed"><p className="text-lg font-bold">이어폰으로 Eva의 질문을 듣고, 어느 유형으로 답할지 고르세요.</p><p className="text-sub">질문이 끝나면 3초가 주어져요. 듣는 도중에 먼저 골라도 돼요. 모두 {qs.length}문제예요.</p>{err && <Note tone="bad">{err}</Note>}</div>
            : <div className="space-y-4">
              <div className="flex items-center gap-3"><div className="flex-1"><Bar value={i + 1} max={qs.length} label="퀴즈 진행" /></div><span className="text-sm tabular-nums text-sub">{i + 1}/{qs.length}</span></div>
              <div className="flex min-h-40 flex-col justify-center rounded-2xl bg-board p-5 text-white" aria-live="polite">
                {phase === 'shown' ? <><p className={`mb-2 text-lg font-bold ${log.at(-1)?.ok ? 'text-chalk' : ''}`}>{log.at(-1)?.ok ? '정답!' : pick === 'timeout' ? `시간 초과. 정답은 유형 ${q.s.no}` : `정답은 유형 ${q.s.no}`}</p><p lang="en" className="font-serif leading-snug">{q.q.en}</p><p className="mt-1 text-sm text-white/80">{q.q.ko}</p></>
                  : <p className="text-center text-2xl font-bold">{phase === 'listen' ? '질문을 들으세요' : '지금 고르세요'}</p>}
                {live && <div className="mt-5 h-3 overflow-hidden rounded-full bg-white/20">{phase === 'count' && <div key={i} className="drain h-full rounded-full bg-chalk" style={{ animationDuration: `${LIMIT}ms` }} />}</div>}
              </div>
            </div>}
    </Modal>
  );
}
