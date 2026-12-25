import { useState } from 'react';
import { Btn, Card, Modal, Note } from './ui';
import { useTask } from '../lib/hooks';
import { isAbort, speak, wait } from '../lib/tts';
import { inc, put, useData } from '../lib/store';
import { topWeak } from '../lib/coach';

const REPS = 5;
// 단어 하나를 듣고 따라 말하기 5회
export function WordDrill({ word, onDone, reps = REPS }) {
  const { run, stop, busy } = useTask();
  const [n, setN] = useState(0);
  const [say, setSay] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setErr('');
    const from = n >= reps ? 0 : n;
    setN(from);
    try {
      const ok = await run(async (signal) => {
        for (let i = from; i < reps; i++) {
          setSay(false);
          await speak(word, { kind: 'word', rate: i < 2 ? 0.8 : 1, signal });
          setSay(true);
          await wait(1800, signal);
          setN(i + 1);
        }
        return true;
      });
      if (ok) onDone?.();
    } catch (e) { if (!isAbort(e)) setErr(e.message); }
    setSay(false);
  };
  return (
    <div className="text-center">
      <p lang="en" className="font-serif text-4xl font-bold">{word}</p>
      <p className="my-2 min-h-6 text-sm font-semibold text-board-mid" role="status">{busy ? (say ? '지금 따라 말하세요' : '잘 들으세요') : n >= reps ? '5회 완료' : ''}</p>
      <div className="mb-3 flex justify-center gap-2" aria-label={`${n}/${reps}회`}>{Array.from({ length: reps }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < n ? 'bg-board-mid' : 'bg-line'}`} />)}</div>
      <Btn v={n >= reps ? 'soft' : 'primary'} icon={busy ? 'stop' : 'play'} className="w-full" onClick={busy ? stop : go}>{busy ? '멈추기' : n >= reps ? '5회 더' : n ? '이어서 하기' : `듣고 ${reps}회 따라 하기`}</Btn>
      {err && <Note tone="bad" className="mt-2">{err}</Note>}
    </div>
  );
}

export default function WeakDrill({ onClose }) {
  const { weakWords, scripts } = useData();
  const list = topWeak(weakWords);
  const [sel, setSel] = useState(list[0]?.id);
  const cur = list.find((w) => w.id === sel) || list[0];
  const i = list.indexOf(cur);
  const graduated = Object.values(weakWords).filter((w) => w.mastered).length;
  return (
    <Modal title="내 취약 단어장" onClose={onClose} wide>
      {!cur ? (
        <Note tone="info">{graduated ? `남은 취약 단어가 없어요. 지금까지 ${graduated}개를 졸업했어요.` : '아직 모인 단어가 없어요. 블라인드 녹음 후 AI 발음 평가를 받으면 틀린 단어가 여기에 쌓여요.'}</Note>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="self-start md:sticky md:top-0">
            <WordDrill key={cur.id} word={cur.word} onDone={() => put('weakWords', cur.id, { drills: inc(1) })} />
            <div className="mt-3 flex gap-2">
              <Btn className="flex-1" onClick={() => put('weakWords', cur.id, { mastered: true })}>졸업시키기</Btn>
              <Btn className="flex-1" disabled={list.length < 2} onClick={() => setSel(list[(i + 1) % list.length].id)}>다음 단어</Btn>
            </div>
          </Card>
          <ul className="space-y-2">
            {list.map((w) => (
              <li key={w.id}><button type="button" aria-pressed={w === cur} onClick={() => setSel(w.id)} className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 text-left ${w === cur ? 'border-board-mid bg-board-soft' : 'border-line bg-white'}`}>
                <span lang="en" className="font-serif text-lg font-semibold">{w.word}</span>
                <span className="text-sm text-sub"><b className="text-pen">{w.count}번 틀림</b> · 연습 {w.drills || 0}세트{scripts[w.scriptId] ? ` · 유형 ${scripts[w.scriptId].no}` : ''}</span>
              </button></li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
