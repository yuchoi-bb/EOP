// 모든 날짜 키는 기기 현지 시간 기준 'YYYY-MM-DD'.
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const parseDay = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const isDayKey = (key) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key || '')) return false;
  return dayKey(parseDay(key)) === key;
};

export const addDays = (key, n) => {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

// b - a (일)
export const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);

export const shortDate = (key) => {
  const d = parseDay(key);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export const mmss = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
