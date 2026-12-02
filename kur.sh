#!/bin/zsh
# Video İndirici kurulumu: araçları kurar ve ~/Applications/Video İndirici.app oluşturur.
set -e
KOK="${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

for arac in yt-dlp ffmpeg node; do
  if ! command -v $arac >/dev/null; then
    echo "→ $arac kuruluyor…"
    brew install --quiet $arac
  fi
done
echo "✓ yt-dlp $(yt-dlp --version), $(ffmpeg -hide_banner -version | head -1 | cut -d' ' -f1-3), node $(node -v)"

NODE="$(command -v node)"
UYG="$HOME/Applications/DownloadAnyVideo.app"

# Belgeler klasörü macOS'ta korumalı; arka planda çalışan motor oradan kod okuyamaz.
# Motor Application Support'a kopyalanır ve oradan çalışır (kodu değiştirince kur.sh'yi yeniden çalıştır).
CALISMA="$HOME/Library/Application Support/DownloadAnyVideo"
mkdir -p "$CALISMA"
rsync -a --delete "$KOK/sunucu/" "$CALISMA/sunucu/"
rsync -a --delete "$KOK/arayuz/" "$CALISMA/arayuz/"
# Eski motoru yalnız portundan bulup kapat (başka sunucu.mjs süreçlerine dokunma).
lsof -ti tcp:7799 -sTCP:LISTEN | xargs kill 2>/dev/null || true
mkdir -p "$HOME/Applications"

# Yerel Mac uygulaması (Swift + WKWebView): kendi penceresi, Dock simgesi ve menüsüyle açılır.
DERLE="$(mktemp -d)"
UYG_GECICI="$DERLE/DownloadAnyVideo.app"
mkdir -p "$UYG_GECICI/Contents/MacOS" "$UYG_GECICI/Contents/Resources"
echo "→ Uygulama derleniyor…"
swiftc -O -swift-version 5 -o "$UYG_GECICI/Contents/MacOS/DownloadAnyVideo" "$KOK/mac-uygulama/main.swift" \
  -framework Cocoa -framework WebKit
cat > "$UYG_GECICI/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleExecutable</key><string>DownloadAnyVideo</string>
  <key>CFBundleIdentifier</key><string>com.kibarlab.downloadanyvideo.app</string>
  <key>CFBundleName</key><string>DownloadAnyVideo</string>
  <key>CFBundleDisplayName</key><string>DownloadAnyVideo</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>2.0</string>
  <key>CFBundleVersion</key><string>2</string>
  <key>CFBundleIconFile</key><string>simge</string>
  <key>CFBundleDevelopmentRegion</key><string>tr</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.utilities</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>VINode</key><string>$NODE</string>
  <key>VICalisma</key><string>$CALISMA</string>
</dict></plist>
PLIST

swift "$KOK/mac-uygulama/simge.swift" "$DERLE/simge.png"
mkdir -p "$DERLE/s.iconset"
for b in 16 32 128 256 512; do
  sips -z $b $b "$DERLE/simge.png" --out "$DERLE/s.iconset/icon_${b}x${b}.png" >/dev/null
  sips -z $((b*2)) $((b*2)) "$DERLE/simge.png" --out "$DERLE/s.iconset/icon_${b}x${b}@2x.png" >/dev/null
done
iconutil -c icns "$DERLE/s.iconset" -o "$UYG_GECICI/Contents/Resources/simge.icns"
codesign --force -s - "$UYG_GECICI" 2>/dev/null || true

# Açık eski pencereyi kapat, yenisini yerine koy.
osascript -e 'tell application id "com.kibarlab.downloadanyvideo.app" to quit' 2>/dev/null || true
rm -rf "$UYG"
mv "$UYG_GECICI" "$UYG"
rm -rf "$DERLE"
touch "$UYG"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$UYG" 2>/dev/null || true

echo "✓ Uygulama hazır: $UYG"
echo "  Açmak için: open \"$UYG\""
