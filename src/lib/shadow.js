// 쉐도잉 시간 계산. more: 따라 말할 시간을 더 주는 비율(%)
export const REPS = 3;
export const RATES = [0.8, 1, 1];
export const MORE = [[0, '기본'], [10, '+10%'], [20, '+20%'], [30, '+30%'], [50, '+50%'], [100, '2배']];

// 들은 시간(초)만큼 말할 시간을 준다
export const sayTime = (heard, more = 0) => Math.max(1.5, heard * 1.1 + 0.4) * (1 + more / 100);
// 글자 수로 어림한 원어민 읽기 시간(초). pace는 실제로 재생해 보고 얻은 보정값
const readTime = (raw, pace) => (raw.replace(/\*/g, '').length / 15 + 0.3) * pace;
export const estimate = (raw, rate) => readTime(raw, 1) / rate;
// from번째 문장부터 끝까지 세 번씩 하는 데 걸리는 시간(초)
export const shadowTime = (lines, { from = 0, more = 0, pace = 1 } = {}) => Math.ceil(
  lines.slice(from).reduce((sum, l) => sum + RATES.reduce((t, r) => { const h = readTime(l.raw, pace) / r; return t + h + sayTime(h, more); }, 0), 0),
);
