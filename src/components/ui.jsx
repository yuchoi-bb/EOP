import { useEffect, useRef, useState } from 'react';

const P = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 100-16 8 8 0 000 16z',
  book: 'M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10M9 8h5',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8 19.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  play: 'M7 4l13 8-13 8z', stop: 'M6 6h12v12H6z', pause: 'M8 5v14M16 5v14',
  mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM6 11a6 6 0 0012 0M12 17v4',
  next: 'M5 5l9 7-9 7zM18 5v14', prev: 'M19 5l-9 7 9 7zM6 5v14',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', plus: 'M12 5v14M5 12h14', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  ear: 'M5 13v-1a7 7 0 0114 0v1M5 13h3v6H5zM16 13h3v6h-3z', down: 'M6 9l6 6 6-6', replay: 'M4 12a8 8 0 108-8H7M10 1L7 4l3 3',
};
export const Icon = ({ n, className = 'size-5', fill }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={fill || ['play', 'stop'].includes(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
);

const V = {
  primary: 'bg-board text-white active:bg-board-deep',
  chalk: 'bg-chalk text-board-deep active:brightness-95',
  soft: 'bg-board-soft text-board active:brightness-95',
  line: 'border border-line bg-white text-ink active:bg-paper',
  pen: 'bg-pen text-white active:brightness-90',
  ghost: 'text-board active:bg-board-soft',
};
export function Btn({ v = 'line', icon, big, className = '', children, ...p }) {
  return (
    <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold disabled:opacity-45 ${big ? 'min-h-14 px-5 text-lg' : 'min-h-11 px-4 text-[0.95rem]'} ${V[v]} ${className}`}>
      {icon && <Icon n={icon} />}{children}
    </button>
  );
}
export const IconBtn = ({ n, label, className = '', ...p }) => (
  <button type="button" aria-label={label} title={label} {...p} className={`grid size-11 shrink-0 place-items-center rounded-xl active:bg-black/10 disabled:opacity-40 ${className}`}><Icon n={n} /></button>
);
export const Card = ({ className = '', children, ...p }) => <section {...p} className={`rounded-2xl border border-line bg-white p-4 ${className}`}>{children}</section>;
export const H = ({ children, right, className = '' }) => <div className={`mb-3 flex min-h-8 items-center justify-between gap-2 ${className}`}><h2 className="text-lg font-bold">{children}</h2>{right}</div>;

export function Bar({ value, max = 100, tone = 'bg-board-mid', track = 'bg-board-soft', label }) {
  const p = Math.min(100, Math.round((value / max) * 100) || 0);
  return <div role="progressbar" aria-label={label} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} className={`h-2 overflow-hidden rounded-full ${track}`}><div className={`h-full rounded-full ${tone}`} style={{ width: `${p}%` }} /></div>;
}

export function Seg({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-board-soft p-1">
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-10 flex-1 rounded-lg px-2 text-sm font-semibold ${v === value ? 'bg-white text-board shadow-sm' : 'text-sub'}`}>{t}</button>
      ))}
    </div>
  );
}
export const Toggle = ({ on, onChange, children }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left font-medium">
    <span>{children}</span>
    <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${on ? 'bg-board-mid' : 'bg-line'}`}><span className={`size-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} /></span>
  </button>
);
export const Note = ({ tone = 'warn', children, className = '' }) => (
  <p role={tone === 'bad' ? 'alert' : undefined} className={`rounded-xl px-3 py-2.5 text-sm leading-relaxed ${{ warn: 'bg-chalk-soft text-[#5b4708]', bad: 'bg-pen-soft text-pen', good: 'bg-good-soft text-good', info: 'bg-board-soft text-board' }[tone]} ${className}`}>{children}</p>
);
export const Spinner = ({ children = '잠시만요' }) => (
  <p role="status" className="flex items-center gap-3 py-2 text-sm font-medium text-sub"><span className="size-5 animate-spin rounded-full border-[3px] border-line border-t-board" />{children}</p>
);

// ── 안드로이드 뒤로 가기: 가장 위 화면부터 닫는다 ──
const stack = [];
let armed = false;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    armed = false;
    stack.at(-1)?.current?.();
    setTimeout(() => { if (stack.length && !armed) { history.pushState({ guard: 1 }, ''); armed = true; } }, 0);
  });
}
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('[role=dialog]')) stack.at(-1)?.current?.(); });
export function useBack(onBack, on = true) {
  const r = useRef(onBack);
  r.current = onBack;
  useEffect(() => {
    if (!on) return;
    const me = { get current() { return r.current; } };
    stack.push(me);
    if (!armed) { history.pushState({ guard: 1 }, ''); armed = true; }
    return () => { stack.splice(stack.indexOf(me), 1); };
  }, [on]);
}

export function Modal({ title, onClose, children, footer, wide }) {
  useBack(onClose);
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => { if (!document.querySelectorAll('[role=dialog]').length) document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-board-deep/60 md:items-center md:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} 
        className={`flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-paper outline-none md:rounded-2xl ${wide ? 'md:max-w-4xl' : 'md:max-w-xl'}`}>
        <header className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2"><h2 className="text-lg font-bold">{title}</h2><IconBtn n="close" label="닫기" onClick={onClose} /></header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-5">{children}</div>
        {footer && <footer className="safe-b border-t border-line bg-white"><div className="flex gap-2 p-3">{footer}</div></footer>}
      </div>
    </div>
  );
}
// 위험한 동작은 한 번 더 눌러 확인
export function ConfirmBtn({ children, ask, onConfirm, ...p }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (on) { const t = setTimeout(() => setOn(false), 4000); return () => clearTimeout(t); } }, [on]);
  return <Btn {...p} v={on ? 'pen' : p.v} onClick={() => { if (on) { setOn(false); onConfirm(); } else setOn(true); }}>{on ? ask : children}</Btn>;
}
export const Field = ({ label, hint, children }) => (
  <label className="block"><span className="mb-1 block text-sm font-semibold">{label}</span>{children}{hint && <span className="mt-1 block text-xs leading-relaxed text-sub">{hint}</span>}</label>
);
// 훈련 화면 배치. 폰: 위(타이머) → 왼쪽 내용 → 조작부. 태블릿: 왼쪽 내용 | 오른쪽 타이머+조작부.
// rightFirst면 폰에서 조작부(녹음·평가 결과)를 내용보다 먼저 보여 준다.
// dock이면 폰에서 조작부를 엄지가 닿는 화면 아래에 붙인다.
export const Practice = ({ top, left, right, dock, rightFirst }) => (
  <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start">
    <div className="contents md:sticky md:top-4 md:col-start-2 md:row-start-1 md:flex md:max-h-[calc(100dvh-2rem)] md:flex-col md:gap-4 md:overflow-y-auto">
      {top && <div className="sticky top-2 z-10 order-1 md:static">{top}</div>}
      <div className={`${rightFirst ? 'order-2' : 'order-3'} space-y-4 ${dock ? 'sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 md:static' : ''}`}>{right}</div>
    </div>
    <div className={`${rightFirst ? 'order-3' : 'order-2'} min-w-0 space-y-4 md:col-start-1 md:row-start-1`}>{left}</div>
  </div>
);
