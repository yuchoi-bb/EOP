// '**핵심**' 표기를 [{text, bold}] 조각으로 나눈다.
export function segments(raw = '') {
  return raw
    .split('**')
    .map((text, i) => ({ text, bold: i % 2 === 1 }))
    .filter((s) => s.text);
}

export const plain = (raw = '') => raw.replaceAll('**', '');

// 문단을 실제 문장 단위로 나눈다. 볼드가 문장 경계에 걸리면 양쪽을 다시 닫아 준다.
const ABBR = /\b(?:[ap]\.m|Mr|Mrs|Ms|Dr|vs|etc|e\.g|i\.e)\.$/i;
export function splitSentences(raw = '') {
  const out = [];
  let buf = '';
  const re = /[.!?]+["”’)]*(?:\*\*)?(?=\s|$)/g;
  let last = 0;
  let m;
  while ((m = re.exec(raw))) {
    const end = m.index + m[0].length;
    const piece = raw.slice(last, end);
    const rest = raw.slice(end).trimStart();
    if (rest && ABBR.test(plain(piece).trim()) ) continue;
    out.push(piece.trim());
    last = end;
  }
  buf = raw.slice(last).trim();
  if (buf) out.push(buf);
  let open = false;
  return out.map((s) => {
    let t = open ? `**${s}` : s;
    open = (t.split('**').length - 1) % 2 === 1;
    if (open) t += '**';
    return t.replace(/^\*\*\*\*/, '').trim();
  }).filter((s) => plain(s).trim());
}

// 문장을 단어로 나눈다. 단어 안의 문장부호는 그대로 붙어 있다.
export function toWords(raw = '') {
  const words = [];
  let cur = null;
  for (const seg of segments(raw)) {
    for (const ch of seg.text) {
      if (/\s/.test(ch)) { cur = null; continue; }
      if (!cur) { cur = { text: '', bold: false }; words.push(cur); }
      cur.text += ch;
      if (seg.bold) cur.bold = true;
    }
  }
  return words;
}

// 스크립트 전체를 문단 → 문장 → 단어로 펼치고, 단어에 전역 번호(i)를 준다.
export function layoutScript(script) {
  let i = 0;
  let line = 0;
  return (script?.sentences || []).map((block, b) => ({
    b,
    ko: block.ko,
    lines: splitSentences(block.en).map((raw) => ({
      line: line++,
      b,
      raw,
      text: plain(raw),
      words: toWords(raw).map((w) => ({ ...w, i: i++ })),
    })),
  }));
}

export const allLines = (script) => layoutScript(script).flatMap((b) => b.lines);
export const allWords = (script) => allLines(script).flatMap((l) => l.words);

export const normWord = (w = '') =>
  w.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9'-]/g, '').replace(/^['-]+|['-]+$/g, '');

// AI가 돌려준 {index, word}를 실제 단어 번호에 맞춘다.
// 번호와 단어가 어긋나면 가장 가까운 같은 단어를 찾고, 없으면 버린다.
export function alignIssues(script, issues = []) {
  const words = allWords(script);
  const map = {};
  for (const it of issues) {
    const target = normWord(it.word);
    if (!target) continue;
    let idx = Number.isInteger(it.index) ? it.index : -1;
    if (normWord(words[idx]?.text) !== target) {
      const hits = words.filter((w) => normWord(w.text) === target).map((w) => w.i);
      if (!hits.length) continue;
      idx = hits.reduce((a, b) => (Math.abs(b - idx) < Math.abs(a - idx) ? b : a));
    }
    map[idx] = it.issue === 'missing' ? 'missing' : 'poor';
  }
  return map;
}
