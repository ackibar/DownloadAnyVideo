// yt-dlp ile konuşan kısım: bağlantı bilgisi, kapak indirme ve indirme argümanları.
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { ts } from "./dil.mjs";

if (process.platform !== "win32") process.env.PATH = `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || "/usr/bin:/bin"}`;

export function calistir(komut, arg, { zamanAsimi = 120000, env, dil = "tr" } = {}) {
  const opt = { env };
  return new Promise((coz, reddet) => {
    const p = spawn(komut, arg, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true, env: { ...process.env, ...(opt.env || {}) } });
    let cikti = "", hata = "";
    const z = setTimeout(() => p.kill("SIGKILL"), zamanAsimi);
    p.stdout.on("data", d => (cikti += d));
    p.stderr.on("data", d => (hata += d));
    p.on("error", e => { clearTimeout(z); reddet(e); });
    p.on("close", kod => {
      clearTimeout(z);
      if (kod === 0) coz(cikti);
      else reddet(new Error(hataMetni(hata, dil) || ts(dil, "komutCikti", komut, kod)));
    });
  });
}

// yt-dlp'nin "ERROR: [site] id: ..." satırını kullanıcıya okunur hale getirir.
export function hataMetni(stderr, dil = "tr") {
  const satir = String(stderr).split("\n").filter(s => s.startsWith("ERROR:")).pop();
  if (!satir) return String(stderr).trim().split("\n").pop() || "";
  const m = satir.replace(/^ERROR:\s*(\[[^\]]+\]\s*)?([\w-]+:\s*)?/, "");
  if (/Sign in to confirm|logged-in|login required|cookies/i.test(m)) return ts(dil, "oturumGerekli");
  if (/Unsupported URL/i.test(m)) return ts(dil, "desteklenmiyor", m);
  if (/DRM/i.test(m)) return ts(dil, "drmKorumali");
  return m;
}

function cerezArg(ayar) {
  return [
    // Windows: çıktı borudayken yt-dlp ANSI kod sayfasıyla yazar ("Video İndirici" yolu bozulur); UTF-8'e zorla.
    ...(process.platform === "win32" ? ["--encoding", "utf-8"] : []),
    ...(ayar.cerez ? ["--cookies-from-browser", ayar.cerez] : []),
  ];
}

export async function bilgiAl(url, ayar) {
  const dil = ayar.dil || "tr";
  const cikti = await calistir("yt-dlp", ["-J", "--flat-playlist", "--no-warnings", ...cerezArg(ayar), url], { zamanAsimi: 90000, dil });
  const j = JSON.parse(cikti);
  if (j._type === "playlist") {
    return {
      tur: "liste",
      baslik: j.title || ts(dil, "oynatmaListesi"),
      kaynak: j.extractor_key,
      adet: (j.entries || []).length,
      kucukResim: j.thumbnails?.at(-1)?.url || j.entries?.[0]?.thumbnails?.at(-1)?.url || "",
      kaliteler: [2160, 1440, 1080, 720, 480],
    };
  }
  const bicimler = j.formats || [];
  const yukseklik = new Set();
  for (const b of bicimler) if (b.vcodec && b.vcodec !== "none" && b.height) yukseklik.add(b.height);
  if (!yukseklik.size && j.height) yukseklik.add(j.height);
  const sesVar = bicimler.some(b => b.acodec && b.acodec !== "none") || j.acodec !== "none";
  const altyaziVar = Boolean(Object.keys(j.subtitles || {}).length || Object.keys(j.automatic_captions || {}).length);
  const bolumSayisi = Array.isArray(j.chapters) ? j.chapters.length : 0;
  return {
    tur: "video",
    baslik: j.title || j.id,
    kaynak: j.extractor_key,
    yukleyen: j.uploader || j.channel || "",
    sure: j.duration || 0,
    kucukResim: j.thumbnail || "",
    kaliteler: [...yukseklik].sort((a, b) => b - a),
    sadeceSes: !yukseklik.size && sesVar,
    sesVar,
    altyaziVar,
    bolumSayisi,
  };
}

// En yüksek çözünürlüklü kapak görselini .jpg olarak indirir.
export async function kapakIndir(url, ayar) {
  const dil = ayar.dil || "tr";
  const klasor = ayar.klasor;
  fs.mkdirSync(klasor, { recursive: true });
  const onceki = new Set(fs.readdirSync(klasor));
  await calistir("yt-dlp", [
    "--skip-download", "--write-thumbnail", "--convert-thumbnails", "jpg",
    "--no-playlist", "--no-warnings", "--windows-filenames",
    "-P", klasor,
    "-o", "%(title).150B [thumbnail] [%(id)s].%(ext)s",
    ...cerezArg(ayar),
    url,
  ], { zamanAsimi: 60000, dil });
  const yeni = fs.readdirSync(klasor)
    .filter(f => !onceki.has(f) && /\.(jpe?g|png|webp)$/i.test(f))
    .map(f => path.join(klasor, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  return { ok: true, dosya: yeni || null, klasor };
}

// Müzik biçimleri. Kapak resmi gömülebilenler: wav dışındakiler.
export const SES = ["mp3", "m4a", "flac", "wav"];

// kalite: "en-iyi" | yükseklik sayısı | SES biçimlerinden biri
export function indirmeArgumanlari(is, ayar) {
  const a = [
    "--newline", "--progress", "--no-simulate", "--no-warnings", "--no-mtime",
    "--embed-metadata", "--windows-filenames", "--retries", "10", "--fragment-retries", "10",
    "-P", is.klasor,
    "--progress-template", "download:@@P %(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s|%(info.format_id)s",
    "--print", "before_dl:@@M %(title)s\t%(thumbnail)s\t%(playlist_index|)s\t%(n_entries|)s",
    "--print", "after_move:@@F %(filepath)s",
    ...cerezArg(ayar),
  ];
  const muzik = SES.includes(is.kalite);
  a.push("-o", is.liste
    ? "%(playlist_title).80B/%(playlist_index)03d - %(title).120B%(height& [{}p]|)s.%(ext)s"
    : muzik ? "%(title).150B.%(ext)s" : "%(title).150B [%(height)sp] [%(id)s].%(ext)s");
  a.push(is.liste ? "--yes-playlist" : "--no-playlist");
  if (is.aralik) a.push("--download-sections", "*" + is.aralik);

  if (muzik) {
    // En iyi ses akışı; M4A için kaynak zaten AAC ise yeniden kodlanmaz.
    a.push("-f", is.kalite === "m4a" ? "ba[ext=m4a]/ba/b" : "ba/b", "-x", "--audio-format", is.kalite);
    if (is.kalite === "mp3") a.push("--audio-quality", "320K");
    // Sanatçı yoksa kanal adı yazılır.
    a.push("--parse-metadata", "%(artist,creator,uploader)s:%(meta_artist)s");
    if (is.kalite !== "wav") {
      // Kapak: küçük resim kare kırpılıp albüm kapağı olarak gömülür.
      a.push("--embed-thumbnail", "--convert-thumbnails", "jpg",
        "--ppa", `ThumbnailsConvertor+FFmpeg_o:-c:v mjpeg -q:v 2 -vf crop="'if(gt(ih,iw),iw,ih)':'if(gt(iw,ih),ih,iw)'"`);
    }
    return [...a, is.url];
  }

  // Bölüm (chapter) işaretleri: varsayılan olarak MP4'e göm; istenirse bölümlere ayır.
  if (ayar.bolumGom !== false) a.push("--embed-chapters");
  if (is.bolumAyir && !is.liste) a.push("--split-chapters");

  // Altyazı (.srt): istenen diller için indir ve SRT'ye çevir.
  if (is.altyazi) {
    const diller = String(is.altyazi).replace(/[^a-zA-Z0-9,_-]/g, "") || (ayar.dil || "tr");
    a.push("--write-subs", "--write-auto-subs", "--sub-langs", diller, "--sub-format", "srt/best", "--convert-subs", "srt");
  }

  const h = Number(is.kalite) || 0;
  const s = h ? `[height<=${h}]` : "";
  if (is.uyumlu && !is.prores && !is.gif) {
    // Aynı çözünürlükte H.264 + AAC ve SDR olanı tercih et; yoksa en iyisini al, sonra dönüştürülür.
    a.push("-f", `bv*${s}[dynamic_range=SDR]+ba/bv*${s}+ba/b${s}/bv*+ba/b`);
    a.push("-S", `res${h ? ":" + h : ""},fps,vcodec:h264,acodec:aac`);
  } else {
    a.push("-f", `bv*${s}+ba/b${s}/bv*+ba/b`);
    if (h) a.push("-S", `res:${h}`);
  }
  return [...a, "--merge-output-format", "mp4", is.url];
}
