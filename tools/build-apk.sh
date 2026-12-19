#!/bin/bash
# Build the Rayan Masr APK the way it must always be built:
#   minSdk 21, targetSdk 29, resources.arsc STORED + 4-byte aligned, v1+v2+v3 signed.
# Usage: tools/build-apk.sh BASE_APK OUT_APK
set -e
BASE="$1"; OUT="$2"; KS="${3:-/tmp/apk/rayan.jks}"; PF="${4:-/tmp/apk/ks_2line}"
BT="${BUILD_TOOLS:-/tmp/bt34/android-14}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

unzip -q "$BASE" -d "$WORK/apk"
rm -rf "$WORK/apk/META-INF"
cp "$REPO/v2/js/game.js" "$WORK/apk/assets/js/game.js"
cp "$REPO/v2/manifest.json" "$WORK/apk/assets/manifest.json"
cp "$REPO/v2/index.html" "$WORK/apk/assets/index.html"
cp "$REPO/v2/js/loader.js" "$WORK/apk/assets/js/loader.js"
cp "$REPO/v2/build-stamp.txt" "$WORK/apk/assets/build-stamp.txt" 2>/dev/null || true
cp -r "$REPO/v2/assets/audio/voices/." "$WORK/apk/assets/audio/voices/" 2>/dev/null || true

python3 - "$WORK/apk/AndroidManifest.xml" <<'PY'
import sys
p=sys.argv[1]
d=bytearray(open(p,'rb').read())
sig=bytes.fromhex('08000010'); i=0; vals=[]
while True:
    i=d.find(sig,i)
    if i<0: break
    vals.append((i, int.from_bytes(d[i+4:i+8],'little'))); i+=1
hit=None
for k,(pos,v) in enumerate(vals):
    if v==21 and k+1 < len(vals) and vals[k+1][1]==32:   # minSdk=21 then targetSdk=32
        hit=vals[k+1][0]+4; break
if hit is None:
    print('targetSdk already != 32, leaving it'); raise SystemExit(0)
d[hit:hit+4]=(29).to_bytes(4,'little')
open(p,'wb').write(bytes(d))
print('targetSdk -> 29')
PY

cd "$WORK/apk"
zip -qr -X "$WORK/u.apk" .
zip -q -0 -X "$WORK/u.apk" resources.arsc
"$BT/zipalign" -f -p 4 "$WORK/u.apk" "$WORK/a.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias rayan --ks-pass "file:$PF" --out "$OUT" "$WORK/a.apk"
"$BT/zipalign" -c -p 4 "$OUT" && echo "zipalign OK"
"$BT/apksigner" verify -v "$OUT" | head -4
"$BT/aapt2" dump badging "$OUT" | grep -E "^package|sdkVersion|targetSdk"
unzip -lv "$OUT" | grep resources.arsc
sha256sum "$OUT"
