import { existsSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SEED_SCRIPTS } from '../data/seed';
import { COACH } from '../data/coachLines';
import voices from '../data/voices.json';
import { allLines, layoutScript, plain } from './text';
import { clean, voiceId } from './voiceId';

it('기본 스크립트와 질문은 모두 미리 녹음한 음성이 있다', () => {
  const need = SEED_SCRIPTS.flatMap((s) => [...['', '-m'].flatMap((m) => [...allLines(s).map((l) => [`script${m}`, l.raw]), ...layoutScript(s).map((b) => [`ko${m}`, b.ko])]), ...s.questions.map((q) => ['eva', q.en])]);
  for (const t of Object.values(COACH).flat()) need.push(['ko', t], ['ko-m', t]);
  const ids = need.map(([k, t]) => voiceId(k, clean(plain(t))));
  expect(ids.filter((i) => !voices.ids.includes(i))).toEqual([]);
  expect(new Set(voices.ids).size).toBe(voices.ids.length);
  for (const i of voices.ids) expect(existsSync(`public/voice/${i}.mp3`) && statSync(`public/voice/${i}.mp3`).size > 4000).toBe(true);
});
