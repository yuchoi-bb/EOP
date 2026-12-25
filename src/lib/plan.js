import { addDays, dayKey, diffDays } from './dates';

export const GOAL = 20;
export const PLAN_DAYS = 42;
export const PASS_SCORE = 85;

export const PHASES = [
  { id: 'p1', weeks: '1~2주차', from: 0, to: 13, title: '뼈대 장착', goal: '이틀에 1유형씩 1회독 · 1·2단계 중심 · 유형당 10회' },
  { id: 'p2', weeks: '3~4주차', from: 14, to: 27, title: '키워드 인출 & 발음 교정', goal: '매일 3유형씩 4칸 키워드 순환 · 발음 85점 이상 · 유형당 20회' },
  { id: 'p3', weeks: '5주차', from: 28, to: 34, title: '블라인드 & 변형 질문', goal: '블라인드 1분 녹음 · 랜덤 기출 질문 대응' },
  { id: 'p4', weeks: '6주차', from: 35, to: 41, title: '실전 모의고사', goal: '매일 15분 연속 말하기 · 랜덤 4~5문제 · 종합 리포트' },
];

export const planStart = (examDate) => addDays(examDate, -PLAN_DAYS);

export function sortScripts(scripts) {
  return Object.values(scripts || {}).sort((a, b) => (a.order ?? a.no ?? 99) - (b.order ?? b.no ?? 99) || a.id.localeCompare(b.id));
}

const countOf = (progress, id) => progress?.[id]?.count || 0;

// 오늘 무엇을 할지: {phase, dayIndex, types:[id], focus, mock, note}
export function todayPlan({ scripts, progress, examDate, today = dayKey() }) {
  const list = sortScripts(scripts);
  const n = list.length;
  const start = planStart(examDate);
  const di = diffDays(start, today);
  const phase = PHASES.find((p) => di >= p.from && di <= p.to) || null;
  const base = { dayIndex: di, phase, start, mock: false, types: [], late: [], note: '' };
  if (!n) return { ...base, note: '스크립트가 없어요. 스크립트 탭에서 먼저 추가하세요.' };
  const least = [...list].sort((a, b) => countOf(progress, a.id) - countOf(progress, b.id));

  if (di < 0) {
    return { ...base, types: [least[0].id], note: `6주 플랜 시작 ${-di}일 전 · 예열 주간. 가장 덜 한 유형부터 익혀요.` };
  }
  if (di >= PLAN_DAYS) {
    const over = diffDays(examDate, today) > 0;
    return { ...base, types: [least[0].id], note: over ? '시험일이 지났어요. 설정에서 다음 시험일을 정하세요.' : '오늘이 시험일! 새로 외우지 말고 입만 가볍게 풀어요.' };
  }
  if (phase.id === 'p1') {
    const slot = Math.min(n - 1, Math.floor((di * n) / 14));
    const late = list.slice(0, slot).filter((s) => countOf(progress, s.id) < 10).map((s) => s.id);
    return { ...base, types: [list[slot].id], late, note: `이틀에 1유형. 오늘은 유형 ${list[slot].no}을 입에 붙여요.` };
  }
  if (phase.id === 'p2') {
    const k = Math.min(3, n);
    const off = (di - 14) * k;
    const types = Array.from({ length: k }, (_, i) => list[(off + i) % n].id);
    return { ...base, types, late: list.filter((s) => countOf(progress, s.id) < 10).map((s) => s.id), note: '오늘은 3유형을 4칸 키워드만 보고 돌려요.' };
  }
  if (phase.id === 'p3') {
    return { ...base, types: [list[(di - 28) % n].id], late: list.filter((s) => countOf(progress, s.id) < GOAL).map((s) => s.id), note: '질문이 바뀌어도 같은 뼈대로 받아치는 주간이에요.' };
  }
  return { ...base, mock: true, types: [least[0].id], note: '오늘은 실전 모의고사 15분. 멈추지 않는 게 목표예요.' };
}

export function overallProgress(scripts, progress) {
  const list = sortScripts(scripts);
  if (!list.length) return 0;
  const sum = list.reduce((a, s) => a + Math.min(GOAL, countOf(progress, s.id)), 0);
  return Math.round((sum / (GOAL * list.length)) * 100);
}

export function streak(attendance, today = dayKey()) {
  let d = attendance?.[today]?.done ? today : addDays(today, -1);
  let n = 0;
  while (attendance?.[d]?.done) { n++; d = addDays(d, -1); }
  return n;
}

// 'done' | 'partial' | 'missed' | 'today' | 'none'
export function dayStatus(attendance, key, startedAt, today = dayKey()) {
  const a = attendance?.[key];
  if (a?.done) return 'done';
  if (a) return 'partial';
  if (key === today) return 'today';
  if (startedAt && key >= startedAt && key < today) return 'missed';
  return 'none';
}

export function missedDays(attendance, startedAt, today = dayKey(), span = 14) {
  const out = [];
  for (let i = 1; i <= span; i++) {
    const k = addDays(today, -i);
    if (dayStatus(attendance, k, startedAt, today) === 'missed') out.push(k);
  }
  return out;
}

// 체크리스트. auto는 기록으로 자동 판정, checks에 값이 있으면 사용자가 직접 정한 값이 우선.
export function planItems({ scripts, progress, attendance, checks = {}, examDate }) {
  const list = sortScripts(scripts);
  const start = planStart(examDate);
  const mk = (id, label, auto, detail) => ({ id, label, detail, auto, checked: checks[id] ?? auto });
  const name = (s) => `유형 ${s.no} · ${s.category || s.title}`;
  return {
    p1: list.map((s) => mk(`p1-${s.id}`, name(s), countOf(progress, s.id) >= 10, `${Math.min(10, countOf(progress, s.id))}/10회`)),
    p2: list.map((s) => {
      const p = progress?.[s.id] || {};
      return mk(`p2-${s.id}`, name(s), (p.count || 0) >= GOAL && (p.bestPron || 0) >= PASS_SCORE, `${Math.min(GOAL, p.count || 0)}/${GOAL}회 · 발음 ${p.bestPron ?? '–'}점`);
    }),
    p3: list.map((s) => {
      const b = progress?.[s.id]?.blindCount || 0;
      return mk(`p3-${s.id}`, name(s), b >= 3, `블라인드 ${Math.min(3, b)}/3회`);
    }),
    p4: Array.from({ length: 7 }, (_, i) => {
      const k = addDays(start, 35 + i);
      return mk(`p4-${i}`, `모의고사 ${i + 1}일차`, !!attendance?.[k]?.mock, k.slice(5).replace('-', '/'));
    }),
  };
}
