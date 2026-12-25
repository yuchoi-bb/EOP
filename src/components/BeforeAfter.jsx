import { useEffect, useState } from 'react';
import { Card, H } from './ui';
import { MyAudio } from './Blind';
import { idb } from '../lib/idb';
import { shortDate } from '../lib/dates';

export default function BeforeAfter({ scriptId, refresh }) {
  const [r, setR] = useState({});
  useEffect(() => {
    let on = true;
    const t = setTimeout(async () => {
      const [first, best] = await Promise.all(['first', 'best'].map((k) => idb.get('rec', `${scriptId}:${k}`).catch(() => null)));
      if (on) setR({ first, best });
    }, 300);
    return () => { on = false; clearTimeout(t); };
  }, [scriptId, refresh]);
  if (!r.first && !r.best) return null;
  return (
    <Card>
      <H>Before & After</H>
      <div className="grid gap-3 lg:grid-cols-2">
        {[['첫 녹음', r.first, '아직 없어요'], ['최고 점수 녹음', r.best, 'AI 평가를 받으면 저장돼요']].map(([t, x, none]) => (
          <div key={t} className="min-w-0 rounded-xl bg-paper p-3">
            <p className="font-semibold">{t}</p>
            <p className="mb-2 text-sm text-sub">{x ? `${shortDate(x.day)}${x.score != null ? ` · ${x.score}점` : ''}` : none}</p>
            {x && <MyAudio blob={x.blob} />}
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-sub">녹음 파일은 이 기기에만 저장돼요.</p>
    </Card>
  );
}
