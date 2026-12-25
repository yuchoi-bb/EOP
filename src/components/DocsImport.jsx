import { useState } from 'react';
import { Btn, Card, Field, Modal, Note, Seg, Spinner } from './ui';
import { cloudConfigured, fb } from '../lib/cloud';
import { hasKey } from '../lib/gemini';
import { exportDoc, parseScripts } from '../lib/coach';
import { getData, put, useSettings } from '../lib/store';

// 유형 번호로 기존 스크립트와 짝짓는다. 진도(progress)는 건드리지 않으므로 횟수·점수가 유지된다.
export function planImport(parsed, scripts) {
  const all = Object.values(scripts);
  let order = Math.max(0, ...all.map((s) => s.order || 0));
  return parsed.map((p) => {
    const old = all.find((s) => s.no === p.no);
    const next = {
      id: old?.id || (scripts[`t${p.no}`] ? `t${p.no}-${Date.now().toString(36)}` : `t${p.no}`),
      no: p.no, order: old?.order ?? ++order,
      category: p.category || old?.category || '', title: p.title || old?.title || `유형 ${p.no}`,
      keywords: p.keywords.some(Boolean) ? p.keywords : old?.keywords || p.keywords,
      sentences: p.sentences, questions: p.questions.length ? p.questions : old?.questions || [],
    };
    const same = old && ['title', 'category', 'keywords', 'sentences', 'questions'].every((k) => JSON.stringify(old[k]) === JSON.stringify(next[k]));
    return { next, old, state: !old ? 'new' : same ? 'same' : 'changed' };
  });
}

export default function DocsImport({ onClose }) {
  const s = useSettings();
  const [mode, setMode] = useState(cloudConfigured ? 'drive' : 'paste');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [items, setItems] = useState(null);
  const [pick, setPick] = useState({});
  const [done, setDone] = useState(0);

  const parse = async (body) => {
    if (!body.trim()) throw new Error('문서에 글이 없어요.');
    setBusy('AI가 유형별로 정리하고 있어요');
    const list = planImport(await parseScripts(body, s.textModel), getData().scripts);
    setItems(list);
    setPick(Object.fromEntries(list.map((x) => [x.next.id, x.state !== 'same'])));
  };
  const run = async (fn) => { setErr(''); try { await fn(); } catch (e) { setErr(e.message); } setBusy(''); };
  const fromDrive = () => run(async () => {
    setBusy('Google 계정에서 문서 읽기 권한을 확인하고 있어요');
    const m = await fb();
    const token = await m.driveToken();
    setBusy('문서를 읽고 있어요');
    let body;
    try { body = await exportDoc(s.docId, token); } catch (e) { if (e.status === 401) m.forgetDriveToken(); throw e; }
    setText(body);
    await parse(body);
  });
  const apply = () => {
    const sel = items.filter((x) => pick[x.next.id]);
    sel.forEach((x) => put('scripts', x.next.id, x.next, { replace: true }));
    setDone(sel.length);
  };
  const n = items?.filter((x) => pick[x.next.id]).length || 0;
  return (
    <Modal wide title="구글 문서에서 가져오기" onClose={onClose}
      footer={items && !done && <><Btn onClick={() => setItems(null)}>다시 읽기</Btn><Btn v="primary" className="flex-1" disabled={!n} onClick={apply}>{n}개 유형 반영하기</Btn></>}>
      {done ? <div className="space-y-4"><Note tone="good">{done}개 유형을 반영했어요. 연습 횟수와 점수는 그대로예요.</Note><Btn v="primary" className="w-full" onClick={onClose}>닫기</Btn></div>
        : items ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-sub">반영할 유형을 확인하세요. 문서에 없는 유형은 그대로 두고, 연습 횟수와 점수도 유지돼요.</p>
            {items.map(({ next, state }) => (
              <Card key={next.id}>
                <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={!!pick[next.id]} onChange={(e) => setPick({ ...pick, [next.id]: e.target.checked })} />
                  <span className="flex-1"><b>유형 {next.no}. {next.category} — {next.title}</b><span className={`ml-2 text-sm font-semibold ${state === 'same' ? 'text-sub' : 'text-good'}`}>{{ new: '새 유형', changed: '바뀜', same: '변경 없음' }[state]}</span>
                    <span className="mt-1 block text-sm text-sub">{next.keywords.filter(Boolean).join(' → ')}</span></span></label>
                <details className="mt-2"><summary className="min-h-8 cursor-pointer text-sm font-semibold text-board">문장 {next.sentences.length}개, 질문 {next.questions.length}개 보기</summary>
                  <div className="mt-2 space-y-3">{next.sentences.map((x, i) => <div key={i}><p lang="en" className="font-serif">{x.en}</p><p className="text-sm text-sub">{x.ko}</p></div>)}{next.questions.map((x, i) => <p key={`q${i}`} lang="en" className="font-serif text-sm">Q{i + 1}. {x.en}</p>)}</div></details>
              </Card>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <Seg label="가져오는 방법" value={mode} onChange={setMode} options={[['drive', '구글 문서에서'], ['paste', '직접 붙여넣기']]} />
            {!hasKey() && <Note>문서 정리에는 Gemini API Key가 필요해요. 설정에서 먼저 입력하세요.</Note>}
            {mode === 'drive' ? (
              cloudConfigured ? <>
                <p className="text-sm leading-relaxed text-sub">문서 ID <b className="break-all">{s.docId || '(없음)'}</b> 를 읽어요. 버튼을 누르면 Google이 Drive 읽기 권한을 한 번 물어봐요.</p>
                <Btn big v="primary" className="w-full" disabled={!!busy || !hasKey() || !s.docId} onClick={fromDrive}>최신 스크립트 가져오기</Btn>
              </> : <Note>이 배포에는 Firebase가 설정되지 않아 문서를 바로 읽을 수 없어요. 직접 붙여넣기를 쓰세요.</Note>
            ) : <>
              <Field label="문서 내용"><textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder="구글 문서에서 전체 선택 → 복사한 뒤 여기에 붙여넣으세요." /></Field>
              <Btn big v="primary" className="w-full" disabled={!!busy || !hasKey() || !text.trim()} onClick={() => run(() => parse(text))}>AI로 정리하기</Btn>
            </>}
            {busy && <Spinner>{busy}</Spinner>}
            {err && <Note tone="bad">{err}</Note>}
          </div>
        )}
    </Modal>
  );
}
