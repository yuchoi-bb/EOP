"""list.json의 문장을 녹음해 public/voice/에 넣는다.
python gen.py <모델 폴더> <list.json> <출력 폴더>
모델 폴더: kokoro.onnx, voices/(kokoro-js의 *.bin), st/(Supertonic 3). 필요: onnxruntime sherpa-onnx numpy, ffmpeg"""
import json, os, subprocess, sys
import numpy as np, onnxruntime as ort, sherpa_onnx as so
M, LIST, OUT = sys.argv[1:4]
VOICE = {'script': 'af_heart', 'script-m': 'am_michael', 'eva': 'af_bella'}
VOCAB = {';':1,':':2,',':3,'.':4,'!':5,'?':6,'—':9,'…':10,'"':11,'(':12,')':13,' ':16,'A':24,'I':25,'O':31,'Q':33,'S':35,'T':36,'W':39,'Y':41,'ᵊ':42,'a':43,'b':44,'c':45,'d':46,'e':47,'f':48,'h':50,'i':51,'j':52,'k':53,'l':54,'m':55,'n':56,'o':57,'p':58,'q':59,'r':60,'s':61,'t':62,'u':63,'v':64,'w':65,'x':66,'y':67,'z':68,'ɑ':69,'ɐ':70,'ɒ':71,'æ':72,'ɔ':76,'ð':81,'ʤ':82,'ə':83,'ɛ':86,'ɜ':87,'ɡ':92,'ɪ':102,'ŋ':112,'θ':119,'ɹ':123,'ɾ':125,'ʃ':131,'ʧ':133,'ʊ':135,'ʌ':138,'ʒ':147,'ʔ':148,'ˈ':156,'ˌ':157,'ː':158,'ᵻ':177}
opt = ort.SessionOptions(); opt.intra_op_num_threads = 2
kokoro = None
def en(ipa, kind):
    global kokoro
    kokoro = kokoro or ort.InferenceSession(f'{M}/kokoro.onnx', opt)
    miss = {c for c in ipa if c not in VOCAB}
    if miss: raise SystemExit(f'모르는 발음기호 {miss}: {ipa}')
    ids = [VOCAB[c] for c in ipa]
    style = np.fromfile(f"{M}/voices/{VOICE[kind]}.bin", dtype=np.float32).reshape(-1, 1, 256)[len(ids)]
    return kokoro.run(None, {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': style, 'speed': np.array([1], np.float32)})[0].ravel(), 24000
tts = None
KO_SID = {'ko': 0, 'ko-m': 5}
def ko(text, sid):
    global tts
    if not tts:
        c = so.OfflineTtsConfig(); s = c.model.supertonic; d = f'{M}/st/'
        s.duration_predictor, s.text_encoder, s.vector_estimator, s.vocoder = d+'duration_predictor.onnx', d+'text_encoder.onnx', d+'vector_estimator.onnx', d+'vocoder.onnx'
        s.tts_json, s.unicode_indexer, s.voice_style = d+'tts.json', d+'unicode_indexer.bin', d+'voice.bin'
        c.model.num_threads = 2; tts = so.OfflineTts(c)
    g = so.GenerationConfig(); g.sid = sid; g.num_steps = 16; g.speed = 1.0; g.extra = {'lang': 'ko'}
    a = tts.generate(text, g); return np.array(a.samples, np.float32), a.sample_rate
def save(x, sr, path):
    loud = np.where(np.abs(x) > 0.01)[0]
    x = x[max(0, loud[0] - int(.06*sr)): loud[-1] + int(.18*sr)]
    # 문장마다 크기가 같게 맞춘다. 폰 호환성이 가장 좋은 MP3로 저장.
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af','loudnorm=I=-17:TP=-1.5:LRA=11','-ar','24000','-b:a','64k',path], input=x.astype('<f4').tobytes(), check=True)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); only = os.environ.get('ONLY', '').split()
    for i, q in enumerate(json.load(open(LIST))):
        p = f"{OUT}/{q['id']}.mp3"
        if os.path.exists(p) or (only and q['id'] not in only): continue
        save(*(ko(q['say'], KO_SID[q['kind']]) if q['kind'] in KO_SID else en(q['ipa'], q['kind'])), p); print(i, q['kind'], q['text'][:50], flush=True)
