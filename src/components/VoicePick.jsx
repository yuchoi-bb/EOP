import { Seg } from './ui';
import { put, useSettings } from '../lib/store';

// 스크립트와 한글 해석을 읽는 목소리. 고르면 다음 문장부터 바로 바뀐다. API Key가 있으면 Gemini 목소리도 같은 성별로 맞춘다.
export function VoicePick({ onChange }) {
  const { gender } = useSettings();
  const pick = (g) => { const v = { gender: g, scriptVoice: g === 'm' ? 'Puck' : 'Aoede' }; put('meta', 'settings', v); onChange?.(v); };
  return <div className="space-y-2"><p className="font-bold">읽어 주는 목소리</p><Seg label="읽어 주는 목소리" value={gender} onChange={pick} options={[['f', '여자'], ['m', '남자']]} /></div>;
}
