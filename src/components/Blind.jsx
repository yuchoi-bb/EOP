import { useEffect, useRef, useState } from 'react';
import { Btn, Card, Icon, Note, Seg, Spinner } from './ui';
import ScriptView, { Keywords } from './ScriptView';
import { useRecorder } from './useRecorder';
import { useTask, useWakeLock } from '../lib/hooks';
import { isAbort, prefetch, speak } from '../lib/tts';
import { evaluateSpeech } from '../lib/coach';
import { addPractice, keepBest, keepFirst, saveEvaluation } from '../lib/records';
import { hasKey } from '../lib/gemini';
import { mmss } from '../lib/dates';
import { useSettings } from '../lib/store';
import { setDevice, useDevice } from '../lib/device';

export const MAX_REPLAY = 2;
const READ_LIMIT = 120; // 보고 읽을 때는 스크립트를 끝까지 읽을 수 있게 넉넉히 준다

// 4단계에서 볼 것: 'full' 스크립트 | 'kw' 키워드 | 'none' 안 보기. 고른 값은 이 기기에 기억한다.
export const useAid = () => useDevice().aid || 'none';
export function Aid({ script }) {
  const aid = useAid();
  if (aid === 'full') return <ScriptView script={script} showKo={false} />;
  return aid === 'kw' ? <Keywords script={script} /> : null;
}

// 질문 듣기: 처음 1번 + 다시 듣기 최대 2번, 자막은 기본 숨김
export function QuestionCard({ question, disabled, onPlay, onEnded, autoKey, label = 'Eva의 질문' }) {
  const { run, stop, busy } = useTask();
  const [plays, setPlays] = useState(0);
  const [sub, setSub] = useState(false);
  const [err, setErr] = useState('');
  const left = MAX_REPLAY + 1 - plays;
  const play = async () => {
    if (left <= 0) return;
    setErr('');
    setPlays((n) => n + 1);
    onPlay?.();
    try { await run(async (signal) => { await speak(question.en, { kind: 'eva', signal }); onEnded?.(); }); } catch (e) { if (!isAbort(e)) { setErr(e.message); setPlays((n) => n - 1); setSub(true); onEnded?.(); } }
  };
  const p = useRef(play);
  p.current = play;
  useEffect(() => { setPlays(0); setSub(false); setErr(''); prefetch(question.en, 'eva'); }, [question]);
  useEffect(() => { if (autoKey) { const t = setTimeout(() => p.current(), 50); return () => clearTimeout(t); } }, [autoKey]);
  return (
    <div className="rounded-2xl bg-board p-4 text-white">
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold">{label}</p>
        <button type="button" onClick={() => setSub(!sub)} aria-pressed={sub} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-chalk">{sub ? '자막 숨기기' : '자막 보기'}</button>
      </div>
      {sub && <div className="mb-3 space-y-1"><p lang="en" className="font-serif text-lg leading-snug">{question.en}</p><p className="text-sm text-white/80">{question.ko}</p></div>}
      <Btn v="chalk" className="w-full" icon={busy ? 'stop' : plays ? 'replay' : 'ear'} disabled={disabled || (!busy && left <= 0)} onClick={busy ? stop : play}>
        {busy ? '멈추기' : plays === 0 ? '질문 듣기' : left > 0 ? `다시 듣기 (${left}번 남음)` : '다시 듣기를 모두 썼어요'}
      </Btn>
      {err && <Note tone="bad" className="mt-2">{err}</Note>}
    </div>
  );
}

export function RecordPanel({ rec, limit, startLabel = '녹음 시작', disabled, canCancel, compact }) {
  // 스크립트를 보면서 녹음할 때는 글이 많이 보이게 한 줄로 줄인다
  if (compact) return (
    <div>
      <div className="flex items-center gap-2">
        <p className={`min-w-14 text-2xl font-bold tabular-nums ${rec.recording && rec.left <= 10 ? 'text-pen' : ''}`} role="timer">{mmss(rec.recording ? rec.left : limit)}</p>
        {rec.recording && <Btn aria-label="녹음 취소" className="whitespace-nowrap" onClick={rec.cancel}>취소</Btn>}
        <Btn big v={rec.recording ? 'pen' : 'primary'} icon={rec.recording ? 'stop' : 'mic'} aria-label={rec.recording ? '답변 끝내기' : undefined} className="flex-1 whitespace-nowrap" disabled={disabled || rec.state === 'opening'} onClick={rec.recording ? rec.stop : rec.start}>{rec.recording ? '끝내기' : rec.state === 'opening' ? '여는 중' : startLabel}</Btn>
      </div>
      {rec.error && <Note tone="bad" className="mt-3">{rec.error}</Note>}
    </div>
  );
  return (
    <div className="text-center">
      <p className={`text-5xl font-bold tabular-nums ${rec.recording && rec.left <= 10 ? 'text-pen' : ''}`} role="timer">{mmss(rec.recording ? rec.left : limit)}</p>
      <div className="mx-auto my-3 flex h-8 max-w-56 items-center justify-center gap-1" aria-hidden="true">
        {Array.from({ length: 15 }, (_, i) => <span key={i} className="w-1.5 rounded-full bg-board-mid" style={{ height: rec.recording ? `${Math.max(12, Math.min(100, rec.level * 130 * (1 - Math.abs(i - 7) / 11)))}%` : '12%' }} />)}
      </div>
      <Btn big v={rec.recording ? 'pen' : 'primary'} icon={rec.recording ? 'stop' : 'mic'} className="w-full" disabled={disabled || rec.state === 'opening'} onClick={rec.recording ? rec.stop : rec.start}>
        {rec.recording ? '답변 끝내기' : rec.state === 'opening' ? '마이크 여는 중' : startLabel}
      </Btn>
      {canCancel && rec.recording && <Btn className="mt-2 w-full" onClick={rec.cancel}>녹음 취소</Btn>}
      {rec.error && <Note tone="bad" className="mt-3 text-left">{rec.error}</Note>}
    </div>
  );
}

export function MyAudio({ blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return url ? <audio controls src={url} className="h-12 w-full" /> : null;
}

const LV = { IM1: 1, IM2: 2, IM3: 3, IH: 4 };
export function EvalResult({ ev, prev }) {
  const rows = [['발음', 'pronunciation_score'], ['유창성', 'fluency_score'], ['완성도', 'completeness_score']];
  const d = prev ? ev.overall_score - prev.overall_score : null;
  return (
    <Card data-testid="eval-result">
      <div className="flex items-center gap-4">
        <span className={`stamp stamp-in grid size-20 shrink-0 place-items-center text-2xl font-black ${LV[ev.estimated_level] >= 3 ? 'text-good' : 'text-pen'}`}>{ev.estimated_level}</span>
        <div><p className="text-sm text-sub">종합 점수</p><p className="text-4xl font-bold tabular-nums">{ev.overall_score}{d != null && <span className={`ml-2 text-lg ${d >= 0 ? 'text-good' : 'text-pen'}`}>{d >= 0 ? '+' : ''}{d}</span>}</p></div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {rows.map(([t, k]) => <div key={k} className="rounded-xl bg-paper py-2"><dt className="text-xs text-sub">{t}</dt><dd className="text-xl font-bold tabular-nums">{ev[k]}</dd></div>)}
      </dl>
      <p className="mt-4 border-l-4 border-chalk pl-3 font-semibold leading-relaxed">{ev.comment}</p>
      {!!ev.tips.length && <ul className="mt-4 space-y-3">{ev.tips.map((t, i) => <li key={i} className="leading-relaxed"><b lang="en" className="mr-2 font-serif text-pen">{t.word}</b><span className="text-[0.95rem]">{t.tip}</span></li>)}</ul>}
      {ev.transcript && <details className="mt-4 text-sm"><summary className="min-h-8 cursor-pointer font-semibold text-sub">AI가 들은 내 답변</summary><p lang="en" className="mt-1 font-serif text-base leading-relaxed">{ev.transcript}</p></details>}
      <p className="mt-3 text-xs text-sub">등급과 점수는 AI 추정치예요. 실제 시험 결과와 다를 수 있어요.</p>
    </Card>
  );
}

export const pickQuestion = (script, not) => {
  const qs = script.questions || [];
  const pool = qs.length > 1 ? qs.filter((q) => q !== not) : qs;
  return pool[Math.floor(Math.random() * pool.length)] || { en: `Tell me about ${script.title}.`, ko: `${script.title}에 대해 말해줘.` };
};

// 4단계 한 번: 질문 → 60초 녹음 → 다시 듣기 → AI 평가
// onEvaluated(ev), onRecorded() 로 부모(왼쪽 스크립트 채점 표시, 루틴 진행)에 알린다.
export default function Blind({ script, limit: base = 60, onEvaluated, onRecorded, prev, allowRetry = true, onRecordingChange }) {
  const { textModel } = useSettings();
  const aid = useAid();
  const limit = aid === 'full' ? READ_LIMIT : base;
  const [q, setQ] = useState(() => pickQuestion(script));
  const [take, setTake] = useState(null);
  const [ev, setEv] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const ctl = useRef(null);
  const isFirst = useRef(false);
  const rec = useRecorder({
    limit,
    onDone: async (t) => {
      setTake({ ...t, aid, limit });
      const counted = t.seconds >= 10 && !t.silent;
      if (counted) {
        addPractice(script.id, { stage: 4, read: aid === 'full' });
        isFirst.current = keepFirst(script.id, t.blob).catch(() => false);
      }
      onRecorded?.({ ...t, counted });
    },
  });
  useWakeLock(rec.recording);
  useEffect(() => { onRecordingChange?.(rec.recording); }, [rec.recording]);
  useEffect(() => () => ctl.current?.abort(), []);

  const evaluate = async () => {
    setErr(''); setLoading(true);
    ctl.current = new AbortController();
    try {
      const r = await evaluateSpeech({ blob: take.blob, script, question: q, seconds: take.seconds, limit: take.limit, model: textModel, signal: ctl.current.signal });
      setEv(r);
      saveEvaluation(script.id, r, take.aid === 'full' ? { read: true } : {});
      keepBest(script.id, take.blob, r.overall_score, await isFirst.current).catch(() => {});
      onEvaluated?.(r);
    } catch (e) { if (!isAbort(e)) setErr(e.message); }
    setLoading(false);
  };
  const again = (newQ) => { isFirst.current = false; setTake(null); setEv(null); setErr(''); onEvaluated?.(null); if (newQ) setQ(pickQuestion(script, q)); };

  return (
    <div className="space-y-4">
      <div className={aid !== 'none' && rec.recording ? 'hidden md:block' : ''}><QuestionCard question={q} disabled={rec.state !== 'idle'} /></div>
      {!take && <>
        {!rec.recording && <Card className="space-y-2">
          <p className="font-bold">무엇을 보면서 말할까요?</p>
          <Seg label="보면서 말하기" value={aid} onChange={(v) => rec.state === 'idle' && setDevice({ aid: v })} options={[['full', '스크립트'], ['kw', '키워드'], ['none', '안 보기']]} />
          {aid === 'full' && <p className="text-sm leading-relaxed text-sub">보고 읽어도 연습 1회로 세고 발음도 채점해요. 시간은 2분이에요.</p>}
        </Card>}
        {aid !== 'none' && <div className="md:hidden"><Aid script={script} /></div>}
        <Card className={aid !== 'none' ? 'sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 shadow-lg md:static md:shadow-none' : ''}><RecordPanel rec={rec} limit={limit} canCancel compact={aid !== 'none'} /></Card>
      </>}
      {take && !ev && (
        <Card className="space-y-3">
          <p className="font-bold">내 녹음 다시 듣기 <span className="font-normal text-sub">{mmss(take.seconds)}</span></p>
          <MyAudio blob={take.blob} />
          {take.silent && <Note>소리가 거의 잡히지 않았어요. 마이크를 확인하고 다시 녹음하세요. 연습 횟수에는 넣지 않았어요.</Note>}
          {!take.silent && take.seconds < 10 && <Note>10초보다 짧아서 연습 횟수에는 넣지 않았어요.</Note>}
          {loading ? <div className="flex items-center justify-between gap-2"><Spinner>선생님이 발음을 듣고 있어요</Spinner><Btn onClick={() => ctl.current?.abort()}>평가 취소</Btn></div> : <Btn big v="primary" className="w-full" disabled={!hasKey()} onClick={evaluate}>AI 발음 평가받기</Btn>}
          {!hasKey() && <Note>발음 평가에는 Gemini API Key가 필요해요. 설정에서 입력하세요.</Note>}
          {err && <Note tone="bad">{err}</Note>}
          <Btn className="w-full" icon="replay" disabled={loading} onClick={() => again(false)}>다시 녹음하기</Btn>
        </Card>
      )}
      {ev && <><EvalResult ev={ev} prev={prev} /><Card className="space-y-2"><MyAudio blob={take.blob} />{allowRetry && <div className="flex gap-2"><Btn className="flex-1" icon="replay" onClick={() => again(false)}>같은 질문</Btn><Btn v="soft" className="flex-1" onClick={() => again(true)}>다른 질문</Btn></div>}</Card></>}
    </div>
  );
}

const FILLERS = ['Well, let me think...', 'You know what?', 'Actually...', 'Hmm, what else?', 'So yeah...'];
export function FillerBar({ muted }) {
  const [open, setOpen] = useState(false);
  const { run } = useTask();
  return (
    <div className="rounded-2xl border border-line bg-white">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center justify-between px-4 font-semibold">말 막힐 때 필러 5개<Icon n="down" className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} /></button>
      {open && <div className="flex flex-wrap gap-2 px-4 pb-4">{FILLERS.map((f) => <button key={f} type="button" lang="en" onClick={() => !muted && run((signal) => speak(f, { signal })).catch(() => {})} className="min-h-11 rounded-full bg-chalk-soft px-4 font-serif font-semibold active:bg-chalk">{f}</button>)}</div>}
    </div>
  );
}
