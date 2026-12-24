#!/usr/bin/env bash
# يبني APK و AAB موقّعين دون Gradle
set -euo pipefail
cd "$(dirname "$0")/.."
BT=${BUILD_TOOLS:-$HOME/.cache/android/android-15}
JAR=${ANDROID_JAR:-$HOME/.cache/android/android-35/android.jar}
BUNDLETOOL=${BUNDLETOOL:-$HOME/.cache/android/bundletool.jar}
VC=${VERSION_CODE:-1}; VN=${VERSION_NAME:-1.0}
KS=android/keystore/carrom.keystore; PASS=android/keystore/password.txt
W=$(mktemp -d)
OUT=android/www npx vite build >/dev/null
mkdir -p "$W/assets" "$W/obj" "$W/dex" "$W/base/manifest" "$W/base/dex" release
cp -r android/www "$W/assets/www"
if [ ! -f "$KS" ]; then
  head -c 18 /dev/urandom | base64 | tr -d '/+=' > "$PASS"
  keytool -genkeypair -keystore "$KS" -storepass:file "$PASS" -keypass:file "$PASS" -alias carrom -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Ultimate Carrom" >/dev/null 2>&1
fi
"$BT/aapt2" compile --dir android/res -o "$W/res.zip"
link() { "$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A "$W/assets" --min-sdk-version 21 --target-sdk-version 35 --version-code "$VC" --version-name "$VN" "$@" "$W/res.zip"; }
link -o "$W/base.apk"
javac -nowarn --release 8 -encoding UTF-8 -classpath "$JAR" -d "$W/obj" android/src/com/sadiq/carrom/*.java
"$BT/d8" --release --lib "$JAR" --min-api 21 --output "$W/dex" $(find "$W/obj" -name '*.class')
(cd "$W/dex" && zip -q "$W/base.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$W/base.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass file:"$PASS" --ks-key-alias carrom --out release/ULTIMATE-CARROM.apk "$W/aligned.apk"
rm -f release/ULTIMATE-CARROM.apk.idsig
"$BT/apksigner" verify release/ULTIMATE-CARROM.apk
# حزمة AAB لمتجر Google Play
link --proto-format -o "$W/proto.apk"
unzip -q "$W/proto.apk" -d "$W/proto"
cp "$W/proto/AndroidManifest.xml" "$W/base/manifest/"; cp "$W/dex/classes.dex" "$W/base/dex/"
cp -r "$W/proto/res" "$W/proto/assets" "$W/proto/resources.pb" "$W/base/"
(cd "$W/base" && zip -qr "$W/base.zip" .)
rm -f release/ULTIMATE-CARROM.aab
java -jar "$BUNDLETOOL" build-bundle --modules="$W/base.zip" --output=release/ULTIMATE-CARROM.aab
"$BT/apksigner" sign --ks "$KS" --ks-pass file:"$PASS" --ks-key-alias carrom --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled false --v3-signing-enabled false --v4-signing-enabled false release/ULTIMATE-CARROM.aab
java -jar "$BUNDLETOOL" validate --bundle=release/ULTIMATE-CARROM.aab >/dev/null
rm -rf "$W"
ls -l release
