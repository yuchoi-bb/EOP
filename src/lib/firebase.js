// Firebase 연동. 환경 변수가 있을 때만 동적으로 불러온다.
import { initializeApp } from 'firebase/app';
import {
  getAuth, connectAuthEmulator, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithCredential, signInWithPopup, signOut,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, increment, initializeFirestore, limit, onSnapshot, orderBy,
  persistentLocalCache, persistentMultipleTabManager, query, runTransaction, setDoc, writeBatch, getDocs,
} from 'firebase/firestore';
import { attachCloud, clearLocalRecords, COLS, emptyData, getState, hasRecords, mergeOps, readLocal, seedData, setState, startLocal } from './store';

const env = import.meta.env;
const EMU = env.DEV && env.VITE_USE_EMULATORS === '1';
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
if (EMU) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
  window.__testSignIn = (email) =>
    signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true })));
}

const fail = (what) => (e) => setState({ error: `${what} 실패: ${friendly(e)}` });
function friendly(e) {
  const c = e?.code || '';
  if (c.includes('permission-denied')) return '권한이 없어요. Firestore 보안 규칙(firestore.rules)을 배포했는지 확인하세요.';
  if (c.includes('unavailable')) return '네트워크에 연결되지 않았어요.';
  if (c.includes('unauthorized-domain')) return 'Firebase 콘솔 → Authentication → 승인된 도메인에 이 주소를 추가하세요.';
  if (c.includes('popup-blocked')) return '팝업이 차단됐어요. Chrome에서 이 사이트의 팝업을 허용하세요.';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return '로그인 창이 닫혔어요.';
  if (c.includes('user-mismatch')) return '앱에 로그인한 계정과 같은 Google 계정을 선택하세요.';
  return e?.message || String(e);
}

// {__inc:n} → increment(n)
function encode(v) {
  if (Array.isArray(v)) return v;
  if (v && typeof v === 'object') {
    if ('__inc' in v) return increment(v.__inc);
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, encode(x)]));
  }
  return v;
}
const ref = (uid, col, id) => doc(db, 'users', uid, col, id);

async function commitChunks(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach((f) => f(b));
    await b.commit();
  }
}

// 최초 로그인이면 스크립트를 심는다. 트랜잭션이라 두 기기가 동시에 로그인해도 한 번만 실행된다.
async function ensureSeed(uid) {
  const infoRef = ref(uid, 'meta', 'info');
  const cached = await getDoc(infoRef).catch(() => null);
  if (cached?.data()?.seeded) return;
  const local = (await readLocal()) || seedData();
  const seed = Object.keys(local.scripts).length ? local : seedData();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(infoRef);
    if (snap.data()?.seeded) return;
    tx.set(infoRef, { ...seed.meta.info, seeded: true });
    if (seed.meta.settings) tx.set(ref(uid, 'meta', 'settings'), encode(seed.meta.settings));
    if (seed.meta.plan) tx.set(ref(uid, 'meta', 'plan'), encode(seed.meta.plan));
    for (const s of Object.values(seed.scripts)) tx.set(ref(uid, 'scripts', s.id), encode(s));
  });
}

export async function mergeLocal() {
  const uid = auth.currentUser?.uid;
  const local = await readLocal();
  if (!uid || !hasRecords(local)) { setState({ localPending: false }); return; }
  const ops = mergeOps(local, getState().data);
  await commitChunks(ops.map(([c, id, p]) => (b) => b.set(ref(uid, c, id), encode(p), { merge: true })));
  await clearLocalRecords();
  setState({ localPending: false });
}

let stops = [];
let session = 0;
async function startCloud(user) {
  const uid = user.uid;
  const mine = ++session;
  stops.forEach((f) => f());
  stops = [];
  attachCloud({
    write: (c, id, patch, replace) => setDoc(ref(uid, c, id), encode(patch), { merge: !replace }).catch(fail('동기화')),
    remove: (c, id) => deleteDoc(ref(uid, c, id)).catch(fail('삭제')),
    replaceAll: async (data) => {
      const ops = [];
      for (const c of COLS) {
        const cur = await getDocs(collection(db, 'users', uid, c));
        cur.forEach((d) => { if (!data[c][d.id]) ops.push((b) => b.delete(d.ref)); });
        for (const [id, v] of Object.entries(data[c])) ops.push((b) => b.set(ref(uid, c, id), encode(v)));
      }
      await commitChunks(ops);
    },
  });
  setState({
    mode: 'cloud', ready: false, data: emptyData(), error: '',
    user: { uid, name: user.displayName || user.email || '사용자', email: user.email, photo: user.photoURL },
  });
  try {
    await ensureSeed(uid);
  } catch (e) {
    if (mine === session) fail('초기 데이터 준비')(e);
  }
  if (mine !== session) return;
  const got = new Set();
  for (const c of COLS) {
    const base = collection(db, 'users', uid, c);
    const q = c === 'evaluations' ? query(base, orderBy('ts', 'desc'), limit(200)) : base;
    stops.push(onSnapshot(q, (snap) => {
      if (mine !== session) return;
      const docs = {};
      snap.forEach((d) => { docs[d.id] = d.data(); });
      got.add(c);
      setState({ data: { ...getState().data, [c]: docs }, ready: got.size === COLS.length });
    }, fail('실시간 동기화')));
  }
  const local = await readLocal();
  if (mine === session && hasRecords(local)) setState({ localPending: true });
}

export function initAuth() {
  onAuthStateChanged(auth, (user) => {
    if (user) startCloud(user);
    else {
      session++;
      stops.forEach((f) => f());
      stops = [];
      startLocal();
    }
  });
}

export async function login() {
  try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e) { throw new Error(friendly(e)); }
}
export const logout = () => signOut(auth);

// Drive 읽기 권한은 문서를 가져올 때만 따로 요청한다. 토큰은 메모리에만 둔다(약 1시간).
let drive = null;
export async function driveToken() {
  if (drive && drive.exp > Date.now()) return drive.token;
  const p = new GoogleAuthProvider();
  p.addScope('https://www.googleapis.com/auth/drive.readonly');
  try {
    const r = auth.currentUser ? await reauthenticateWithPopup(auth.currentUser, p) : await signInWithPopup(auth, p);
    const token = GoogleAuthProvider.credentialFromResult(r)?.accessToken;
    if (!token) throw new Error('Drive 권한을 받지 못했어요.');
    drive = { token, exp: Date.now() + 50 * 60000 };
    return token;
  } catch (e) { throw new Error(friendly(e)); }
}
export const forgetDriveToken = () => { drive = null; };
