import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, Btn, Card, IconBtn, Modal, Note, Seg } from './ui';
import { VoicePick } from './VoicePick';
import { quiet, useLockScreen } from './useLockScreen';
import { useTask, useWakeLock } from '../lib/hooks';
import { setDevice, useDevice } from '../lib/device';
import { put, useData, useSettings } from '../lib/store';
import { sortScripts, todayPlan } from '../lib/plan';
import { addPractice } from '../lib/records';
import { hint, memoKey, playPhrase, roughSec, tapeSteps } from '../lib/tape';
import { allLines } from '../lib/text';
import { isAbort, warm } from '../lib/tts';

// 되감기 암기 플레이어. 마이크를 쓰지 않아 버스에서도 쓸 수 있다.
export default function Tape({ onClose, scriptId }) {
  const data = useData();
  const { examDate, gender } = useSettings();
  const dev = useDevice();
  const opt = { reps: 5, rate: 1, way: 'after', ...dev.tape };
  const setOpt = (v) => setDevice({ tape: { ...opt, ...v } });
  const list = sortScripts(data.scripts);
  const [id, setId] = useState(() => scriptId || dev.tapeAt?.id || todayPlan({ ...data, examDate }).types[0] || list[0]?.id);
  const script = data.scripts[id] || list[0];
  const lines = useMemo(() => allLines(script), [script]);
  const steps = useMemo(() => tapeSteps(script, opt.reps), [script, opt.reps]);
  const memo = data.meta.memo?.ok || {};
  const ok = (i) => !!memo[memoKey(lines[i].raw)];
  const left = lines.filter((_, i) => !ok(i)).length;
  const firstOf = (i) => Math.max(0, steps.findIndex((s) => s.i === i));
  const [pos, setPos] = useState(() => {
    const at = dev.tapeAt?.id === script?.id ? dev.tapeAt.line : -1;
    const i = at >= 0 && at < lines.length ? at : Math.max(0, lines.findIndex((l) => !memo[memoKey(l.raw)]));
    return firstOf(i);
  });
  const [rep, setRep] = useState(1);
  const [say, setSay] = useState(0); // 말할 차례의 길이(초). 0이면 듣는 중
  const [reveal, setReveal] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const { run, stop, busy } = useTask();
  useWakeLock(!!busy);
  const s = steps[Math.min(pos, steps.length - 1)];
  const live = useRef({});
  live.current = { steps, opt };
  const began = useRef(0);
  const top = useRef(null);
  useEffect(() => { warm(lines.map((l) => [l.raw, 'script'])); }, [lines, gender]);
  useEffect(() => { if (s) setDevice({ tapeAt: { id: script.id, line: s.i } }); }, [script?.id, s?.i]);

  const start = async (from) => {
    setErr(''); setDone(false);
    hold();
    try {
      await run(async (signal) => {
        for (let p = from; p < live.current.steps.length; p++) {
          setPos(p);
          began.current = Date.now();
          for (let r = 1; r <= live.current.steps[p].reps; r++) {
            const x = live.current.steps[p];
            const { rate, way } = live.current.opt;
            const raw = lines[x.at ?? x.i].raw;
            setRep(r); setReveal(false);
            if (x.recall) { // 먼저 떠올려 말하고, 들으며 확인한다
              const t = roughSec(x.ph, x.from, x.to, rate) * 1.5 + 1;
              setSay(t); await quiet(t, signal);
              setReveal(true); setSay(0);
              await playPhrase(raw, x.ph, x.from, x.to, { rate, signal });
              await quiet(0.4, signal);
            } else {
              setSay(0);
              const t = await playPhrase(raw, x.ph, x.from, x.to, { rate, signal, lead: x.lead });
              if (way === 'after') { setSay(t * 1.15 + 0.3); await quiet(t * 1.15 + 0.3, signal); } else await quiet(0.12, signal);
            }
          }
        }
        addPractice(script.id, { stage: 'memo' });
        setDone(true); setPos(0);
      });
    } catch (e) { if (!isAbort(e)) setErr(e.message); }
  };
  const pause = () => { stop(); setSay(0); };
  // 되감기: 지금 구절을 처음부터. 막 시작했으면 그 앞 구절로
  const rewind = () => start(Date.now() - began.current < 1200 && busy && pos > 0 ? pos - 1 : pos);
  const skip = () => { const n = Math.min(steps.length - 1, pos + 1); if (busy) start(n); else { setPos(n); setRep(1); } };
  const toLine = (i) => { const n = firstOf(i); if (busy) start(n); else { setPos(n); setRep(1); setSay(0); } };
  const hold = useLockScreen({ busy: !!busy, title: script && `되감기 암기 · 유형 ${script.no}`, on: { play: () => start(pos), pause, prev: rewind, next: skip } });
  const mark = (i, v = !ok(i)) => put('meta', 'memo', { ok: { [memoKey(lines[i].raw)]: v } });
  const learned = () => {
    mark(s.i, true);
    const nx = lines.findIndex((_, i) => i > s.i && !ok(i));
    if (nx >= 0) toLine(nx); else pause();
  };
  const pick = (v) => { pause(); setId(v); setDone(false); setRep(1); const sc = data.scripts[v]; const ls = allLines(sc); const i = Math.max(0, ls.findIndex((l) => !memo[memoKey(l.raw)])); setPos(tapeSteps(sc, opt.reps).findIndex((x) => x.i === i)); };

  if (!s) return <Modal title="되감기 암기" onClose={onClose}><Note>스크립트가 없어요.</Note></Modal>;
  const show = reveal ? 'full' : s.show;
  return (
    <Modal title="되감기 암기" onClose={onClose}>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{list.map((x) => <button key={x.id} type="button" aria-pressed={x.id === script.id} onClick={() => pick(x.id)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${x.id === script.id ? 'bg-board text-white' : 'bg-board-soft text-board'}`}>유형 {x.no}</button>)}</div>
      <section ref={top} className="rounded-2xl bg-board p-4 text-white" aria-label="되감기 플레이어">
        <div className="flex items-center justify-between text-sm"><span className="text-white/80">{s.i + 1}/{lines.length}번째 문장</span><b className="text-chalk">{s.kind}{s.chain ? ` ${s.chain}/${s.of}` : ` ${Math.min(rep, s.reps)}/${s.reps}`}</b></div>
        <p lang="en" data-testid="tape-text" className="my-4 min-h-28 font-serif text-2xl leading-relaxed">{s.ph.map((t, k) => {
          const on = k >= s.from && k <= s.to;
          const look = (x) => (show === 'full' ? x : show === 'hint' ? hint(x) : '─'.repeat(Math.max(3, Math.round(x.length / 3))));
          const ws = t.split(' ');
          const n = k === s.from - 1 ? s.lead || 0 : 0; // 다음 구절이 물고 들어가는 끝 단어
          return <span key={k}>{ws.length > n && <span className={on ? 'rounded-md bg-white/15 box-decoration-clone px-1 font-bold' : 'opacity-40'}>{look(ws.slice(0, ws.length - n).join(' '))}</span>}{' '}{n > 0 && <span className="font-bold text-chalk underline decoration-2 underline-offset-4">{look(ws.slice(-n).join(' '))}{' '}</span>}</span>;
        })}</p>
        <div className="mb-3 min-h-9" role="status">
          <p className="mb-2 text-sm font-semibold">{done ? '끝까지 한 바퀴 돌았어요' : !busy ? '재생을 누르면 저절로 돌아가요' : say ? (s.recall ? '먼저 말해 보세요' : '따라 말하세요') : s.recall ? '들으며 확인하세요' : opt.way === 'with' ? '같이 말하세요' : '들으세요'}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">{busy && say > 0 && <div key={`${pos}-${rep}`} className="h-full origin-left rounded-full bg-chalk" style={{ animation: `drain ${say}s linear forwards` }} />}</div>
        </div>
        <div className="flex items-center gap-2">
          <Btn big v="chalk" icon="replay" className="flex-1 whitespace-nowrap" onClick={rewind}>되감기</Btn>
          <IconBtn n={busy ? 'pause' : 'play'} label={busy ? '일시정지' : '재생'} className="!size-14 bg-white/15" onClick={busy ? pause : () => start(pos)} />
          <IconBtn n="next" label="다음 구절" className="!size-14 bg-white/15" onClick={skip} />
        </div>
        <Btn className="mt-2 w-full" icon="check" onClick={learned}>이 문장 입에 붙었어요</Btn>
      </section>
      {err && <Note tone="bad" className="mt-3">{err}</Note>}
      <Card className="mt-3 space-y-3">
        <div><p className="mb-1 font-bold">구절마다 반복</p><Seg label="구절마다 반복" value={opt.reps} onChange={(v) => { const i = s.i; pause(); setOpt({ reps: v }); setRep(1); setPos(Math.max(0, tapeSteps(script, v).findIndex((x) => x.i === i))); }} options={[[3, '3번'], [5, '5번'], [10, '10번'], [20, '20번']]} /></div>
        <div><p className="mb-1 font-bold">말하는 방법</p><Seg label="말하는 방법" value={opt.way} onChange={(v) => setOpt({ way: v })} options={[['after', '듣고 따라'], ['with', '쉬지 않고 같이']]} /></div>
        <div><p className="mb-1 font-bold">속도</p><Seg label="속도" value={opt.rate} onChange={(v) => setOpt({ rate: v })} options={[[0.8, '0.8x'], [1, '1.0x'], [1.2, '1.2x']]} /></div>
        <VoicePick />
      </Card>
      <Card className="mt-3">
        <div className="mb-2 flex justify-between"><p className="font-bold">입에 붙은 문장</p><p className="font-bold tabular-nums">{lines.length - left}/{lines.length}</p></div>
        <Bar value={lines.length - left} max={lines.length} label="입에 붙은 문장" />
        <ul className="mt-3 divide-y divide-line">{lines.map((l, i) => <li key={l.line} className={`flex items-center gap-2 ${i === s.i ? 'bg-chalk-soft' : ''}`}><input type="checkbox" aria-label={`${i + 1}번째 문장 외움`} checked={ok(i)} onChange={() => mark(i)} className="m-2 size-6 shrink-0" /><button type="button" lang="en" onClick={() => { toLine(i); top.current?.scrollIntoView({ block: 'center' }); }} className="min-h-12 flex-1 py-2 text-left font-serif leading-snug">{l.text}</button></li>)}</ul>
      </Card>
    </Modal>
  );
}
