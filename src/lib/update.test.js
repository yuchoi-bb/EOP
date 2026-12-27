import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { detectApk } from './update';

it('APK 버전 감지', () => {
  expect(detectApk('?apk=2', '', null)).toBe(2);
  expect(detectApk('', 'android-app://app.opic.coach/', null)).toBe(1);
  expect(detectApk('', '', '2')).toBe(2);
  expect(detectApk('', 'android-app://com.kakao.talk/', null)).toBe(0);
});
it('올려 둔 APK가 version.properties, latest.json과 일치한다', () => {
  const v = readFileSync('android/version.properties', 'utf8');
  const j = JSON.parse(readFileSync('public/apk/latest.json', 'utf8'));
  expect(v).toContain(`versionCode=${j.versionCode}\n`);
  expect(v).toContain(`versionName=${j.versionName}\n`);
  expect(createHash('sha256').update(readFileSync(`public/apk/${j.file}`)).digest('hex')).toBe(j.sha256);
});
