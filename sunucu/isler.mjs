// İndirme kuyruğu: her iş bir yt-dlp süreci, ardından gerekirse dönüştürme.
import { spawn } from "child_process";
import fs from "fs";
import { indirmeArgumanlari, hataMetni, SES } from "./ytdlp.mjs";
import { incele, donusumGerekli, donustur, proresYap, gifYap } from "./donustur.mjs";
import { ts } from "./dil.mjs";

const isler = new Map();
let sayac = 0;

export function isListesi() {
  return [...isler.values()].map(({ surec, stderr, ...g }) => g).sort((a, b) => b.olusturma - a.olusturma);
}
export function isBul(id) { return isler.get(id); }

export function isEkle(istek, ayar) {
  const dil = ayar.dil || "tr";
  const id = String(++sayac) + "-" + Date.now().toString(36);
  const kalite = String(istek.kalite || "en-iyi");
  const is = {
    id,
    url: istek.url,
    kalite,
    muzik: SES.includes(kalite),
    liste: Boolean(istek.liste),
    aralik: aralikOku(istek.aralik, dil),
    altyazi: istek.altyazi ? String(istek.altyazi).trim() : "",
    bolumAyir: Boolean(istek.bolumAyir),
    prores: Boolean(istek.prores) && !SES.includes(kalite) && !istek.gif,
    gif: Boolean(istek.gif) && !SES.includes(kalite),
    uyumlu: istek.uyumlu ?? ayar.uyumlu,
    klasor: istek.klasor || (SES.includes(kalite) ? ayar.muzikKlasoru : ayar.klasor),
    baslik: istek.baslik || istek.url,
    kucukResim: istek.kucukResim || "",
    durum: "sirada",
    asama: ts(dil, "sirada"),
    yuzde: 0, hiz: 0, kalan: null,
    dosyalar: [],
    hata: null,
    olusturma: Date.now(),
  };
  isler.set(id, is);
  sirayiIslet(ayar);
  return is;
}

// "1:20-2:05" ya da "80-125" → yt-dlp aralığı; boşsa null, bozuksa hata.
function aralikOku(m, dil = "tr") {
  m = String(m || "").trim();
  if (!m) return null;
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?\s*-\s*(\d+(:\d{1,2}){0,2}(\.\d+)?|inf)$/.test(m)) throw new Error(ts(dil, "aralikHatasi"));
  return m.replace(/\s/g, "");
}

export function iptalEt(id, dil = "tr") {
  const is = isler.get(id);
  if (!is) return false;
  if (is.surec) is.surec.kill("SIGTERM");
  if (["sirada", "indiriliyor", "isleniyor", "donusturuluyor"].includes(is.durum)) {
    is.durum = "iptal"; is.asama = ts(dil, "iptalEdildi");
  }
  return true;
}

export function kaldir(id) {
  const is = isler.get(id);
  if (!is) return false;
  if (is.surec) is.surec.kill("SIGTERM");
  isler.delete(id);
  return true;
}

export function bitenleriTemizle() {
  for (const [id, is] of isler) if (["bitti", "hata", "iptal"].includes(is.durum)) isler.delete(id);
}

function sirayiIslet(ayar) {
  const calisan = [...isler.values()].filter(i => ["indiriliyor", "isleniyor", "donusturuluyor"].includes(i.durum)).length;
  const bekleyen = [...isler.values()].filter(i => i.durum === "sirada").sort((a, b) => a.olusturma - b.olusturma);
  for (const is of bekleyen.slice(0, Math.max(0, (ayar.esZamanli || 3) - calisan))) baslat(is, ayar);
}

function baslat(is, ayar) {
  const dil = () => ayar.dil || "tr";
  fs.mkdirSync(is.klasor, { recursive: true });
  is.durum = "indiriliyor"; is.asama = ts(dil(), "baglaniyor");
  const p = spawn("yt-dlp", indirmeArgumanlari(is, ayar), { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  is.surec = p; is.stderr = "";
  let tampon = "", sonBicim = null, parca = 0, ogeSirasi = "";

  p.stdout.on("data", d => {
    tampon += d;
    const satirlar = tampon.split("\n");
    tampon = satirlar.pop();
    for (const s of satirlar) satirIsle(s.trim());
  });
  p.stderr.on("data", d => { is.stderr = (is.stderr + d).slice(-8000); });

  function satirIsle(s) {
    if (s.startsWith("@@M ")) {
      const [baslik, resim, sira, toplam] = s.slice(4).split("\t");
      if (!is.liste) { is.baslik = baslik; if (resim && resim !== "NA") is.kucukResim = resim; }
      else if (sira && sira !== "NA") ogeSirasi = `${sira}/${toplam} · `;
      sonBicim = null; parca = 0;
    } else if (s.startsWith("@@P ")) {
      const [indi, toplam, tahmin, hiz, kalan, bicim] = s.slice(4).split("|");
      if (bicim !== sonBicim) { sonBicim = bicim; parca++; }
      const t = Number(toplam) || Number(tahmin) || 0;
      is.yuzde = t ? Math.min(100, (Number(indi) / t) * 100) : 0;
      is.hiz = Number(hiz) || 0;
      is.kalan = kalan && kalan !== "NA" ? Number(kalan) : null;
      const ne = is.muzik ? ts(dil(), "ses") : parca > 1 ? ts(dil(), "sesKanali") : ts(dil(), "video");
      is.asama = ts(dil(), "indiriliyor", ogeSirasi, ne);
    } else if (s.startsWith("@@F ")) {
      is.dosyalar.push(s.slice(4));
      is.asama = ts(dil(), "isleniyor", ogeSirasi);
    }
  }

  p.on("close", async kod => {
    is.surec = null;
    if (is.durum === "iptal") return sirayiIslet(ayar);
    if (kod !== 0 && !is.dosyalar.length) {
      const hata = hataMetni(is.stderr, dil()) || ts(dil(), "komutCikti", "yt-dlp", kod);
      // YouTube bazen akış adresine geçici 403 verir; taze adreslerle birkaç kez yeniden dene.
      if (/403|Forbidden|timed out|Connection reset/i.test(hata) && (is.deneme || 0) < 3) {
        is.deneme = (is.deneme || 0) + 1;
        is.asama = ts(dil(), "yenidenDeneniyor", is.deneme);
        return setTimeout(() => { if (is.durum !== "iptal" && isler.has(is.id)) baslat(is, ayar); }, 1500 * is.deneme);
      }
      is.durum = "hata"; is.asama = ts(dil(), "hata");
      is.hata = hata;
      return sirayiIslet(ayar);
    }
    try {
      if (!is.muzik) {
        if (is.gif) await donusturIs(is, dil, "gif");
        else if (is.prores) await donusturIs(is, dil, "prores");
        else if (is.uyumlu) await uyumluYap(is, dil);
      }
      is.durum = "bitti"; is.asama = ts(dil(), "tamamlandi"); is.yuzde = 100; is.hiz = 0; is.kalan = null;
      if (kod !== 0) is.hata = ts(dil(), "baziOgelerHata", hataMetni(is.stderr, dil()));
    } catch (e) {
      if (is.durum !== "iptal") { is.durum = "hata"; is.asama = ts(dil(), "hata"); is.hata = e.message; }
    }
    sirayiIslet(ayar);
  });
}

async function donusturIs(is, dil, tur) {
  for (let i = 0; i < is.dosyalar.length; i++) {
    const bilgi = await incele(is.dosyalar[i]);
    is.durum = "donusturuluyor";
    is.asama = ts(dil(), tur === "gif" ? "gifCevriliyor" : "proresCevriliyor");
    is.yuzde = 0;
    const fn = tur === "gif" ? gifYap : proresYap;
    is.dosyalar[i] = await fn(is.dosyalar[i], bilgi, {
      ilerleme: o => { is.yuzde = o * 100; },
      surec: p => { is.surec = p; },
      dil: dil(),
    });
    is.surec = null;
    if (is.durum === "iptal") throw new Error(ts(dil(), "iptalEdildi"));
  }
}

async function uyumluYap(is, dil) {
  for (let i = 0; i < is.dosyalar.length; i++) {
    const bilgi = await incele(is.dosyalar[i]);
    if (!donusumGerekli(bilgi).gerekli) continue;
    is.durum = "donusturuluyor";
    is.asama = ts(dil(), "cevriliyor", bilgi.video, bilgi.ses);
    is.yuzde = 0;
    is.dosyalar[i] = await donustur(is.dosyalar[i], bilgi, {
      ilerleme: o => { is.yuzde = o * 100; },
      surec: p => { is.surec = p; },
      dil: dil(),
    });
    is.surec = null;
    if (is.durum === "iptal") throw new Error(ts(dil(), "iptalEdildi"));
  }
}
