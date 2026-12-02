// Premiere / QuickTime'ın açamadığı kodekleri (VP9, AV1, Opus) donanım kodlayıcısıyla HEVC/AAC'ye çevirir
// (Mac'te VideoToolbox, Windows'ta NVIDIA NVENC; NVENC yoksa yazılım H.264).
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { calistir } from "./ytdlp.mjs";
import { ts } from "./dil.mjs";

const UYUMLU_VIDEO = new Set(["h264", "hevc", "prores", "mjpeg"]);
const UYUMLU_SES = new Set(["aac", "mp3", "alac", "ac3", "eac3"]);

export async function incele(dosya) {
  const j = JSON.parse(await calistir("ffprobe", ["-v", "error", "-show_entries",
    "stream=codec_type,codec_name,height,color_transfer:format=duration", "-of", "json", dosya]));
  const v = j.streams.find(s => s.codec_type === "video" && s.codec_name !== "mjpeg" && s.codec_name !== "png");
  const s = j.streams.find(s => s.codec_type === "audio");
  return {
    video: v?.codec_name || null,
    yukseklik: v?.height || 0,
    hdr: ["smpte2084", "arib-std-b67"].includes(v?.color_transfer),
    ses: s?.codec_name || null,
    sure: Number(j.format?.duration) || 0,
  };
}

export function donusumGerekli(b) {
  const videoKotu = b.video && !UYUMLU_VIDEO.has(b.video);
  const sesKotu = b.ses && !UYUMLU_SES.has(b.ses) && !b.ses.startsWith("pcm_");
  return { videoKotu, sesKotu, gerekli: Boolean(videoKotu || sesKotu) };
}

function bitHizi(h) {
  if (h >= 2160) return "50M";
  if (h >= 1440) return "28M";
  if (h >= 1080) return "14M";
  return "8M";
}

// Windows: kullanılabilen kodlayıcıyı bir kez küçük bir deneme kodlamasıyla bulur (sürücü/GPU yoksa NVENC listede olsa da çalışmaz).
let winKodlayici = null;
function winKodlayiciBul() {
  const dene = (kod, ek = []) => calistir("ffmpeg", ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=black:s=256x144:d=0.2",
    "-c:v", kod, ...ek, "-f", "null", "-"], { zamanAsimi: 20000 }).then(() => true, () => false);
  return (winKodlayici ??= (async () => {
    if (await dene("hevc_nvenc", ["-pix_fmt", "yuv420p"])) return { ad: "hevc_nvenc", hdr10: await dene("hevc_nvenc", ["-profile:v", "main10", "-pix_fmt", "p010le"]) };
    if (await dene("h264_nvenc", ["-pix_fmt", "yuv420p"])) return { ad: "h264_nvenc" };
    return { ad: "libx264" };
  })());
}

function winVideoArg(k, b) {
  if (k.ad === "libx264") return ["-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p"];
  const h = bitHizi(b.yukseklik), n = parseInt(h);
  const a = ["-c:v", k.ad, "-preset", "p5", "-rc", "vbr", "-b:v", h, "-maxrate", `${Math.round(n * 1.5)}M`, "-bufsize", `${n * 2}M`];
  if (k.ad === "hevc_nvenc") {
    a.push("-tag:v", "hvc1");
    if (b.hdr && k.hdr10) a.push("-profile:v", "main10", "-pix_fmt", "p010le");
    else a.push("-pix_fmt", "yuv420p");
  } else a.push("-pix_fmt", "yuv420p");
  return a;
}

// ilerleme(0..1) çağrılır; yeni dosya yolunu döner. surec(p) ile iptal için süreç verilir.
export async function donustur(dosya, b, { ilerleme, surec, dil = "tr" }) {
  const { videoKotu, sesKotu } = donusumGerekli(b);
  const hedef = path.join(path.dirname(dosya), path.basename(dosya, path.extname(dosya)) + ".mp4");
  const gecici = hedef.replace(/\.mp4$/, ".donusuyor.mp4");
  const a = ["-hide_banner", "-loglevel", "error", "-y", "-i", dosya, "-map", "0:v:0?", "-map", "0:a:0?", "-map_metadata", "0"];
  if (videoKotu) {
    if (process.platform === "win32") a.push(...winVideoArg(await winKodlayiciBul(), b)); // Windows: NVENC HEVC › NVENC H.264 › yazılım H.264
    else {
      a.push("-c:v", "hevc_videotoolbox", "-b:v", bitHizi(b.yukseklik), "-tag:v", "hvc1");
      if (b.hdr) a.push("-profile:v", "main10", "-pix_fmt", "p010le");
      else a.push("-pix_fmt", "nv12");
    }
  } else a.push("-c:v", "copy");
  if (sesKotu) a.push("-c:a", "aac", "-b:a", "320k");
  else a.push("-c:a", "copy");
  a.push("-movflags", "+faststart", "-progress", "pipe:1", "-nostats", gecici);

  return new Promise((coz, reddet) => {
    const p = spawn("ffmpeg", a, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    surec?.(p);
    let hata = "";
    p.stdout.on("data", d => {
      const m = String(d).match(/out_time_us=(\d+)/g);
      if (m && b.sure) ilerleme?.(Math.min(1, Number(m.at(-1).split("=")[1]) / 1e6 / b.sure));
    });
    p.stderr.on("data", d => (hata += d));
    p.on("close", kod => {
      if (kod !== 0) {
        fs.rmSync(gecici, { force: true });
        return reddet(new Error(ts(dil, "donusturmeBasarisiz", hata.trim().split("\n").pop() || kod)));
      }
      fs.renameSync(gecici, hedef);
      if (path.resolve(dosya) !== path.resolve(hedef)) fs.rmSync(dosya, { force: true });
      coz(hedef);
    });
  });
}

// Kurgucular için ProRes 422 LT (.mov) dönüştürme (macOS VideoToolbox donanım, Windows/diğer prores_ks).
export async function proresYap(dosya, b, { ilerleme, surec, dil = "tr" }) {
  const hedef = path.join(path.dirname(dosya), path.basename(dosya, path.extname(dosya)) + ".mov");
  const gecici = hedef.replace(/\.mov$/, ".prores.mov");
  const videoArg = process.platform === "darwin"
    ? ["-c:v", "prores_videotoolbox", "-profile:v", "1", "-pix_fmt", "yuv422p10le"]
    : ["-c:v", "prores_ks", "-profile:v", "1", "-vendor", "apl0", "-pix_fmt", "yuv422p10le"];
  const a = [
    "-hide_banner", "-loglevel", "error", "-y", "-i", dosya,
    "-map", "0:v:0?", "-map", "0:a:0?", "-map_metadata", "0",
    ...videoArg,
    "-c:a", "pcm_s16le",
    "-progress", "pipe:1", "-nostats", gecici,
  ];
  return ffmpegCalistir(dosya, gecici, hedef, a, b.sure, { ilerleme, surec, dil });
}

// Kırpılan aralığı yüksek kaliteli optimize .gif olarak kaydeder (palettegen + paletteuse).
export async function gifYap(dosya, b, { ilerleme, surec, dil = "tr" }) {
  const hedef = path.join(path.dirname(dosya), path.basename(dosya, path.extname(dosya)) + ".gif");
  const gecici = hedef.replace(/\.gif$/, ".olusturuluyor.gif");
  const filtre = "fps=15,scale='min(720,iw)':-1:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3";
  const a = [
    "-hide_banner", "-loglevel", "error", "-y", "-i", dosya,
    "-vf", filtre, "-loop", "0",
    "-progress", "pipe:1", "-nostats", gecici,
  ];
  return ffmpegCalistir(dosya, gecici, hedef, a, b.sure, { ilerleme, surec, dil });
}

function ffmpegCalistir(dosya, gecici, hedef, a, sure, { ilerleme, surec, dil = "tr" }) {
  return new Promise((coz, reddet) => {
    const p = spawn("ffmpeg", a, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    surec?.(p);
    let hata = "";
    p.stdout.on("data", d => {
      const m = String(d).match(/out_time_us=(\d+)/g);
      if (m && sure) ilerleme?.(Math.min(1, Number(m.at(-1).split("=")[1]) / 1e6 / sure));
    });
    p.stderr.on("data", d => (hata += d));
    p.on("close", kod => {
      if (kod !== 0) {
        fs.rmSync(gecici, { force: true });
        return reddet(new Error(ts(dil, "donusturmeBasarisiz", hata.trim().split("\n").pop() || kod)));
      }
      fs.renameSync(gecici, hedef);
      if (path.resolve(dosya) !== path.resolve(hedef)) fs.rmSync(dosya, { force: true });
      coz(hedef);
    });
  });
}
