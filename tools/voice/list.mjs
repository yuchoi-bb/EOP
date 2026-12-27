// 미리 녹음할 문장 목록과 영어 발음기호를 만든다: node tools/voice/list.mjs <phonemizer가 설치된 폴더> > list.json
import { createRequire } from 'node:module';
import { COACH } from '../../src/data/coachLines.js';
import { SEED_SCRIPTS } from '../../src/data/seed.js';
import { allLines, layoutScript, plain } from '../../src/lib/text.js';
import { clean, voiceId } from '../../src/lib/voiceId.js';

const { phonemize } = await import(createRequire(`${process.argv[2]}/x.js`).resolve('phonemizer'));
// espeak 표기를 Kokoro가 학습한 표기로 바꾼다
const MAP = [['ʔˌn̩', 'ʔn'], ['aɪ', 'I'], ['aʊ', 'W'], ['dʒ', 'ʤ'], ['eɪ', 'A'], ['ɔɪ', 'Y'], ['oʊ', 'O'], ['tʃ', 'ʧ'], ['əl', 'ᵊl'], ['ʲ', ''], ['ɚ', 'əɹ'], ['ɜː', 'ɜɹ'], ['r', 'ɹ'], ['x', 'k'], ['ç', 'k'], ['ɐ', 'ə'], ['ɬ', 'l'], ['ɾ', 'T'], ['ː', ''], ['̩', ''], ['̃', '']];
// espeak가 글자 그대로는 어색하게 읽는 표기
const SAY = [[/\bIU\b/g, 'eye you'], [/\b10K\b/g, 'ten K'], [/\b(\d+) p\.m\./g, '$1 PM'], [/\bEva\b/g, 'Ava'], [/100-meter/g, 'one hundred meter'], [/(\d+)-minute/g, '$1 minute']];
// 한국어는 숫자와 기호를 읽는 그대로 풀어 쓴다
const KO = [['100m', '백 미터'], ['10km', '십 킬로미터'], ['10~15분', '십 분에서 십오 분'], ['50%', '오십 퍼센트'], ['5시', '다섯 시'], ['7시', '일곱 시'], ['10년', '십 년'], ['5년', '오 년'], ['10분', '십 분'], ['6분', '육 분'], ['10번', '열 번'], ['2시간', '두 시간'], ['철인3종', '철인 삼종'], ['TV', '티비'], ['C조', '씨조']];
const koSay = (t) => KO.reduce((a, [x, y]) => a.replaceAll(x, y), t).replace(/[‘’']/g, '');
async function ipa(text) {
  let t = text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  for (const [a, b] of SAY) t = t.replace(a, b);
  const out = [];
  for (const part of t.split(/(\s*[;:,.!?—…]+\s*)/)) {
    if (!part) continue;
    if (/^[\s;:,.!?—…]+$/.test(part)) { out.push(part); continue; }
    let p = (await phonemize(part, 'en-us')).join(' ').trim();
    for (const [a, b] of MAP) p = p.replaceAll(a, b);
    out.push(p.replace(/ɹɹ+/g, 'ɹ').replace(/T(?=\s|$)/g, 't').replace(/ˈI jˈu|ˈI juː?/g, 'ˌI jˈu'));
  }
  // 약하게 읽으면 'I'가 들리지 않아 보조 강세를 준다
  return out.join('').trim().replace(/(^|\s)I(?=\s|$)/g, '$1ˌI');
}
const seen = new Map();
const add = (kind, raw) => { const text = clean(plain(raw)); if (text) seen.set(voiceId(kind, text), { kind, text }); };
for (const s of SEED_SCRIPTS) {
  // -m은 남자 목소리. Eva는 여자 목소리만 쓴다.
  for (const m of ['', '-m']) {
    allLines(s).forEach((l) => add(`script${m}`, l.raw));
    layoutScript(s).forEach((b) => add(`ko${m}`, b.ko));
  }
  s.questions.forEach((q) => add('eva', q.en));
}
for (const t of Object.values(COACH).flat()) { add('ko', t); add('ko-m', t); }
const list = [];
for (const [id, x] of seen) list.push({ id, ...x, ...(x.kind.startsWith('ko') ? { say: koSay(x.text) } : { ipa: await ipa(x.text) }) });
console.log(JSON.stringify(list, null, 1));
process.exit(0);
