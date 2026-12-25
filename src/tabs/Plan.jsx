import { useState } from 'react';
import { Bar, Btn, Card, H, IconBtn, Icon } from '../components/ui';
import { put, useData, useSettings } from '../lib/store';
import { dayStatus, PHASES, planItems, planStart, streak } from '../lib/plan';
import { addDays, dayKey, diffDays, parseDay, shortDate } from '../lib/dates';

function Calendar({ data, examDate }) {
  const today = dayKey();
  const [ym, setYm] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const first = dayKey(ym);
  const last = new Date(ym.getFullYear(), ym.getMonth() + 1, 0).getDate();
  const cells = [...Array(ym.getDay()).fill(null), ...Array.from({ length: last }, (_, i) => addDays(first, i))];
  const move = (n) => setYm(new Date(ym.getFullYear(), ym.getMonth() + n, 1));
  const C = { done: 'bg-good text-white', partial: 'bg-chalk text-board-deep', missed: 'text-pen', today: 'ring-2 ring-board-mid', none: 'text-sub' };
  const L = { done: '출석 완료', partial: '부분 완료', missed: '빠진 날', today: '오늘', none: '' };
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between"><IconBtn n="back" label="이전 달" onClick={() => move(-1)} /><h2 className="text-lg font-bold">{ym.getFullYear()}년 {ym.getMonth() + 1}월</h2><IconBtn n="back" label="다음 달" className="rotate-180" onClick={() => move(1)} /></div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {[...'일월화수목금토'].map((d) => <span key={d} className="py-1 font-semibold text-sub">{d}</span>)}
        {cells.map((k, i) => {
          if (!k) return <span key={i} />;
          const st = dayStatus(data.attendance, k, data.meta.info?.startedAt, today);
          const exam = k === examDate;
          return <span key={k} aria-label={`${shortDate(k)} ${exam ? '시험일 ' : ''}${L[st]}`} className={`relative grid aspect-square place-items-center rounded-full font-semibold tabular-nums ${exam ? 'bg-pen text-white' : C[st]} ${k === today && st !== 'today' ? 'ring-2 ring-board-mid ring-offset-1' : ''}`}>{exam ? '시험' : Number(k.slice(8))}{st === 'missed' && !exam && <span className="absolute inset-x-[30%] bottom-[14%] h-0.5 rounded bg-pen" />}</span>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sub"><span><i className="mr-1.5 inline-block size-3 rounded-full bg-good" />완료</span><span><i className="mr-1.5 inline-block size-3 rounded-full bg-chalk" />부분 완료</span><span><i className="mr-1.5 inline-block h-0.5 w-3 bg-pen align-middle" />빠진 날</span><span className="ml-auto font-semibold text-ink">{streak(data.attendance)}일 연속</span></div>
    </Card>
  );
}

export default function Plan({ onOpen }) {
  const data = useData();
  const { examDate } = useSettings();
  const today = dayKey();
  const start = planStart(examDate);
  const di = diffDays(start, today);
  const items = planItems({ ...data, checks: data.meta.plan?.checks, examDate });
  const current = PHASES.find((p) => di >= p.from && di <= p.to)?.id || (di < 0 ? 'p1' : 'p4');
  const [open, setOpen] = useState(current);
  const mocks = Object.values(data.attendance).filter((a) => a.mockLevel).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 5);
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <div className="space-y-4 md:sticky md:top-4">
        <Calendar data={data} examDate={examDate} />
        <Card><H>실전 모의고사</H><p className="mb-3 leading-relaxed text-sub">15분 연속 말하기와 3콤보로 시험 감각을 익혀요.</p><Btn v="primary" icon="mic" className="w-full" onClick={() => onOpen('mock')}>모의고사 고르기</Btn>
          {!!mocks.length && <ul className="mt-3 divide-y divide-line">{mocks.map((m) => <li key={m.day} className="flex justify-between py-2"><span>{shortDate(m.day)}</span><b>{m.mockLevel} · {m.mockAvg}점</b></li>)}</ul>}</Card>
      </div>
      <div className="space-y-3">
        <p className="leading-relaxed text-sub">{di < 0 ? `6주 플랜은 ${shortDate(start)}에 시작해요. 그전에 한 연습도 횟수에 들어가요.` : `${shortDate(start)}에 시작한 6주 플랜이에요.`} 항목은 기록에 따라 자동으로 체크되고, 직접 바꿀 수도 있어요.</p>
        {PHASES.map((p) => {
          const it = items[p.id];
          const ok = it.filter((x) => x.checked).length;
          const on = open === p.id;
          return (
            <Card key={p.id} className={p.id === current ? '!border-2 !border-board-mid' : ''}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : p.id)} className="w-full text-left">
                <span className="flex items-center justify-between"><span className="text-sm font-semibold text-board-mid">{p.weeks} · {shortDate(addDays(start, p.from))}부터 {shortDate(addDays(start, p.to))}</span><Icon n="down" className={`size-5 transition-transform ${on ? 'rotate-180' : ''}`} /></span>
                <span className="flex items-baseline justify-between gap-2"><b className="text-lg">{p.title}</b><span className="tabular-nums text-sub">{ok}/{it.length}</span></span>
                <span className="mb-2 block text-sm leading-relaxed text-sub">{p.goal}</span>
              </button>
              <Bar value={ok} max={it.length || 1} label={`${p.weeks} 목표 진행률`} />
              {on && <ul className="mt-3 divide-y divide-line">{it.map((x) => <li key={x.id}><label className="flex min-h-12 items-center gap-3"><input type="checkbox" checked={x.checked} onChange={(e) => put('meta', 'plan', { checks: { [x.id]: e.target.checked } })} /><span className={`flex-1 font-medium ${x.checked ? 'text-sub line-through' : ''}`}>{x.label}</span><span className="text-sm tabular-nums text-sub">{x.detail}</span></label></li>)}</ul>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
