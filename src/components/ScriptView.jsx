import { useMemo, useState } from 'react';
import { layoutScript, segments } from '../lib/text';

const NUM = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

export const Keywords = ({ script, big, active }) => (
  <ol className="grid gap-2">
    {script.keywords.map((k, i) => (
      <li key={i} className={`flex items-baseline gap-3 rounded-xl border px-4 ${big ? 'py-4 text-xl' : 'py-2.5'} font-semibold leading-snug ${active === i ? 'border-board-mid bg-board-soft' : 'border-line bg-white'}`}>
        <span className="text-board-mid" aria-hidden="true">{NUM[i]}</span>{k}
      </li>
    ))}
  </ol>
);

function Blank({ text }) {
  const [open, setOpen] = useState(false);
  const [, a, core, z] = /^(\s*)(.*?)([.,!?]*\s*)$/s.exec(text);
  return (
    <>{a}<button type="button" aria-label={open ? core : '빈칸, 눌러서 정답 보기'} onClick={() => setOpen(!open)}
      className={`rounded-md px-1.5 text-left font-bold ${open ? 'bg-chalk-soft text-ink' : 'border-b-2 border-board-mid bg-board-soft text-transparent select-none'}`}>
      <span aria-hidden={!open}>{core}</span></button>{z}</>
  );
}

// mode: full(전체) | blank(빈칸). ev가 있으면 단어별 채점 색을 입힌다.
export default function ScriptView({ script, mode = 'full', showKo = true, activeLine = -1, onLine, ev }) {
  const blocks = useMemo(() => layoutScript(script), [script]);
  if (mode === 'blank') {
    return (
      <div className="space-y-3">
        {script.sentences.map((s, b) => (
          <div key={b} className="rounded-2xl border border-line bg-white p-4">
            <p lang="en" className="font-serif text-lg leading-9">{segments(s.en).map((x, i) => (x.bold ? <Blank key={i} text={x.text} /> : <span key={i}>{x.text}</span>))}</p>
            {showKo && <p className="mt-2 text-[0.95rem] leading-relaxed text-sub">{s.ko}</p>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {blocks.map((bk) => (
        <div key={bk.b} className="rounded-2xl border border-line bg-white p-4">
          <p lang="en" className="font-serif text-lg leading-8">
            {bk.lines.map((l) => {
              const on = l.line === activeLine;
              const missed = ev?.missingLines.includes(l.line);
              const body = l.words.map((w, k) => {
                const st = ev && (missed ? 'missing' : ev.issues[w.i] || 'good');
                const cls = st === 'good' ? 'text-good' : st === 'poor' ? 'rounded bg-pen-soft font-bold text-pen' : st === 'missing' ? 'text-pen line-through decoration-2 opacity-80' : w.bold ? 'font-bold text-board' : '';
                return <span key={w.i}>{k > 0 && ' '}<span className={cls} data-word={st || undefined}>{w.text}</span></span>;
              });
              return onLine
                ? <span key={l.line}><span role="button" tabIndex={0} aria-current={on || undefined} onClick={() => onLine(l)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onLine(l))} className={`cursor-pointer rounded-md box-decoration-clone px-0.5 py-0.5 ${on ? 'bg-chalk' : 'active:bg-chalk-soft'}`}>{body}</span>{' '}</span>
                : <span key={l.line} className={on ? 'rounded-md bg-chalk box-decoration-clone px-0.5 py-0.5' : ''}>{body}{' '}</span>;
            })}
          </p>
          {showKo && <p className="mt-2 text-[0.95rem] leading-relaxed text-sub">{bk.ko}</p>}
        </div>
      ))}
    </div>
  );
}
