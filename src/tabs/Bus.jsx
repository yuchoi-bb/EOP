import { useState } from 'react';
import { Card, H, Icon, Note } from '../components/ui';
import { ChunkQuiz, Flashcards, MatchQuiz, SilentShadow } from '../components/BusGames';
import { useData, useSettings } from '../lib/store';
import { sortScripts, todayPlan } from '../lib/plan';
import { dayKey } from '../lib/dates';

const GAMES = [
  ['shadow', 'ear', '무음 쉐도잉', '한 문장 듣고 3.5초 동안 속으로 따라 말하기'],
  ['chunk', 'book', '문장 조립 퀴즈', '섞인 덩어리를 순서대로 탭해서 문장 만들기'],
  ['flash', 'replay', '플래시카드', '한글이나 키워드를 보고 영어 떠올리기'],
  ['match', 'timer', '3초 매칭 퀴즈', '질문을 듣고 3초 안에 유형 고르기'],
];

export default function Bus() {
  const data = useData();
  const { examDate } = useSettings();
  const list = sortScripts(data.scripts);
  const plan = todayPlan({ ...data, examDate });
  const [id, setId] = useState(null);
  const [game, setGame] = useState(null);
  const script = data.scripts[id] || data.scripts[plan.types[0]];
  const att = data.attendance[dayKey()];
  const close = () => setGame(null);
  if (!script) return <Note tone="info">스크립트가 없어요. 스크립트 탭에서 먼저 추가하세요.</Note>;
  const G = { shadow: SilentShadow, chunk: ChunkQuiz, flash: Flashcards, match: MatchQuiz }[game];
  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <div className="space-y-4">
        <Note tone={att?.done ? 'good' : 'info'}>{att?.done ? '오늘 출석은 이미 완료했어요.' : att?.bus ? '부분 출석까지 했어요. 저녁에 블라인드 녹음 한 번이면 완전 출석이에요.' : '마이크 없이 이어폰과 엄지만으로 하는 훈련이에요. 하나만 끝내도 부분 출석이 돼요.'}</Note>
        <Card><H>훈련할 유형</H>
          <div className="flex flex-wrap gap-2">{list.map((s) => <button key={s.id} type="button" aria-pressed={s.id === script.id} onClick={() => setId(s.id)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${s.id === script.id ? 'bg-board text-white' : 'bg-board-soft text-board'}`}>유형 {s.no}</button>)}</div>
          <p className="mt-3 font-semibold">{script.title}</p></Card>
      </div>
      <ul className="space-y-3">
        {GAMES.map(([k, ic, t, d]) => <li key={k}><button type="button" onClick={() => setGame(k)} className="flex min-h-20 w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left active:bg-board-soft">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-chalk text-board-deep"><Icon n={ic} className="size-6" /></span>
          <span className="flex-1"><b className="block text-lg">{t}</b><span className="text-sm text-sub">{d}</span></span>
          {!!att?.bus?.[k] && <span className="shrink-0 text-sm font-semibold text-good">{att.bus[k]}세트</span>}
        </button></li>)}
      </ul>
      {G && <G script={script} onClose={close} />}
    </div>
  );
}
