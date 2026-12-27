import { useEffect, useRef } from 'react';

// 내 목소리가 들리고 있다는 표시. 화면 전체를 다시 그리지 않게 막대만 직접 바꾼다.
export function MicLevel({ level }) {
  const bar = useRef(null);
  const f = useRef(level);
  f.current = level;
  useEffect(() => {
    const t = setInterval(() => { if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0.03, f.current())})`; }, 80);
    return () => clearInterval(t);
  }, []);
  return <div className="mb-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true"><div ref={bar} className="h-full origin-left rounded-full bg-board-mid transition-transform duration-75" style={{ transform: 'scaleX(0.03)' }} /></div>;
}
