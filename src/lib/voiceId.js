// 앱에 넣어 둔 음성 파일의 이름. 문장이 한 글자라도 바뀌면 다른 이름이 되어 옛 음성을 틀지 않는다.
export const clean = (t) => t.replace(/\s+/g, ' ').trim();
export function voiceId(kind, text) {
  const s = `${kind}|${text}`;
  let a = 0xdeadbeef; let b = 0x41c6ce57; // cyrb53
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
