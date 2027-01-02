# 녹음된 문장에서 구절 경계의 시각을 찾는다: cuts.py <작업 폴더(ph.json, w/m)> <mp3 폴더> <k> <n> → {id: [초, ...]}
import subprocess, numpy as np, json, sys, re, difflib
from faster_whisper import WhisperModel
V, D, k, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
m = WhisperModel(V + '/w/m', device='cpu', compute_type='int8', cpu_threads=1)
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
out = {}
def find(id, ph, prompt):
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/{id}.mp3', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'], capture_output=True, check=True).stdout, np.float32)
    dur = len(pcm) / 16000
    seg, _ = m.transcribe(pcm, language='en', beam_size=1, temperature=0, word_timestamps=True, condition_on_previous_text=False, initial_prompt=prompt)
    st, en, txt = [], [], ''
    for w in (w for s in seg for w in s.words):
        c = norm(w.word); txt += c
        for j in range(len(c)):
            st.append(w.start + (w.end - w.start) * j / len(c)); en.append(w.start + (w.end - w.start) * (j + 1) / len(c))
    want = norm(''.join(ph)); mp = {}
    for a, b, l in difflib.SequenceMatcher(None, want, txt, autojunk=False).get_matching_blocks():
        for j in range(l): mp[a + j] = b + j
    e = np.array([np.sqrt(np.mean(pcm[x:x + 320] ** 2)) for x in range(0, len(pcm) - 320, 80)])  # 5ms 간격
    cuts, pos, ok = [], 0, True
    for p in ph[:-1]:
        pos += len(norm(p))
        a, b = mp.get(pos - 1), mp.get(pos)
        if a is None and b is None: ok = False; break
        t0 = en[a] if a is not None else st[b]; t1 = st[b] if b is not None else en[a]
        lo, hi = max(0, min(t0, t1) - .09), min(dur, max(t0, t1) + .09)
        x = int(lo * 200); y = max(x + 1, int(hi * 200)); w = e[x:y]
        # 가장 조용한 구간의 가운데에서 자른다
        q = np.flatnonzero(w <= w.min() * 1.3 + 1e-4); cuts.append(round((x + float(np.median(q))) / 200 + .01, 3))
    b = [0, *cuts, dur]
    return cuts if ok and all(b[j + 1] - b[j] > .08 for j in range(len(b) - 1)) else None

only = sys.argv[5].split(',') if len(sys.argv) > 5 else None
for i, (id, ph) in enumerate(sorted(json.load(open(V + '/ph.json')).items())):
    if i % n != k or len(ph) < 2 or (only and id not in only): continue
    c = find(id, ph, ' '.join(ph)) or find(id, ph, None)  # 문장을 미리 알려 주면 가끔 엉뚱하게 받아쓴다
    if c: out[id] = c
    else: print('실패', id, ph, file=sys.stderr)
json.dump(out, open(f'{V}/cuts{k}.json', 'w'))
