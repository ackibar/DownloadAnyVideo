// Video İndirici motoru: http://127.0.0.1:7799 — yerel HTTP sunucusu ve API.
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";

const WIN = process.platform === "win32";
// Dosya/klasör açma: Mac `open`, Windows explorer.
const ac = (yol, goster = false) => WIN
  ? spawn("explorer.exe", goster ? [`/select,${yol}`] : [yol], { detached: true, stdio: "ignore" }).unref()
  : spawn("open", goster ? ["-R", yol] : [yol]);
const PS = (kod, o) => calistir("powershell.exe", ["-NoProfile", "-STA", "-Command", kod], o);
// Windows bildirimi: WinRT toast (kur.ps1'in kaydettiği "VideoIndirici" kimliğiyle; yoksa PowerShell adına), olmazsa tepsi balonu.
const WIN_BILDIRIM = `$b=$env:VI_BASLIK; $m=$env:VI_METIN
try {
  [void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime]
  [void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType=WindowsRuntime]
  $e=[Security.SecurityElement]; $x=New-Object Windows.Data.Xml.Dom.XmlDocument
  $x.LoadXml("<toast><visual><binding template='ToastGeneric'><text>$($e::Escape($b))</text><text>$($e::Escape($m))</text></binding></visual></toast>")
  $id = if (Test-Path 'HKCU:\\Software\\Classes\\AppUserModelId\\VideoIndirici') { 'VideoIndirici' } else { '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe' }
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($id).Show([Windows.UI.Notifications.ToastNotification]::new($x))
} catch {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $n=New-Object System.Windows.Forms.NotifyIcon; $n.Icon=[System.Drawing.SystemIcons]::Information; $n.Visible=$true
  $n.ShowBalloonTip(6000, $b, $m, 'Info'); Start-Sleep 7; $n.Dispose()
}`;
import { bilgiAl, calistir, kapakIndir } from "./ytdlp.mjs";
import { isEkle, isListesi, isBul, iptalEt, kaldir, bitenleriTemizle } from "./isler.mjs";
import { VARSAYILAN_DIL, dilSec, ts } from "./dil.mjs";

const PORT = 7799;
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARAYUZ = path.join(KOK, "arayuz");
const AYAR_DOSYASI = path.join(KOK, "ayarlar.json");

const VARSAYILAN = {
  dil: VARSAYILAN_DIL, // "tr" | "en"
  tema: "acik",       // "acik" (Braun Stone) | "koyu" (Braun Carbon)
  klasor: path.join(os.homedir(), "Downloads", "DownloadAnyVideo"),
  uyumlu: true,       // VP9/AV1/Opus gelirse HEVC/AAC MP4'e çevir (her yerde oynar)
  bolumGom: true,     // YouTube bölümlerini MP4 içine göm (--embed-chapters)
  kalite: "en-iyi",
  cerez: "",          // "", "chrome", "safari", "firefox", "brave", "edge"
  esZamanli: 3,
  muzikKlasoru: path.join(os.homedir(), "Downloads", "DownloadAnyVideo", "Audio"),
  mod: "video",       // arayüzün son açık sekmesi: "video" | "muzik"
  muzikBicim: "mp3",
  bildirim: true,
};
let ayar = { ...VARSAYILAN };
try { ayar = { ...VARSAYILAN, ...JSON.parse(fs.readFileSync(AYAR_DOSYASI, "utf8")) }; } catch {}
ayar.dil = dilSec(ayar.dil);
const ayarKaydet = () => fs.writeFileSync(AYAR_DOSYASI, JSON.stringify(ayar, null, 2));

const TURLER = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };

function gonder(res, kod, veri) {
  res.writeHead(kod, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(veri));
}

function govde(req) {
  return new Promise((coz, reddet) => {
    let v = "";
    req.on("data", d => { v += d; if (v.length > 1e6) req.destroy(); });
    req.on("end", () => { try { coz(v ? JSON.parse(v) : {}); } catch (e) { reddet(e); } });
  });
}

const yollar = {
  "GET /api/durum": async () => {
    let surum = null;
    try { surum = (await calistir("yt-dlp", ["--version"])).trim(); } catch {}
    return { ytdlp: surum, ayar };
  },
  "GET /api/ayarlar": async () => ayar,
  "POST /api/ayarlar": async g => {
    for (const k of Object.keys(VARSAYILAN)) if (k in g) ayar[k] = k === "dil" ? dilSec(g[k]) : g[k];
    ayarKaydet();
    return ayar;
  },
  "POST /api/klasor-sec": async g => {
    const anahtar = g.tur === "muzik" ? "muzikKlasoru" : "klasor";
    fs.mkdirSync(ayar[anahtar], { recursive: true });
    const yol = WIN ? (await PS("Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.FolderBrowserDialog; $d.SelectedPath=$env:VI_YOL; if($d.ShowDialog() -eq 'OK'){[Console]::Out.Write($d.SelectedPath)}", { zamanAsimi: 600000, env: { VI_YOL: ayar[anahtar] } }).catch(() => "")).trim() : (await calistir("osascript", ["-e", "on run argv", "-e",
      "POSIX path of (choose folder with prompt (item 1 of argv) default location (POSIX file (item 2 of argv)))", "-e", "end run",
      ts(ayar.dil, g.tur === "muzik" ? "muzikKlasorSec" : "videoKlasorSec"), ayar[anahtar]], { zamanAsimi: 600000 }).catch(() => "")).trim();
    if (yol) { ayar[anahtar] = yol.replace(/[\\/]$/, ""); ayarKaydet(); }
    return ayar;
  },
  // Panodaki metin (WKWebView'da pano okuma izin ister; motor pbpaste ile okur).
  "GET /api/pano": async () => ({ metin: (await (WIN ? PS("Get-Clipboard -Raw") : calistir("pbpaste", [])).catch(() => "")).trim().slice(0, 2000) }),
  "POST /api/bildir": async g => {
    const baslik = String(g.baslik || ts(ayar.dil, "uygAdi")).slice(0, 200);
    const metin = String(g.metin || "").slice(0, 300);
    if (ayar.bildirim && WIN) PS(WIN_BILDIRIM, { zamanAsimi: 20000, env: { VI_BASLIK: baslik, VI_METIN: metin } }).catch(() => {});
    if (ayar.bildirim && !WIN) calistir("osascript", ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", baslik, metin]).catch(() => {});
    return { ok: true };
  },
  "POST /api/bilgi": async g => bilgiAl(String(g.url || "").trim(), ayar),
  "POST /api/kapak": async g => {
    const url = String(g.url || "").trim();
    if (!/^https?:\/\//i.test(url)) throw new Error(ts(ayar.dil, "gecerliUrl"));
    const r = await kapakIndir(url, ayar);
    if (g.goster && r.dosya && fs.existsSync(r.dosya)) ac(r.dosya, true);
    return r;
  },
  "POST /api/indir": async g => {
    const url = String(g.url || "").trim();
    if (!/^https?:\/\//i.test(url)) throw new Error(ts(ayar.dil, "gecerliUrl"));
    return isEkle({ ...g, url }, ayar);
  },
  "GET /api/isler": async () => isListesi(),
  "POST /api/iptal": async g => ({ ok: iptalEt(g.id, ayar.dil) }),
  "POST /api/kaldir": async g => ({ ok: kaldir(g.id) }),
  "POST /api/temizle": async () => { bitenleriTemizle(); return { ok: true }; },
  "POST /api/goster": async g => {
    const is = isBul(g.id);
    const hedef = is?.dosyalar[0];
    if (hedef && fs.existsSync(hedef)) ac(hedef, true);
    else ac(is?.klasor || ayar.klasor);
    return { ok: true };
  },
  "POST /api/ac": async g => {
    const hedef = isBul(g.id)?.dosyalar[0];
    if (hedef && fs.existsSync(hedef)) ac(hedef);
    return { ok: Boolean(hedef) };
  },
  "POST /api/klasoru-ac": async g => {
    const k = g.tur === "muzik" ? ayar.muzikKlasoru : ayar.klasor;
    fs.mkdirSync(k, { recursive: true }); ac(k); return { ok: true };
  },
  "POST /api/guncelle": async () => {
    await (WIN ? calistir("yt-dlp", ["-U"], { zamanAsimi: 300000 }) : calistir("brew", ["upgrade", "yt-dlp"], { zamanAsimi: 300000 })).catch(e => {
      if (!/already installed|up-to-date/i.test(e.message)) throw e;
    });
    return { ytdlp: (await calistir("yt-dlp", ["--version"])).trim() };
  },
};

const sunucu = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  // Açık bir web sitesi bu motoru kullanamasın: Host yalnız yerel olabilir (DNS rebinding) ve her API çağrısı
  // özel başlık taşır.
  if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(req.headers.host)) { res.writeHead(403); return res.end(); }
  if (req.method === "OPTIONS") { res.writeHead(403); return res.end(); }
  if (u.pathname.startsWith("/api/")) {
    if (req.headers["x-video-indirici"] !== "1") return gonder(res, 403, { hata: ts(ayar.dil, "eksikBaslik") });
    const islev = yollar[`${req.method} ${u.pathname}`];
    if (!islev) return gonder(res, 404, { hata: ts(ayar.dil, "bulunamadi") });
    try {
      gonder(res, 200, await islev(req.method === "POST" ? await govde(req) : Object.fromEntries(u.searchParams)));
    } catch (e) {
      gonder(res, 400, { hata: e.message || String(e) });
    }
    return;
  }

  const dosya = path.join(ARAYUZ, path.normalize(u.pathname === "/" ? "/index.html" : u.pathname));
  if (!dosya.startsWith(ARAYUZ) || !fs.existsSync(dosya) || fs.statSync(dosya).isDirectory()) {
    res.writeHead(404); return res.end("Bulunamadı");
  }
  res.writeHead(200, { "Content-Type": TURLER[path.extname(dosya)] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(dosya).pipe(res);
});

sunucu.on("error", e => {
  if (e.code === "EADDRINUSE") { console.log(`Motor zaten çalışıyor: http://127.0.0.1:${PORT}`); process.exit(0); }
  throw e;
});
sunucu.listen(PORT, "127.0.0.1", () => console.log(`Video İndirici hazır: http://127.0.0.1:${PORT}`));
