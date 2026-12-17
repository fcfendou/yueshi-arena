#!/usr/bin/env bash
# 月蚀祭坛 · 离线 APK 构建脚本
# 方式：本机 Android SDK + 虚拟 https 域 + WebView 拦截 assets（不走 Gradle、不联网）
# 用法：ARENA_JDK=/path/to/jdk ARENA_ANDROID_SDK=/path/to/android-sdk bash build.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
GAME="$(cd "$ROOT/.." && pwd)"
WORK="${ARENA_BUILD_DIR:-$ROOT/build-work}"
JDK="${ARENA_JDK:-${JAVA_HOME:-}}"
SDK="${ARENA_ANDROID_SDK:-${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}}"
if [ -z "$JDK" ] || [ -z "$SDK" ]; then
  echo "需要 JDK 11+ 与 Android SDK（platform 34 + build-tools 34.0.0）。"
  echo "请设置环境变量：ARENA_JDK=/path/to/jdk  ARENA_ANDROID_SDK=/path/to/android-sdk"
  exit 1
fi
BT="${ARENA_BUILD_TOOLS:-$SDK/build-tools/34.0.0}"
AJAR="${ARENA_ANDROID_JAR:-$SDK/platforms/android-34/android.jar}"
JAVA="$JDK/bin/java.exe"; [ -x "$JAVA" ] || JAVA="$JDK/bin/java"
JAVAC="$JDK/bin/javac.exe"; [ -x "$JAVAC" ] || JAVAC="$JDK/bin/javac"
KEYTOOL="$JDK/bin/keytool.exe"; [ -x "$KEYTOOL" ] || KEYTOOL="$JDK/bin/keytool"
KS="${ARENA_KEYSTORE:-$ROOT/arena.keystore}"
KS_PASS="${ARENA_KS_PASS:-arena123456}"
KS_ALIAS="${ARENA_KS_ALIAS:-arena}"
for f in "$BT/aapt2.exe" "$BT/zipalign.exe" "$BT/lib/d8.jar" "$BT/lib/apksigner.jar" "$AJAR"; do
  [ -f "$f" ] || { echo "缺少构建工具：$f"; exit 1; }
done
AAPT2="$BT/aapt2.exe"; [ -x "$AAPT2" ] || AAPT2="$BT/aapt2"
ZIPALIGN="$BT/zipalign.exe"; [ -x "$ZIPALIGN" ] || ZIPALIGN="$BT/zipalign"
OUT_NAME="月蚀祭坛-v1.0.apk"

cd "$ROOT"
rm -rf "$WORK" && mkdir -p "$WORK/classes" "$WORK/dex" "$WORK/game" "$ROOT/dist"

echo "① 收集游戏运行文件（index.html / css / js / vendor / assets）"
python - "$GAME" "$WORK/game" <<'PY'
import os, shutil, sys
src, dst = sys.argv[1], sys.argv[2]
shutil.copy2(os.path.join(src, "index.html"), os.path.join(dst, "index.html"))
for name in ["css", "js", "vendor", "assets"]:
    s = os.path.join(src, name)
    if os.path.isdir(s):
        shutil.copytree(s, os.path.join(dst, name), ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.log", "*.md"))
total = sum(len(f) for _, _, f in os.walk(dst))
size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(dst) for f in fs)
print(f"  staged {total} files, {size/1048576:.2f} MB")
PY

echo "② 编译资源"
"$AAPT2" compile --dir res -o "$WORK/res.zip"

echo "③ 链接清单 + 打入 assets"
"$AAPT2" link -o "$WORK/base.apk" -I "$AJAR" \
  --manifest AndroidManifest.xml -R "$WORK/res.zip" -A "$WORK/game" \
  --no-compress-regex '.*\.(png|jpg|jpeg|webp|gif|ttf|otf|woff|woff2|mp3|ogg|wav|mp4|webm|wasm)$' \
  --auto-add-overlay

echo "④ 编译 Java"
"$JAVAC" -encoding UTF-8 --release 11 -classpath "$AJAR" -d "$WORK/classes" \
  src/com/umi/arena/MainActivity.java

echo "⑤ d8 → classes.dex"
"$JAVA" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$AJAR" \
  --output "$WORK/dex" "$WORK/classes/com/umi/arena/"*.class

echo "⑥ 写入 classes.dex"
python - "$WORK" <<'PY'
import sys, zipfile
work = sys.argv[1]
with zipfile.ZipFile(work + '/base.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(work + '/dex/classes.dex', 'classes.dex')
PY

echo "⑦ 修复 Windows 下 aapt2 的 ZIP 本地头路径"
python tools/fix_apk_lfh.py "$WORK/base.apk"

echo "⑧ zipalign 4 字节对齐"
"$ZIPALIGN" -f -p 4 "$WORK/base.apk" "$WORK/aligned.apk"

if [ ! -f "$KS" ]; then
  echo "⑨ 生成本地签名证书 $KS"
  "$KEYTOOL" -genkeypair -keystore "$KS" -alias "$KS_ALIAS" -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -dname "CN=Arena Personal, OU=Umi, O=Umi, L=CN, C=CN" >/dev/null 2>&1
fi

echo "⑩ 签名"
"$JAVA" -Xms64m -Xmx768m -XX:+UseSerialGC -jar "$BT/lib/apksigner.jar" sign \
  --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --ks-key-alias "$KS_ALIAS" \
  --out "$WORK/arena-signed.apk" "$WORK/aligned.apk"

echo "⑪ 校验证书与包信息"
"$JAVA" -jar "$BT/lib/apksigner.jar" verify --print-certs "$WORK/arena-signed.apk" | head -6 || true
"$AAPT2" dump badging "$WORK/arena-signed.apk" | grep -E "^(package|sdkVersion|targetSdkVersion|application-label|launchable-activity)" || true

cp -f "$WORK/arena-signed.apk" "$ROOT/dist/$OUT_NAME"
cp -f "$WORK/arena-signed.apk" "$GAME/$OUT_NAME"
rm -f "$WORK/base.apk" "$WORK/aligned.apk" "$WORK/arena-signed.apk"
echo "✅ 产物：$ROOT/dist/$OUT_NAME"
ls -lh "$ROOT/dist/$OUT_NAME" "$GAME/$OUT_NAME"
