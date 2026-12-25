import { getDevice } from './device';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

export class GeminiError extends Error {
  constructor(message, { status = 0, reason = '', raw = '' } = {}) {
    super(message);
    Object.assign(this, { status, reason, raw });
  }
}
export const hasKey = () => !!getDevice().apiKey;

function explain(status, reason, raw, model) {
  if (reason === 'API_KEY_INVALID' || /api key not valid/i.test(raw)) return 'Gemini API Key가 올바르지 않아요. 설정에서 다시 확인하세요.';
  if (status === 403) return 'API Key 권한이 없어요. Key의 웹사이트 제한과 Gemini API 사용 설정을 확인하세요.';
  if (status === 404) return `모델 '${model}'을 찾을 수 없어요. 설정에서 모델명을 확인하세요.`;
  if (status === 429) return 'Gemini 사용 한도를 넘었어요. 잠시 뒤 다시 시도하세요.';
  if (status >= 500) return 'Gemini 서버가 잠시 불안정해요. 다시 시도하세요.';
  return `Gemini 요청 오류(${status}): ${raw.slice(0, 160)}`;
}

export async function callGemini(model, body, { signal, timeout = 90000 } = {}) {
  const { apiKey } = getDevice();
  if (!apiKey) throw new GeminiError('설정(⚙️)에서 Gemini API Key를 먼저 입력하세요.', { reason: 'NO_KEY' });
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  if (signal?.aborted) ctl.abort();
  signal?.addEventListener('abort', onAbort);
  const timer = setTimeout(onAbort, timeout);
  try {
    const r = await fetch(`${BASE}${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const raw = j.error?.message || r.statusText || '';
      const reason = j.error?.details?.find((d) => d.reason)?.reason || '';
      throw new GeminiError(explain(r.status, reason, raw, model), { status: r.status, reason, raw });
    }
    return j;
  } catch (e) {
    if (e instanceof GeminiError) throw e;
    if (signal?.aborted) throw new DOMException('중단됨', 'AbortError');
    if (ctl.signal.aborted) throw new GeminiError('응답이 너무 오래 걸려요. 다시 시도하세요.', { reason: 'TIMEOUT' });
    throw new GeminiError('네트워크에 연결할 수 없어요. 인터넷 연결을 확인하세요.', { reason: 'NETWORK' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// JSON 스키마로 답을 받는다.
export async function askJson({ model, system, parts, schema, level = 'LOW', signal }) {
  const generationConfig = { responseMimeType: 'application/json', responseJsonSchema: schema };
  if (/^gemini-([3-9]|\d\d)/.test(model)) generationConfig.thinkingConfig = { thinkingLevel: level };
  const j = await callGemini(model, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig,
  }, { signal });
  const c = j.candidates?.[0];
  const text = (c?.content?.parts || []).filter((p) => !p.thought && p.text).map((p) => p.text).join('');
  if (!text || (c?.finishReason && c.finishReason !== 'STOP')) {
    throw new GeminiError(`AI가 답을 끝내지 못했어요(${j.promptFeedback?.blockReason || c?.finishReason || '빈 응답'}). 다시 시도하세요.`);
  }
  try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { throw new GeminiError('AI 응답을 읽지 못했어요. 다시 시도하세요.'); }
}

export async function testKey(model) {
  const j = await callGemini(model, { contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }] }, { timeout: 30000 });
  return !!j.candidates;
}
