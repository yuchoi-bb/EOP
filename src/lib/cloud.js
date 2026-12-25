// Firebase 설정 유무에 따라 클라우드/로컬 시작을 고른다.
import { startLocal } from './store';
export const cloudConfigured = !!(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
let mod;
export const fb = () => (mod ??= import('./firebase'));
export async function boot() {
  if (!cloudConfigured) return startLocal();
  try { (await fb()).initAuth(); } catch (e) { console.error(e); await startLocal(); }
}
