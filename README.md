# AI 영어 선생님 · OPIc IM3

2월 시험까지 출석·진도·빠뜨린 훈련을 챙기고, 하루 25분 루틴을 옆에서 같이 진행하는 1:1 AI 코치 웹앱입니다.
React + Vite + Tailwind CSS로 만들었고, 안드로이드 Chrome PWA(폰·태블릿)에 맞췄습니다.

## 바로 실행해 보기

Node.js 22 이상이 필요합니다.

```bash
npm install
npm run dev
```

Firebase 설정 없이도 **이 기기 전용 모드**로 모든 화면이 동작합니다.
마이크는 HTTPS 주소나 `localhost`에서만 쓸 수 있으므로, 폰에서 녹음까지 써 보려면 아래처럼 배포하세요.

## 1. Gemini API Key

1. [Google AI Studio](https://aistudio.google.com/apikey)에서 API Key를 만듭니다.
2. 앱의 설정에 붙여넣고 **연결 확인**을 누릅니다. **기기마다 한 번씩** 입력합니다.

Key는 그 기기의 브라우저에만 저장되고 Firestore, 백업 파일, 소스 코드에 들어가지 않습니다.
Google Cloud 콘솔 → 사용자 인증 정보에서 Key에 **웹사이트 제한**(배포 주소)과 **API 제한**(Generative Language API)을 걸어 두세요.

| 용도 | 기본 모델 |
| --- | --- |
| 미리듣기, Eva 질문 | `gemini-3.8-flash-lite-tts` |
| 발음 평가, 코칭, 문서 정리 | `gemini-3.8-flash` |

- 음성은 IndexedDB에 저장해 같은 문장을 다시 들을 때 API를 부르지 않습니다. 재생 속도를 바꿔도 같은 음성을 씁니다.
- Key가 없거나 오류·한도 초과면 안드로이드 기본 음성(Web Speech)으로 읽습니다.
- Key가 없으면 발음 채점은 안 되고, 브리핑은 기록 숫자로만 만든 기본 진단이 나옵니다.

## 2. Firebase 설정 (폰·태블릿 동기화)

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트를 만듭니다. Google 애널리틱스는 꺼도 됩니다.
2. **Authentication → 시작하기 → Google**을 사용 설정하고 지원 이메일을 고릅니다.
3. **Firestore Database → 데이터베이스 만들기**에서 프로덕션 모드, 위치 `asia-northeast3`(서울)을 고릅니다.
4. Firestore의 **규칙** 탭에 이 저장소의 `firestore.rules` 내용을 붙여넣고 **게시**합니다. 본인 데이터만 읽고 쓸 수 있게 하는 규칙이라 꼭 필요합니다.
5. **프로젝트 설정 → 일반 → 내 앱 → 웹(`</>`)** 앱을 추가하고 `firebaseConfig` 값을 확인합니다.
6. `.env.example`을 `.env`로 복사해 값을 채우고 `npm run dev`를 다시 실행합니다.

```bash
cp .env.example .env
```

처음 로그인하면 7개 유형 스크립트가 Firestore에 자동으로 들어갑니다. 로그인 전에 연습한 기록은 화면의 **계정 기록에 합치기**로 더할 수 있습니다.

### Google Docs 가져오기 (선택)

1. Firebase와 **같은 프로젝트**의 [Google Cloud 콘솔](https://console.cloud.google.com/apis/library/drive.googleapis.com)에서 **Google Drive API**를 사용 설정합니다.
2. **Google 인증 플랫폼(OAuth 동의 화면) → 데이터 액세스**에서 `https://www.googleapis.com/auth/drive.readonly`를 추가합니다.
3. **대상 → 테스트 사용자**에 본인 Gmail을 추가합니다. "확인되지 않은 앱" 경고가 나오면 본인이 만든 앱이므로 고급 → 계속으로 진행합니다.

Drive 권한은 로그인할 때가 아니라 문서를 가져올 때만 물어봅니다. 이 설정이 번거로우면 문서 내용을 복사해 **직접 붙여넣기**로 가져와도 됩니다.
가져오기는 미리보기에서 고른 유형만 바꾸고, 연습 횟수와 점수는 그대로 둡니다.

## 3. 배포 (셋 중 하나)

### GitHub Pages (현재 사용 중)

저장소 **Settings → Pages → Source**를 **GitHub Actions**로 두면, 푸시할 때마다 `https://yuchoi-bb.github.io/EOP/`에 자동 배포됩니다.
Firebase 웹 설정값은 `.github/workflows/pages.yml`에 들어 있습니다. 다른 프로젝트로 바꾸려면 이 값을 고치고, 그 Firebase의 승인된 도메인에 `yuchoi-bb.github.io`를 추가하세요.

### Vercel

1. [vercel.com](https://vercel.com) → **Add New → Project**에서 이 저장소를 고릅니다.
2. **Environment Variables**에 `.env`의 `VITE_FIREBASE_*` 값 6개를 넣고 **Deploy**합니다. 값을 바꾸면 다시 배포해야 반영됩니다.
3. Firebase 콘솔 → **Authentication → 설정 → 승인된 도메인**에 배포 주소(예: `my-opic.vercel.app`)를 추가합니다. 빠뜨리면 로그인이 안 됩니다.

### Firebase Hosting

`.env`를 채운 상태에서 실행합니다. 도메인 승인은 자동입니다.

```bash
npx firebase-tools login
```

```bash
npm run build
```

```bash
npx firebase-tools deploy --only hosting,firestore:rules --project 내-프로젝트-ID
```

## 4. 안드로이드에 설치

1. Chrome으로 배포 주소를 엽니다.
2. 메뉴(⋮) → **홈 화면에 추가 → 설치**를 누릅니다.
3. 첫 녹음 때 마이크를 허용하고, 설정에 Gemini API Key를 넣습니다.

### APK로 설치 (선택)

`android/`는 배포한 웹앱을 Chrome으로 전체 화면 실행하는 TWA 프로젝트입니다. 웹앱을 다시 배포하면 APK를 새로 깔지 않아도 내용이 바뀝니다.
JDK 21, Gradle 8.14, Android SDK 36이 필요하고, 서명 키는 환경 변수로만 넣습니다. **서명 키와 비밀번호는 저장소에 올리지 마세요.**

```bash
export OPIC_KEYSTORE=/경로/opic-release.jks OPIC_KEYSTORE_PASSWORD=비밀번호
```

`android/version.properties`의 두 값을 올린 뒤 실행하면 새 APK와 `latest.json`이 `public/apk/`에 생깁니다. 커밋해서 배포하면 끝입니다.

```bash
android/release.sh yuchoi-bb.github.io /EOP/
```

### 자동 업데이트

- **화면·기능**: 앱을 열 때, 돌아올 때, 1시간마다 새 배포를 확인하고 '오늘' 화면에서 스스로 새 버전으로 바뀝니다. 훈련 중에는 바꾸지 않습니다.
- **APK**: APK로 설치한 기기는 `apk/latest.json`을 확인해 새 버전을 버전마다 한 번 자동으로 내려받습니다. 안드로이드 보안 규칙 때문에 마지막 설치 버튼은 직접 눌러야 합니다.

`public/.well-known/assetlinks.json`의 지문이 서명 키와 맞고 배포 주소에서 열려야 주소창이 사라집니다. 키를 바꾸면 지문도 바꾸세요.
GitHub Pages 하위 경로 배포에서는 이 파일을 도메인 맨 위에 둘 수 없어 주소창이 보일 수 있습니다. 사용에는 지장이 없습니다.

### 앱에 넣어 둔 음성

기본 스크립트(영어·한글)와 기출 질문은 `public/voice/`에 AI 음성으로 미리 녹음해 두어 API Key 없이도 자연스럽게 읽습니다. 스크립트와 한글 해석은 설정에서 여자/남자 목소리를 고를 수 있습니다. 문장을 고치면 그 문장만 Gemini TTS(Key가 있을 때) 또는 기기 음성으로 읽습니다.
영어는 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)(Apache-2.0), 한국어는 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3)(OpenRAIL-M)로 만들었습니다. `src/data/seed.js`를 바꾸면 `tools/voice/list.mjs`와 `gen.py`로 다시 만들고 `src/data/voices.json`의 목록을 맞추세요. 같은 문장의 음성만 바꿨다면 `v`를 올리세요.

## 기록은 이렇게 셉니다

| 활동 | 연습 횟수(N/20) | 출석 |
| --- | --- | --- |
| 1·2단계 "1회 기록" | +1 | 부분 |
| 3단계 "끝까지 말했어요" | +1 | 부분 |
| 4단계 녹음(10초 이상, 소리가 잡힌 것) | +1 | 부분 |
| 25분 루틴을 4단계 녹음까지 완료 | 위 합계 | **완료** |
| 모의고사 완료 | 답변마다 +1 | **완료** |
| 버스 모드 훈련 1세트 | 무음 횟수로 따로 셈 | 부분 |
| 같은 날 버스 모드 훈련 + 블라인드 녹음 | 녹음만 +1 | **완료** |

- 6주 플랜은 시험 42일 전에 시작합니다. 시험일이 2027-02-15면 2027-01-04부터입니다.
- 녹음 파일(Before & After)과 음성 캐시는 용량 때문에 그 기기에만 남습니다. 점수와 횟수는 동기화됩니다.
- 등급과 점수는 AI 추정치이며 실제 OPIc 결과를 보장하지 않습니다.

## 되감기 암기

짧은 구절을 카세트처럼 되감아 반복하며 외웁니다. 구절 반복 → 이어 붙이기 → 한 문장 → 첫 글자만 보고 → 안 보고 먼저 말하기 → 앞 문장부터 이어서 순서로 저절로 진행됩니다. 구절은 `src/data/phrases.js`, 녹음에서 자르는 위치는 `src/data/cuts.json`(`tools/voice/phrases.mjs`와 `cuts.py`로 생성)에 있습니다. 직접 고친 문장은 자동으로 나누고 음성을 따로 읽습니다.

## 버스 모드(무음)

화면 위 **🚌 버스 모드** 버튼을 켜면 그 기기에서만 녹음 단계가 무음 훈련으로 바뀝니다. 마이크를 쓰지 않습니다.

- **무음 쉐도잉**: 한 문장 재생 → 3.5초 무음 → 다음 문장
- **문장 조립 퀴즈**: 섞인 4~5개 덩어리를 순서대로 탭
- **플래시카드**: 헷갈린 카드만 모아 재출제
- **3초 매칭 퀴즈**: 질문을 듣고 3초 안에 유형 선택

이동 전에 와이파이에서 **연속 듣기 → 전체 음성 미리 저장하기**를 눌러 두면 데이터 없이도 끊기지 않습니다. 매칭 퀴즈의 질문 음성은 한 번 들은 것부터 저장됩니다.

## 개발

```bash
npm test
```

```
src/data/seed.js     최초 1회 심는 스크립트와 기출 질문
src/lib/store.js     저장소(로컬/클라우드 공통), 백업·복원
src/lib/firebase.js  로그인, Firestore 실시간 동기화, Drive 권한
src/lib/gemini.js    Gemini 호출   src/lib/coach.js  평가·브리핑·문서 정리 프롬프트
src/lib/tts.js       음성 캐시와 폴백   src/lib/recorder.js  녹음
src/lib/plan.js      6주 플랜·출석 계산   src/lib/bus.js  버스 모드 로직
src/components/      훈련 화면 부품   src/tabs/  4개 탭
```

Firestore 구조: `users/{uid}/` 아래 `meta`(설정·플랜·브리핑), `scripts`, `progress`, `attendance`, `evaluations`, `weakWords`.
