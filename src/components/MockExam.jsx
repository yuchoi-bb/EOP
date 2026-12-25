import { useEffect, useRef, useState } from 'react';
import { Btn, Card, ConfirmBtn, Modal, Note, Seg, Spinner, useBack } from './ui';
import { EvalResult, FillerBar, MyAudio, pickQuestion, QuestionCard, RecordPanel } from './Blind';
import { useRecorder } from './useRecorder';
import { chime, stopAll, useWakeLock } from '../lib/hooks';
import { sortScripts } from '../lib/plan';
import { useData, useSettings } from '../lib/store';
import { evaluateSpeech, mockReport } from '../lib/coach';
import { addPractice, completeDay, keepBest, keepFirst, saveEvaluation, touchDay } from '../lib/records';
import { hasKey } from '../lib/gemini';
import { mmss } from '../lib/dates';
import { shuffle } from '../lib/bus';

const TOTAL = 15 * 60;
const GAP = 5;
const PRESETS = [
  { id: 'random', title: '실전 모의고사', desc: '랜덤 5문제를 15분 안에 연속으로' },
  { id: 'marathon', title: '마라톤 3콤보', desc: '유형 4 → 5 → 8', nos: [4, 5, 8] },
  { id: 'gear', title: '운동·장비 3콤보', desc: '유형 1 → 3 → 7', nos: [1, 3, 7] },
];

export default function MockExam({ onClose }) {
  const { scripts } = useData();
  const list = sortScripts(scripts);
  const [preset, setPreset] = useState('random');
  const [limit, setLimit] = useState(120);
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState(null);
  const find = (p) => p.nos?.map((n) => list.find((s) => s.no === n)).filter(Boolean);
  const ready = (p) => (p.nos ? find(p).length === p.nos.length : list.length > 0);
  const start = () => {
    const p = PRESETS.find((x) => x.id === preset);
    const picked = p.nos ? find(p) : shuffle(list).slice(0, 5);
    setQuiz(picked.map((script) => ({ script, question: pickQuestion(script) })));
  };
  if (answers) return <Report items={answers} limit={limit} onClose={onClose} />;
  if (quiz) return <Run quiz={quiz} limit={limit} onQuit={onClose} onDone={setAnswers} />;
  return (
    <Modal title="모의고사" onClose={onClose} footer={<Btn big v="primary" className="flex-1" disabled={!ready(PRESETS.find((x) => x.id === preset))} onClick={start}>시험 시작하기</Btn>}>
      <div className="space-y-4">
        <div className="space-y-2">{PRESETS.map((p) => (
          <button key={p.id} type="button" aria-pressed={preset === p.id} disabled={!ready(p)} onClick={() => setPreset(p.id)} className={`w-full rounded-2xl border-2 p-4 text-left disabled:opacity-50 ${preset === p.id ? 'border-board bg-board-soft' : 'border-line bg-white'}`}>
            <b className="block text-lg">{p.title}</b><span className="text-sub">{p.desc}{!ready(p) && ' (해당 유형이 없어요)'}</span></button>))}</div>
        <Card><p className="mb-2 font-semibold">문제당 답변 시간</p><Seg label="답변 시간" value={limit} onChange={setLimit} options={[[60, '1분'], [90, '1분 30초'], [120, '2분']]} /></Card>
        <p className="text-sm leading-relaxed text-sub">질문이 끝나면 {GAP}초 뒤 자동으로 녹음이 시작돼요. 그 사이에 질문을 최대 2번 다시 들을 수 있어요. 채점은 마지막에 한꺼번에 해요.</p>
        {!hasKey() && <Note>Gemini API Key가 없으면 녹음은 되지만 채점과 리포트를 받을 수 없어요.</Note>}
      </div>
    </Modal>
  );
}

function Run({ quiz, limit, onQuit, onDone }) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState('question'); // question | gap | answer
  const [gap, setGap] = useState(GAP);
  const [total, setTotal] = useState(0);
  const [quit, setQuit] = useState(false);
  const t0 = useRef(Date.now());
  const out = useRef([]);
  useWakeLock(true);
  useBack(() => setQuit(true));
  useEffect(() => { const t = setInterval(() => setTotal((Date.now() - t0.current) / 1000), 500); return () => clearInterval(t); }, []);
  const rec = useRecorder({
    limit,
    onDone: (t) => {
      const cur = quiz[i];
      const ok = t.seconds >= 10 && !t.silent;
      if (ok) addPractice(cur.script.id, { stage: 4 });
      out.current.push({ ...cur, ...t, ok, isFirst: ok ? keepFirst(cur.script.id, t.blob).catch(() => false) : false });
      if (i + 1 >= quiz.length || Date.now() - t0.current >= TOTAL * 1000) {
        if (out.current.some((x) => x.ok)) completeDay('mock');
        onDone(out.current);
      } else { setI(i + 1); setPhase('question'); }
    },
  });
  const answer = () => { stopAll(); setPhase('answer'); chime(); setTimeout(() => rec.start(), 350); };
  const ans = useRef(answer);
  ans.current = answer;
  useEffect(() => {
    if (phase !== 'gap') return;
    const end = Date.now() + GAP * 1000;
    setGap(GAP);
    const t = setInterval(() => { const l = (end - Date.now()) / 1000; setGap(Math.max(0, l)); if (l <= 0) { clearInterval(t); ans.current(); } }, 100);
    return () => clearInterval(t);
  }, [phase]);
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-paper">
      <div className="mx-auto flex min-h-full max-w-5xl flex-col p-4 md:p-8">
        <header className="mb-4 flex items-center justify-between gap-3">
          <p className="text-lg font-bold">문제 {i + 1} / {quiz.length}</p>
          <p className={`font-semibold tabular-nums ${total > TOTAL ? 'text-pen' : 'text-sub'}`}>{mmss(total)} / 15:00</p>
          <ConfirmBtn ask="기록 버리고 끝내기" onConfirm={onQuit}>그만두기</ConfirmBtn>
        </header>
        <div className="mb-4 flex gap-1.5" aria-hidden="true">{quiz.map((_, k) => <span key={k} className={`h-2 flex-1 rounded-full ${k < i ? 'bg-board-mid' : k === i ? 'bg-chalk' : 'bg-line'}`} />)}</div>
        {quit && <Note className="mb-4">시험을 끝내려면 위의 그만두기를 두 번 누르세요.</Note>}
        <div className="grid flex-1 content-start gap-4 md:grid-cols-2">
          <div className="space-y-4">
            <QuestionCard key={i} question={quiz[i].question} autoKey={i + 1} disabled={phase === 'answer'} onPlay={() => setPhase('question')} onEnded={() => setPhase('gap')} />
            <FillerBar muted={phase === 'answer'} />
          </div>
          <Card className="self-start">
            {phase === 'answer' ? <RecordPanel rec={rec} limit={limit} startLabel="다시 녹음 시작" /> : (
              <div className="py-4 text-center">
                <p className="text-5xl font-bold tabular-nums">{phase === 'gap' ? Math.ceil(gap) : '···'}</p>
                <p className="my-3 text-sub">{phase === 'gap' ? '곧 녹음이 시작돼요' : 'Eva의 질문을 들으세요'}</p>
                <Btn big v="primary" icon="mic" className="w-full" onClick={answer}>바로 답변하기</Btn>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Report({ items, limit, onClose }) {
  const { textModel } = useSettings();
  const [rows, setRows] = useState(items);
  const [busy, setBusy] = useState('');
  const [report, setReport] = useState(null);
  const ran = useRef(false);
  const alive = useRef(true);
  const grade = async () => {
    let cur = [...rows];
    for (let i = 0; i < cur.length; i++) {
      if (cur[i].result) continue;
      if (!cur[i].ok) { cur[i] = { ...cur[i], error: '답변이 너무 짧거나 소리가 없어서 채점하지 않았어요.' }; continue; }
      if (!alive.current) return;
      setBusy(`${i + 1}번 답변을 채점하고 있어요 (${i + 1}/${cur.length})`);
      try {
        const x = cur[i];
        const result = await evaluateSpeech({ blob: x.blob, script: x.script, question: x.question, seconds: x.seconds, limit, model: textModel });
        saveEvaluation(x.script.id, result, { mock: true });
        keepBest(x.script.id, x.blob, result.overall_score, await x.isFirst).catch(() => {});
        cur[i] = { ...x, result, error: '' };
      } catch (e) { cur[i] = { ...cur[i], error: e.message }; }
      if (alive.current) setRows([...cur]);
    }
    if (!alive.current) return;
    setRows([...cur]);
    const ok = cur.filter((x) => x.result);
    if (ok.length) {
      setBusy('종합 리포트를 쓰고 있어요');
      const r = await mockReport(cur, textModel);
      touchDay({ mockLevel: r.level, mockAvg: Math.round(ok.reduce((a, x) => a + x.result.overall_score, 0) / ok.length) });
      if (alive.current) setReport(r);
    }
    if (alive.current) setBusy('');
  };
  useEffect(() => { alive.current = true; if (!ran.current && hasKey()) { ran.current = true; grade(); } return () => { alive.current = false; }; }, []);
  const failed = rows.some((x) => x.ok && !x.result && x.error);
  return (
    <Modal wide title="모의고사 결과" onClose={onClose}>
      <div className="space-y-4">
        {busy && <Spinner>{busy}</Spinner>}
        {!hasKey() && <Note>API Key가 없어서 채점하지 못했어요. 아래에서 내 답변을 다시 들어 보세요.</Note>}
        {report && <Card data-testid="mock-report"><div className="flex items-center gap-4"><span className="stamp stamp-in grid size-20 shrink-0 place-items-center text-2xl font-black text-pen">{report.level}</span><p className="text-lg font-semibold leading-relaxed">{report.summary}</p></div>
          {!!report.strengths?.length && <><p className="mt-4 font-bold text-good">잘한 점</p><ul className="ml-5 list-disc leading-relaxed">{report.strengths.map((x) => <li key={x}>{x}</li>)}</ul></>}
          {!!report.fixes?.length && <><p className="mt-3 font-bold text-pen">고칠 점</p><ul className="ml-5 list-disc leading-relaxed">{report.fixes.map((x) => <li key={x}>{x}</li>)}</ul></>}</Card>}
        {failed && !busy && <Btn v="primary" className="w-full" onClick={grade}>실패한 답변 다시 채점하기</Btn>}
        {rows.map((x, i) => (
          <details key={i} className="rounded-2xl border border-line bg-white p-4">
            <summary className="cursor-pointer font-bold">{i + 1}. 유형 {x.script.no} {x.script.category}<span className="ml-2 font-semibold text-board-mid">{x.result ? `${x.result.estimated_level} · ${x.result.overall_score}점` : ''}</span></summary>
            <div className="mt-3 space-y-3"><p lang="en" className="font-serif">{x.question.en}</p><MyAudio blob={x.blob} />{x.result && <EvalResult ev={x.result} />}</div>
            {x.error && <Note tone="bad" className="mt-2">{x.error}</Note>}
          </details>
        ))}
      </div>
    </Modal>
  );
}
