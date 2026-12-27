#!/usr/bin/env bash
# 새 APK를 만들어 웹앱의 public/apk에 올린다. version.properties를 먼저 올리고 실행한다.
# 필요: ANDROID_HOME, OPIC_KEYSTORE, OPIC_KEYSTORE_PASSWORD  / 예: ./release.sh yuchoi-bb.github.io /EOP/
set -euo pipefail
cd "$(dirname "$0")"
host=$1; path=${2:-/}; shift $(( $# > 1 ? 2 : 1 ))
code=$(sed -n 's/^versionCode=//p' version.properties); name=$(sed -n 's/^versionName=//p' version.properties)
gradle -q :app:assembleRelease "-PappHost=$host" "-PappPath=$path" "$@"
out=../public/apk; file="ai-english-$name.apk"
mkdir -p $out; rm -f $out/*.apk
cp app/build/outputs/apk/release/app-release.apk "$out/$file"
sha=$(sha256sum "$out/$file" | cut -d' ' -f1)
printf '{ "versionCode": %s, "versionName": "%s", "file": "%s", "sha256": "%s" }\n' "$code" "$name" "$file" "$sha" > $out/latest.json
cat $out/latest.json
