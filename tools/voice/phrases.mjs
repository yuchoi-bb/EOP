// 녹음에서 자를 조각 목록을 만든다: node tools/voice/phrases.mjs > ph.json  (cuts.py의 입력)
import { SEED_SCRIPTS } from '../../src/data/seed.js';
import { parts, phrases } from '../../src/lib/phrases.js';
import { allLines, plain } from '../../src/lib/text.js';
import { clean, voiceId } from '../../src/lib/voiceId.js';

const out = {};
for (const s of SEED_SCRIPTS) for (const l of allLines(s)) for (const k of ['script', 'script-m']) out[voiceId(k, clean(plain(l.raw)))] = parts(phrases(l.raw)).list;
console.log(JSON.stringify(out));
