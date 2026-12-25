import { describe, expect, it } from 'vitest';
import { SEED_SCRIPTS } from '../data/seed';
import { addDays, diffDays, isDayKey } from './dates';
import { alignIssues, allLines, allWords, plain, segments, splitSentences } from './text';
import { dayStatus, missedDays, overallProgress, planItems, planStart, streak, todayPlan } from './plan';
import { emptyData, inc, mergeDoc, mergeOps, seedData, validateBackup } from './store';
import { docIdOf, learningLog, localBriefing, shapeEvaluation } from './coach';

import { chunkSentence, makeCards, pairLines, scramble } from './bus';

const scripts = Object.fromEntries(SEED_SCRIPTS.map((s) => [s.id, s]));

describe('seed', () => {
  it('7개 유형 · 21개 질문 · 볼드 짝이 맞는다', () => {
    expect(SEED_SCRIPTS.map((s) => s.no)).toEqual([1, 2, 3, 4, 5, 7, 8]);
    for (const s of SEED_SCRIPTS) {
      expect(s.keywords).toHaveLength(4);
      expect(s.sentences).toHaveLength(4);
      expect(s.questions).toHaveLength(3);
      for (const x of s.sentences) expect((x.en.split('**').length - 1) % 2).toBe(0);
    }
  });
});

describe('text', () => {
  it('문장 분리: 약어는 자르지 않고 볼드를 다시 닫는다', () => {
    expect(splitSentences('Every **Wednesday at 5 p.m.**, I swim. It is hard!')).toEqual(['Every **Wednesday at 5 p.m.**, I swim.', 'It is hard!']);
    expect(splitSentences('Also, **I join.** **I even ran!** I’m proud.')).toEqual(['Also, **I join.**', '**I even ran!**', 'I’m proud.']);
    expect(splitSentences('**One. Two** three.')).toEqual(['**One.**', '**Two** three.']);
    expect(splitSentences('Meet at 7 p.m. on Friday.')).toHaveLength(1);
  });
  it('모든 시드에서 분리 전후 글자가 같고 단어 번호가 연속이다', () => {
    for (const s of SEED_SCRIPTS) {
      expect(allLines(s).map((l) => l.text).join(' ')).toBe(s.sentences.map((x) => plain(x.en)).join(' '));
      expect(allWords(s).map((w) => w.i)).toEqual(allWords(s).map((_, i) => i));
      for (const l of allLines(s)) expect((l.raw.split('**').length - 1) % 2).toBe(0);
    }
  });
  it('segments', () => expect(segments('a **b** c')).toEqual([{ text: 'a ', bold: false }, { text: 'b', bold: true }, { text: ' c', bold: false }]));
  it('AI 지적 단어를 가까운 실제 단어에 맞춘다', () => {
    const w = allWords(scripts.t1);
    const gym = w.find((x) => x.text === 'gym').i;
    expect(alignIssues(scripts.t1, [{ index: gym + 2, word: 'Gym', issue: 'mispronounced' }])).toEqual({ [gym]: 'poor' });
    expect(alignIssues(scripts.t1, [{ index: 1, word: 'banana', issue: 'missing' }])).toEqual({});
  });
});

describe('plan', () => {
  const base = { scripts, progress: {}, examDate: '2027-02-15' };
  it('날짜', () => {
    expect(planStart('2027-02-15')).toBe('2027-01-04');
    expect(diffDays('2026-12-25', '2027-02-15')).toBe(52);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(isDayKey('2027-02-30')).toBe(false);
  });
  it('주차별 배정', () => {
    expect(todayPlan({ ...base, today: '2026-12-25' }).phase).toBe(null);
    const p1 = Array.from({ length: 14 }, (_, i) => todayPlan({ ...base, today: addDays('2027-01-04', i) }).types[0]);
    expect(p1).toEqual(['t1', 't1', 't2', 't2', 't3', 't3', 't4', 't4', 't5', 't5', 't7', 't7', 't8', 't8']);
    expect(todayPlan({ ...base, today: '2027-01-18' }).types).toEqual(['t1', 't2', 't3']);
    expect(todayPlan({ ...base, today: '2027-01-19' }).types).toEqual(['t4', 't5', 't7']);
    expect(todayPlan({ ...base, today: '2027-02-01' }).phase.id).toBe('p3');
    expect(todayPlan({ ...base, today: '2027-02-14' }).mock).toBe(true);
    expect(todayPlan({ ...base, scripts: {}, today: '2027-01-10' }).types).toEqual([]);
  });
  it('출석·진행률', () => {
    const a = { '2027-01-04': { done: true }, '2027-01-05': { done: true }, '2027-01-07': {} };
    expect(streak(a, '2027-01-06')).toBe(2);
    expect(streak(a, '2027-01-07')).toBe(0);
    expect(dayStatus(a, '2027-01-07', '2027-01-01', '2027-01-08')).toBe('partial');
    expect(missedDays(a, '2027-01-03', '2027-01-08')).toEqual(['2027-01-06', '2027-01-03']);
    expect(overallProgress(scripts, { t1: { count: 50 } })).toBe(14);
  });
  it('체크리스트는 자동 판정하고 수동 값이 우선', () => {
    const it2 = planItems({ ...base, progress: { t1: { count: 20, bestPron: 86 }, t2: { count: 20, bestPron: 80 } }, attendance: {}, checks: { 'p1-t2': false } });
    expect(it2.p2.map((x) => x.checked).slice(0, 2)).toEqual([true, false]);
    expect(it2.p1.map((x) => x.checked).slice(0, 3)).toEqual([true, false, false]);
  });
});

describe('store', () => {
  it('mergeDoc: 증가·중첩', () => {
    expect(mergeDoc({ n: 2, a: { x: 1 } }, { n: inc(3), a: { y: 2 } })).toEqual({ n: 5, a: { x: 1, y: 2 } });
  });
  it('로컬→클라우드 병합은 횟수를 더하고 최고점은 큰 값', () => {
    const l = emptyData(); const r = emptyData();
    l.progress.t1 = { count: 3, bestScore: 70, lastAt: '2027-01-02' };
    r.progress.t1 = { count: 5, bestScore: 80, lastAt: '2027-01-05' };
    const [, , p] = mergeOps(l, r)[0];
    expect(mergeDoc(r.progress.t1, p)).toMatchObject({ count: 8, bestScore: 80, lastAt: '2027-01-05' });
  });
  it('백업 검증', () => {
    expect(() => validateBackup({ foo: 1 })).toThrow();
    const d = seedData();
    expect(Object.keys(validateBackup({ app: 'opic-im3-coach', data: JSON.parse(JSON.stringify(d)) }).scripts)).toHaveLength(7);
  });
});

describe('coach', () => {
  it('평가 결과 정리', () => {
    const w = allWords(scripts.t1);
    const at = (t) => w.find((x) => x.text.startsWith(t)).i;
    const r = shapeEvaluation({
      estimated_level: 'IM3', overall_score: 140, pronunciation_score: 80.4, fluency_score: 70, completeness_score: 60,
      word_issues: [{ index: at('favorite'), word: 'favorite', issue: 'mispronounced' }, { index: at('the'), word: 'the', issue: 'missing' }],
      missing_lines: [2, 99], tips: [], comment: '',
    }, scripts.t1);
    expect(r).toMatchObject({ overall_score: 100, pronunciation_score: 80, weak: ['favorite'], missingLines: [2] });
    expect(() => shapeEvaluation({ no_speech: true }, scripts.t1)).toThrow();
  });
  it('기본 브리핑은 빠뜨린 유형을 짚는다', () => {
    const d = seedData();
    d.progress = { t1: { count: 5 }, t2: { count: 5 }, t3: { count: 5 }, t4: { count: 5 }, t5: { count: 2 }, t7: { count: 5 }, t8: { count: 5 } };
    const b = localBriefing(learningLog(d, '2027-01-10'));
    expect(b.gaps[0]).toContain('유형 5');
    expect(b.gaps[0]).toContain('2회');
  });
  it('문서 링크에서 ID 추출', () => expect(docIdOf('https://docs.google.com/document/d/1AzbaclKoGop9Piobsv7fPCdycARxeGqpBH2xwWR_QSE/edit')).toBe('1AzbaclKoGop9Piobsv7fPCdycARxeGqpBH2xwWR_QSE'));
});

describe('버스 모드', () => {
  it('청크는 4~5개이고 이으면 원문과 같다', () => {
    let n = 0;
    for (const s of SEED_SCRIPTS) for (const l of allLines(s)) {
      const c = chunkSentence(l.text);
      if (!c) { expect(l.words.length).toBeLessThan(6); continue; }
      n++;
      expect([4, 5]).toContain(c.length);
      expect(c.join(' ')).toBe(l.text);
      expect(scramble(c).map((x) => x.i)).not.toEqual(c.map((_, i) => i));
    }
    expect(n).toBeGreaterThan(50);
  });
  it('한글 문장이 영어 문장과 짝지어진다', () => {
    const p = pairLines(scripts.t1);
    expect(p[2]).toMatchObject({ text: 'It is very large and clean, and it even has a swimming pool inside.', ko: '아주 넓고 깨끗하고, 안에 수영장도 있어.' });
    expect(makeCards(scripts.t1, 'kw')).toHaveLength(4);
    for (const s of SEED_SCRIPTS) for (const c of makeCards(s, 'ko')) expect(c.back).not.toContain('**');
  });
  it('무음 훈련은 부분 출석이고 브리핑이 저녁 녹음을 처방한다', () => {
    const d = seedData();
    d.attendance['2027-01-10'] = { day: '2027-01-10', bus: { shadow: 2, match: 1 } };
    const log = learningLog(d, '2027-01-10');
    expect(log.silent_training).toMatchObject({ needs_recording_today: true, last7days_sets: { '무음 쉐도잉': 2, '3초 매칭': 1 } });
    expect(dayStatus(d.attendance, '2027-01-10', '2027-01-01', '2027-01-10')).toBe('partial');
    expect(localBriefing(log).prescriptions[0]).toContain('저녁');
  });
});
