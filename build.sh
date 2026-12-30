#!/bin/sh
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf obj bin; mkdir -p obj bin
javac -encoding utf-8 --release 8 -cp $JAR -d obj src/com/huuhiep/quanly/*.java
dalvik-exchange --dex --output=bin/classes.dex obj
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A assets -I $JAR -F bin/u.apk
(cd bin && aapt add u.apk classes.dex >/dev/null)
zipalign -f 4 bin/u.apk bin/a.apk
apksigner sign --ks quanly.keystore --ks-pass file:matkhau-keystore.txt --out QuanLy-by-HuuHiep.apk bin/a.apk
