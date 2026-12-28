import { useState } from 'react';
import { Bar, Btn, Card, H, Icon, Note, Spinner } from '../components/ui';
import { put, useData, useSettings } from '../lib/store';
import { overallProgress, streak, todayPlan, sortScripts, GOAL } from '../lib/plan';
import { dayKey, diffDays, parseDay } from '../lib/dates';
import { briefing } from '../lib/coach';
import { hasKey } from '../lib/gemini';

export default function Home({ bus, onRoutine, onOpen, saved }) {
  const data = useData();
  const s = useSettings();
  const today = dayKey();
  const plan = todayPlan({ ...data, examDate: s.examDate });
  const dd = diffDays(today, s.examDate);
  const att = data.attendance[today];
  const n = sortScripts(data.scripts).length;
  const total = overallProgress(data.scripts, data.progress);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const b = data.meta.briefing?.day === today ? data.meta.briefing : null;
  const brief = async () => {
    setBusy(true); setErr('');
    try { put('meta', 'briefing', { ...(await briefing(data)), day: today }, { replace: true }); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const name = (id) => data.scripts[id];
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <div className="space-y-4">
        <section className="rounded-2xl bg-board p-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-white/80">{parseDay(today).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}</p>
              <p className="mt-1 whitespace-nowrap text-5xl font-black lg:text-6xl tracking-tight tabular-nums text-chalk" aria-label={`시험까지 ${dd}일`}>{dd > 0 ? `D-${dd}` : dd === 0 ? 'D-Day' : `D+${-dd}`}</p></div>
            {att?.done ? <span className="stamp stamp-in grid size-20 place-items-center text-center text-sm font-black leading-tight text-chalk">출석<br />완료</span> : <span className="grid size-20 place-items-center rounded-full border-2 border-dashed border-white/50 text-center text-sm leading-tight text-white/80">{att ? <>절반<br />했어요</> : <>오늘<br />출석 전</>}</span>}
          </div>
          <div className="mt-5 flex items-end justify-between gap-4"><p><b className="text-2xl tabular-nums">{streak(data.attendance)}일</b> <span className="text-white/80">연속 출석</span></p><p className="text-white/80">{n}개 유형 <b className="text-2xl tabular-nums text-white">{total}%</b></p></div>
          <div className="mt-2"><Bar value={total} tone="bg-chalk" track="bg-white/20" label="전체 진행률" /></div>
        </section>
        <Card>
          <p className="text-sm font-semibold text-board-mid">{plan.phase ? `${plan.phase.weeks} · ${plan.phase.title}` : plan.dayIndex < 0 ? '예열 주간' : '플랜 종료'}</p>
          <p className="mb-3 mt-1 leading-relaxed">{plan.note}</p>
          <ul className="mb-4 space-y-2">{plan.types.map((id, i) => <li key={id} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3"><span className="font-semibold">유형 {name(id).no}. {name(id).title}{i === 0 && plan.types.length > 1 && <span className="ml-2 text-sm text-board-mid">집중</span>}</span><span className="shrink-0 text-sm tabular-nums text-sub">{data.progress[id]?.count || 0}/{GOAL}회</span></li>)}</ul>
          {!bus && plan.mock && <Btn big v="chalk" className="mb-2 w-full" icon="mic" onClick={() => onOpen('mock')}>실전 모의고사 시작하기</Btn>}
          {bus ? <Btn big v="chalk" className="w-full" icon="ear" onClick={() => onRoutine()}>무음 훈련 시작하기</Btn>
            : <Btn big v={plan.mock ? 'soft' : 'primary'} className="w-full" icon="play" disabled={!plan.types.length} onClick={() => onRoutine(plan.types)}>{saved ? '하던 25분 루틴 이어서 하기' : '오늘의 25분 강훈련 시작하기'}</Btn>}
          {!!att?.bus && !att.done && <Note tone="info" className="mt-3">무음 훈련으로 부분 출석했어요. 저녁에 블라인드 녹음 한 번이면 완전 출석이에요.</Note>}
          {!bus && !!plan.late.length && <div className="mt-4"><p className="mb-2 text-sm font-semibold text-pen">횟수가 밀린 유형</p><div className="flex flex-wrap gap-2">{plan.late.map((id) => <button key={id} type="button" onClick={() => onRoutine([id])} className="min-h-11 rounded-full bg-pen-soft px-4 text-sm font-semibold text-pen">유형 {name(id).no} · {data.progress[id]?.count || 0}회</button>)}</div></div>}
        </Card>
      </div>
      <div className="space-y-4">
        <Card data-testid="briefing">
          <H>AI 선생님 오늘의 브리핑</H>
          {b && (
            <div className="space-y-4">
              <div className="flex items-start gap-4"><span className="stamp grid size-18 shrink-0 place-items-center p-2 text-center text-lg font-black leading-tight text-pen">{b.level}</span><p className="leading-relaxed">{b.status}</p></div>
              {!!b.gaps?.length && <div><p className="mb-1 font-bold text-pen">지금 빠뜨린 부분</p><ul className="ml-5 list-disc space-y-1 leading-relaxed">{b.gaps.map((g) => <li key={g}>{g}</li>)}</ul></div>}
              <div className="rounded-xl bg-chalk-soft p-4"><p className="mb-1 font-bold">오늘의 처방</p><ol className="ml-5 list-decimal space-y-1 leading-relaxed">{b.prescriptions.map((g) => <li key={g}>{g}</li>)}</ol></div>
              <p className="font-semibold">{b.closing}</p>
            </div>
          )}
          {!b && !busy && <p className="leading-relaxed text-sub">출석, 연습 횟수, 점수, 취약 단어를 전부 보고 지금 등급과 오늘 할 일을 짚어 드려요.</p>}
          {busy ? <Spinner>학습 기록을 살펴보고 있어요</Spinner> : <Btn v={b ? 'line' : 'soft'} className="mt-4 w-full" onClick={brief}>{b ? '다시 진단받기' : '오늘의 브리핑 받기'}</Btn>}
          {err && <Note tone="bad" className="mt-3">{err}</Note>}
          {!hasKey() && <p className="mt-3 text-sm leading-relaxed text-sub">지금은 기록 숫자로만 진단해요. <button type="button" className="min-h-8 font-semibold text-board underline" onClick={() => onOpen('settings')}>Gemini API Key를 넣으면</button> AI 선생님이 직접 봐 드려요.</p>}
        </Card>
        <button type="button" onClick={() => onOpen('tape')} className="flex w-full items-center gap-4 rounded-2xl bg-chalk-soft p-4 text-left active:bg-chalk"><Icon n="replay" className="size-8 shrink-0 text-board" /><span><b className="text-lg">되감기 암기</b><span className="block text-sm leading-relaxed text-sub">짧은 구절을 계속 돌려 입에 붙여요. 외우기가 안 될 때 먼저 하세요.</span></span></button>
        <div className="grid grid-cols-3 gap-2">
          {[['audio', 'ear', '연속 듣기'], ['weak', 'edit', '취약 단어'], bus ? ['mock', 'timer', '무음 훈련'] : ['mock', 'mic', '모의고사']].map(([k, ic, t]) => <button key={k} type="button" onClick={() => onOpen(k)} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white font-semibold active:bg-board-soft"><Icon n={ic} className="size-6 text-board-mid" />{t}</button>)}
        </div>
      </div>
    </div>
  );
}
