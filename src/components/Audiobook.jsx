import { useEffect, useRef, useState } from 'react';
import { Btn, Card, IconBtn, Modal, Note } from './ui';
import { useTask } from '../lib/hooks';
import { fetchSpeech, isAbort, isCached, prefetch, speak, warm } from '../lib/tts';
import { quiet, useLockScreen } from './useLockScreen';
import { hasKey } from '../lib/gemini';
import { useData, useSettings } from '../lib/store';
import { VoicePick } from './VoicePick';
import { sortScripts } from '../lib/plan';
import { layoutScript } from '../lib/text';

// 문단마다 [영어 0.9x → 한글 → 영어 1.0x]
export default function Audiobook({ onClose }) {
  const { scripts } = useData();
  const { gender } = useSettings();
  const list = sortScripts(scripts);
  const [off, setOff] = useState({});
  const items = list.filter((s) => !off[s.id]).flatMap((s) => layoutScript(s).map((b) => ({ s, ...b })));
  const [pos, setPos] = useState(0);
  const [part, setPart] = useState(0);
  const [loop, setLoop] = useState(true);
  const [err, setErr] = useState('');
  const [dl, setDl] = useState(null);
  const { run, stop, busy } = useTask();
  const dlCtl = useRef(false);
  const cur = items[Math.min(pos, items.length - 1)];
  const live = useRef({});
  live.current = { items, loop };

  useEffect(() => { if (!hasKey()) warm(items.flatMap((b) => [...b.lines.map((l) => [l.raw, 'script']), [b.ko || '', 'ko']])); }, [gender]);
  useEffect(() => () => { dlCtl.current = true; }, []);

  const start = async (from = pos) => {
    setErr('');
    hold();
    try {
      await run(async (signal) => {
        const gap = (s) => quiet(s, signal);
        for (let i = from; ; i++) {
          const { items: it, loop: lp } = live.current;
          if (i >= it.length) { if (!lp || !it.length) { setPos(0); break; } i = 0; }
          const b = it[i];
          setPos(i);
          const nx = it[(i + 1) % it.length];
          prefetch(b.ko, 'ko');
          const en = async (rate) => { for (const l of b.lines) await speak(l.raw, { rate, signal }); };
          setPart(0); await en(0.9); await gap(0.5);
          prefetch(nx.lines[0].raw);
          setPart(1); if (b.ko) await speak(b.ko, { kind: 'ko', signal }); await gap(0.4);
          setPart(2); await en(1); await gap(1);
        }
      });
    } catch (e) { if (!isAbort(e)) setErr(e.message); }
  };
  const pause = () => { stop(); };
  const move = (d) => { const n = items.length; if (!n) return; const p = (pos + d + n) % n; setPos(p); if (busy) start(p); };
  const hold = useLockScreen({ busy: !!busy, title: cur && `유형 ${cur.s.no}. ${cur.s.title}`, on: { play: () => start(), pause, prev: () => move(-1), next: () => move(1) } });

  const download = async () => {
    const jobs = items.flatMap((b) => [...b.lines.map((l) => [l.raw, 'script']), ...(b.ko ? [[b.ko, 'ko']] : [])]);
    dlCtl.current = false; setErr('');
    for (let i = 0; i < jobs.length; i++) {
      if (dlCtl.current) return;
      setDl([i, jobs.length]);
      try { if (!(await isCached(...jobs[i]))) await fetchSpeech(...jobs[i], { force: true }); } catch (e) { setErr(`${i}/${jobs.length}개까지 저장했어요. ${e.message}`); setDl(null); return; }
    }
    setDl([jobs.length, jobs.length]);
  };

  return (
    <Modal title="핸즈프리 연속 듣기" onClose={onClose}>
      {!cur ? <Note>재생할 유형을 하나 이상 고르세요.</Note> : (
        <div className="rounded-2xl bg-board p-5 text-white">
          <p className="text-sm text-white/80">유형 {cur.s.no} · {cur.b + 1}/{cur.s.sentences.length}문단</p>
          <p className="text-xl font-bold">{cur.s.title}</p>
          <p lang={part === 1 ? 'ko' : 'en'} className={`my-4 min-h-28 leading-relaxed ${part === 1 ? '' : 'font-serif text-lg'}`}>{part === 1 ? cur.ko : cur.lines.map((l) => l.text).join(' ')}</p>
          <div className="mb-3 flex justify-center gap-2 text-sm">{['영어 0.9x', '한글', '영어 1.0x'].map((t, i) => <span key={t} className={`rounded-full px-3 py-1 ${busy && part === i ? 'bg-chalk font-bold text-board-deep' : 'text-white/75'}`}>{t}</span>)}</div>
          <div className="flex items-center justify-center gap-4">
            <IconBtn n="prev" label="이전 문단" onClick={() => move(-1)} />
            <button type="button" aria-label={busy ? '일시정지' : '재생'} onClick={busy ? pause : () => start()} className="grid size-16 place-items-center rounded-full bg-chalk text-board-deep"><IconGlyph busy={busy} /></button>
            <IconBtn n="next" label="다음 문단" onClick={() => move(1)} />
          </div>
        </div>
      )}
      {err && <Note tone="bad" className="mt-3">{err}</Note>}
      <Card className="mt-4 space-y-3">
        <VoicePick />
        <p className="font-bold">재생할 유형</p>
        <div className="flex flex-wrap gap-2">{list.map((s) => <button key={s.id} type="button" aria-pressed={!off[s.id]} onClick={() => { stop(); setPos(0); setOff({ ...off, [s.id]: !off[s.id] }); }} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${off[s.id] ? 'bg-paper text-sub' : 'bg-board-soft text-board'}`}>유형 {s.no}</button>)}</div>
        <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />끝나면 처음부터 반복</label>
        {hasKey() && <Btn className="w-full" disabled={!!dl && dl[0] < dl[1]} onClick={download}>{dl ? (dl[0] === dl[1] ? '전체 음성 저장 완료' : `음성 저장 중 ${dl[0]}/${dl[1]}`) : '전체 음성 미리 저장하기'}</Btn>}
        <p className="text-sm leading-relaxed text-sub">홈으로 나가거나 화면을 꺼도 계속 들려요. 최근 앱 목록에서 앱을 밀어 없애면 멈춰요. 직접 고친 문장은 API Key가 있어야 자연스러운 음성으로 읽어요.</p>
      </Card>
    </Modal>
  );
}
const IconGlyph = ({ busy }) => <svg viewBox="0 0 24 24" className="size-8" fill="currentColor" aria-hidden="true"><path d={busy ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 4l12 8-12 8z'} /></svg>;
