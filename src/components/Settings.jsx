import { useEffect, useRef, useState } from 'react';
import { Btn, Card, ConfirmBtn, Field, H, Modal, Note, Spinner, Toggle } from './ui';
import { setDevice, useDevice } from '../lib/device';
import { DEFAULTS, exportBackup, put, restoreBackup, useSettings, useStore, validateBackup } from '../lib/store';
import Version from './Version';
import { VoicePick } from './VoicePick';
import { cloudConfigured, fb } from '../lib/cloud';
import { testKey } from '../lib/gemini';
import { dayKey, isDayKey } from '../lib/dates';
import { docIdOf } from '../lib/coach';
import { idb } from '../lib/idb';

const VOICES = ['Kore', 'Puck', 'Charon', 'Zephyr', 'Aoede', 'Leda', 'Orus', 'Fenrir'];

export function Account() {
  const { mode, user, localPending } = useStore();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (f) => { setErr(''); setBusy(true); try { await f(await fb()); } catch (e) { setErr(e.message); } setBusy(false); };
  if (!cloudConfigured) return <Note tone="info">지금은 이 기기에만 저장돼요. README를 따라 Firebase를 연결하면 폰과 태블릿이 같은 기록을 써요.</Note>;
  return (
    <div className="space-y-3">
      {mode === 'cloud' ? <div className="flex items-center justify-between gap-3"><p className="min-w-0"><b>{user.name}</b><span className="block truncate text-sm text-sub">모든 기기와 실시간 동기화 중</span></p><Btn disabled={busy} onClick={() => act((m) => m.logout())}>로그아웃</Btn></div>
        : <><p className="text-sm leading-relaxed text-sub">Google로 로그인하면 폰과 태블릿에서 같은 기록을 이어서 써요.</p><Btn v="primary" className="w-full" disabled={busy} onClick={() => act((m) => m.login())}>Google로 로그인</Btn></>}
      {localPending && <Note>로그인 전에 이 기기에서 연습한 기록이 남아 있어요.<Btn v="soft" className="mt-2 w-full" disabled={busy} onClick={() => act((m) => m.mergeLocal())}>계정 기록에 합치기</Btn></Note>}
      {err && <Note tone="bad">{err}</Note>}
    </div>
  );
}

export default function Settings({ onClose, onImport }) {
  const s = useSettings();
  const dev = useDevice();
  const [d, setD] = useState({ ...s, apiKey: dev.apiKey || '' });
  const [show, setShow] = useState(false);
  const [test, setTest] = useState(null);
  const [msg, setMsg] = useState(null);
  const [count, setCount] = useState(0);
  const [restore, setRestore] = useState(null);
  const file = useRef(null);
  const set = (p) => setD({ ...d, ...p });
  useEffect(() => { idb.count('tts').then(setCount).catch(() => {}); }, []);

  const save = () => {
    if (!isDayKey(d.examDate)) { setMsg(['bad', '시험일을 다시 확인하세요.']); return false; }
    setDevice({ apiKey: d.apiKey.trim() });
    const out = { examDate: d.examDate, textModel: d.textModel.trim() || DEFAULTS.textModel, ttsModel: d.ttsModel.trim() || DEFAULTS.ttsModel, docId: docIdOf(d.docId), scriptVoice: d.scriptVoice, evaVoice: d.evaVoice };
    if (Object.keys(out).some((k) => out[k] !== s[k])) put('meta', 'settings', out);
    onClose();
    return true;
  };
  const check = async () => {
    setDevice({ apiKey: d.apiKey.trim() });
    setTest('busy');
    try { await testKey(d.textModel.trim()); setTest(['good', '연결됐어요. 발음 평가와 브리핑을 쓸 수 있어요.']); } catch (e) { setTest(['bad', e.message]); }
  };
  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup(), null, 1)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `opic-backup-${dayKey()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const readFile = async (f) => {
    if (!f) return;
    try { setRestore(validateBackup(JSON.parse(await f.text()))); setMsg(null); } catch (e) { setMsg(['bad', e instanceof SyntaxError ? 'JSON 파일이 아니에요.' : e.message]); }
  };
  return (
    <Modal title="설정" onClose={onClose} footer={<Btn big v="primary" className="flex-1" onClick={save}>저장하기</Btn>}>
      <div className="space-y-4">
        <Card><H>버전</H><Version /></Card>
        <Card><H>계정</H><Account /></Card>
        <Card><VoicePick onChange={(v) => set(v)} /></Card>
        <Card className="space-y-4">
          <H className="!mb-0">Gemini</H>
          <Field label="API Key" hint="이 기기에만 저장되고 동기화·백업에 들어가지 않아요. aistudio.google.com에서 발급해요.">
            <span className="flex gap-2"><input type={show ? 'text' : 'password'} autoComplete="off" spellCheck="false" value={d.apiKey} onChange={(e) => { set({ apiKey: e.target.value }); setTest(null); }} /><Btn onClick={() => setShow(!show)}>{show ? '숨김' : '보기'}</Btn></span>
          </Field>
          <Btn className="w-full" disabled={!d.apiKey.trim() || test === 'busy'} onClick={check}>연결 확인</Btn>
          {test === 'busy' ? <Spinner>확인하고 있어요</Spinner> : test && <Note tone={test[0]}>{test[1]}</Note>}
          <Field label="코칭·발음 평가 모델"><input value={d.textModel} onChange={(e) => set({ textModel: e.target.value })} /></Field>
          <Field label="음성(TTS) 모델"><input value={d.ttsModel} onChange={(e) => set({ ttsModel: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            {[['scriptVoice', '스크립트 (Gemini)'], ['evaVoice', 'Eva (Gemini)']].map(([k, t]) => <Field key={k} label={t}><select value={d[k]} onChange={(e) => set({ [k]: e.target.value })}>{[...new Set([d[k], ...VOICES])].map((v) => <option key={v}>{v}</option>)}</select></Field>)}
          </div>
        </Card>
        <Card className="space-y-4">
          <H className="!mb-0">시험과 문서</H>
          <Field label="목표 시험일" hint="6주 플랜은 시험 42일 전에 시작해요."><input type="date" value={d.examDate} onChange={(e) => set({ examDate: e.target.value })} /></Field>
          <Field label="Google Docs ID" hint="문서 주소를 통째로 붙여넣어도 돼요."><input value={d.docId} onChange={(e) => set({ docId: e.target.value })} /></Field>
          <Btn v="soft" className="w-full" onClick={() => save() === true && onImport()}>구글 문서에서 최신 스크립트 가져오기</Btn>
        </Card>
        <Card><Toggle on={!!dev.large} onChange={(v) => setDevice({ large: v })}>글자 크게 보기</Toggle></Card>
        <Card className="space-y-3">
          <H className="!mb-0">데이터</H>
          <div className="grid grid-cols-2 gap-2"><Btn onClick={backup}>백업 파일 저장</Btn><Btn onClick={() => file.current.click()}>백업에서 복원</Btn></div>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="백업 파일 선택" onChange={(e) => { readFile(e.target.files[0]); e.target.value = ''; }} />
          {restore && <Note>백업: 스크립트 {Object.keys(restore.scripts).length}개, 출석 {Object.keys(restore.attendance).length}일. 복원하면 지금 기록을 모두 바꿔요.
            <span className="mt-2 flex gap-2"><Btn onClick={() => setRestore(null)}>취소</Btn><Btn v="pen" className="flex-1" onClick={async () => { try { await restoreBackup(restore); setMsg(['good', '복원했어요.']); setD({ ...d, ...DEFAULTS, ...(restore.meta.settings || {}) }); } catch (e) { setMsg(['bad', `복원 실패: ${e.message}`]); } setRestore(null); }}>지금 기록을 바꾸고 복원</Btn></span></Note>}
          <div className="flex items-center justify-between gap-3"><span className="text-sm text-sub">저장된 음성 {count}개</span><ConfirmBtn ask="정말 지우기" disabled={!count} onConfirm={() => idb.clear('tts').then(() => setCount(0))}>음성 캐시 비우기</ConfirmBtn></div>
        </Card>
        {msg && <Note tone={msg[0]}>{msg[1]}</Note>}
      </div>
    </Modal>
  );
}
