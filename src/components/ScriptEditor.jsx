import { useState } from 'react';
import { Btn, Card, ConfirmBtn, Field, H, IconBtn, Modal, Note } from './ui';
import { getData, put, remove } from '../lib/store';

export const newScript = () => {
  const all = Object.values(getData().scripts);
  const no = Math.max(0, ...all.map((s) => s.no || 0)) + 1;
  return { id: `s${Date.now().toString(36)}`, no, order: Math.max(0, ...all.map((s) => s.order || 0)) + 1, category: '', title: '', keywords: ['', '', '', ''], sentences: [{ en: '', ko: '' }], questions: [{ en: '', ko: '' }] };
};

function Pairs({ items, onChange, label, add, enHint }) {
  const up = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i, d) => { const a = [...items]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <Card>
      <H right={<Btn icon="plus" v="soft" onClick={() => onChange([...items, { en: '', ko: '' }])}>{add}</Btn>}>{label}</H>
      {enHint && <p className="mb-3 text-sm text-sub">{enHint}</p>}
      <div className="space-y-4">
        {items.map((x, i) => (
          <div key={i} className="border-t border-line pt-3 first:border-0 first:pt-0">
            <div className="mb-1 flex items-center justify-between"><b className="text-sm">{i + 1}번</b><span className="flex">
              <IconBtn n="down" label={`${label} ${i + 1}번 위로`} className="rotate-180" disabled={!i} onClick={() => move(i, -1)} />
              <IconBtn n="down" label={`${label} ${i + 1}번 아래로`} disabled={i === items.length - 1} onClick={() => move(i, 1)} />
              <IconBtn n="trash" label={`${label} ${i + 1}번 삭제`} className="text-pen" onClick={() => onChange(items.filter((_, j) => j !== i))} /></span></div>
            <textarea lang="en" aria-label={`${label} ${i + 1}번 영어`} rows={3} value={x.en} onChange={(e) => up(i, 'en', e.target.value)} placeholder="English" className="font-serif" />
            <textarea aria-label={`${label} ${i + 1}번 한글`} rows={2} value={x.ko} onChange={(e) => up(i, 'ko', e.target.value)} placeholder="한글 해석" className="mt-2" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function ScriptEditor({ script, isNew, onClose, onDeleted }) {
  const [d, setD] = useState(() => structuredClone(script));
  const [err, setErr] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(script);
  const [warn, setWarn] = useState(false);
  const set = (p) => { setD({ ...d, ...p }); setWarn(false); };
  const save = () => {
    const clean = (a) => a.map((x) => ({ en: x.en.trim(), ko: x.ko.trim() })).filter((x) => x.en);
    const out = { ...d, no: Number(d.no) || 0, title: d.title.trim(), category: d.category.trim(), keywords: d.keywords.map((k) => k.trim()), sentences: clean(d.sentences), questions: clean(d.questions) };
    if (!out.title) return setErr('제목을 입력하세요.');
    if (!out.no) return setErr('유형 번호를 입력하세요.');
    if (!out.sentences.length) return setErr('영어 문장을 하나 이상 입력하세요.');
    if (out.sentences.some((s) => s.en.split('**').length % 2 === 0)) return setErr('**로 감싼 핵심 표현 중 짝이 맞지 않는 곳이 있어요.');
    put('scripts', out.id, out, { replace: true });
    onClose();
  };
  return (
    <Modal wide title={isNew ? '새 유형 추가' : `유형 ${script.no} 편집`} onClose={() => (dirty && !warn ? setWarn(true) : onClose())}
      footer={<><Btn big v="primary" className="flex-1" onClick={save}>저장하기</Btn>{!isNew && <ConfirmBtn big v="line" ask="정말 삭제" onConfirm={() => { remove('scripts', script.id); onDeleted?.(); }}>삭제</ConfirmBtn>}</>}>
      <div className="space-y-4">
        {warn && <Note>저장하지 않은 수정이 있어요. 한 번 더 닫으면 수정한 내용이 사라져요.</Note>}
        {err && <Note tone="bad">{err}</Note>}
        <Card className="grid gap-3 sm:grid-cols-[6rem_1fr_2fr]">
          <Field label="유형 번호"><input inputMode="numeric" value={d.no} onChange={(e) => set({ no: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="분류"><input value={d.category} placeholder="장소묘사" onChange={(e) => set({ category: e.target.value })} /></Field>
          <Field label="제목"><input value={d.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        </Card>
        <Card>
          <H>4칸 키워드</H>
          <div className="grid gap-2 sm:grid-cols-2">{d.keywords.map((k, i) => <input key={i} aria-label={`키워드 ${i + 1}`} value={k} placeholder={`키워드 ${i + 1}`} onChange={(e) => set({ keywords: d.keywords.map((x, j) => (j === i ? e.target.value : x)) })} />)}</div>
        </Card>
        <Pairs label="문장" add="문장 추가" enHint="**핵심 표현** 처럼 별표 두 개로 감싸면 2단계 빈칸이 돼요." items={d.sentences} onChange={(v) => set({ sentences: v })} />
        <Pairs label="기출 질문" add="질문 추가" items={d.questions} onChange={(v) => set({ questions: v })} />
      </div>
    </Modal>
  );
}
