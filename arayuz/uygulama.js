// Video İndirici arayüzü: bağlantı bulma, video/müzik seçimi, indirme listesi, ayarlar.
const d = {
  mod: "video", bilgi: null, url: "", istek: 0,
  videoKalite: "en-iyi", muzikBicim: "mp3", liste: false,
  kirp: false, bas: "", bit: "", gif: false,
  altyazi: false, altyaziDil: "en", bolumAyir: false, prores: false,
  tema: "acik",
  ayar: {}, isler: [], filtre: "tumu", onceki: new Map(), ilk: true, panoSon: "",
};

function temaUygula(yeni) {
  d.tema = yeni === "koyu" ? "koyu" : "acik";
  document.documentElement.dataset.tema = d.tema;
}
const muzikSecenekleri = () => [
  ["mp3", "MP3", "320 kbps"],
  ["m4a", "M4A", t("muzikAltM4a")],
  ["flac", "FLAC", t("muzikAltFlac")],
  ["wav", "WAV", t("muzikAltWav")],
];
const CALISIYOR = ["sirada", "indiriliyor", "isleniyor", "donusturuluyor"];
const SITE = { youtube: "YouTube", tiktok: "TikTok", soundcloud: "SoundCloud", twitter: "X", vimeo: "Vimeo", instagram: "Instagram",
  facebook: "Facebook", twitch: "Twitch", dailymotion: "Dailymotion", reddit: "Reddit", bandcamp: "Bandcamp", pinterest: "Pinterest" };
const siteAdi = k => { const s = String(k || "").replace(/(Tab|Playlist|Shorts|Clips?|Vod)$/, ""); return SITE[s.toLowerCase()] || s || t("baglanti"); };
const kisaYol = y => String(y || "").replace(/^\/Users\/[^/]+/, "~");
const URL_MI = s => /^https?:\/\/\S+$/i.test(s);

function diliYenile(yeniDil) {
  dilUygula(yeniDil);
  $("#ipucu").textContent = d.mod === "muzik" ? t("ipucuMuzik") : t("ipucuVideo");
  $("#url").placeholder = d.mod === "muzik" ? t("muzikBaglantiYapistir") : t("videoBaglantiYapistir");
  if (d.ytdlpSurum !== undefined) {
    $("#aSurum").textContent = d.ytdlpSurum ? "yt-dlp " + d.ytdlpSurum : t("ytdlpYok");
  }
  onizlemeCiz();
  listeCiz();
  suruklemeBildir();
}

// ——— Video / Müzik ———
function modSec(m, kaydet = true) {
  d.mod = m;
  document.body.dataset.mod = m;
  $$("#mod button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.mod === m)));
  $("#ipucu").textContent = m === "muzik" ? t("ipucuMuzik") : t("ipucuVideo");
  $("#url").placeholder = m === "muzik" ? t("muzikBaglantiYapistir") : t("videoBaglantiYapistir");
  onizlemeCiz();
  if (kaydet) api("ayarlar", { mod: m }).catch(() => {});
}
const secilenKalite = () => d.mod === "muzik" ? d.muzikBicim : d.videoKalite;

// ——— Bağlantı bul ———
async function bul(url) {
  url = (url ?? $("#url").value).trim();
  if (!url) return $("#url").focus();
  $("#url").value = url;
  panoGizle();
  const no = ++d.istek;
  d.url = url; d.bilgi = null; d.kirp = false; d.bas = d.bit = "";
  d.gif = false; d.altyazi = false; d.bolumAyir = false; d.prores = false;
  $("#onizleme").innerHTML = `<div class="kart yukleniyor"><div class="iskelet" style="aspect-ratio:16/9"></div>
    <div><div class="iskelet" style="height:14px;width:30%"></div><div class="iskelet" style="height:22px;width:85%;margin:12px 0 18px"></div>
    <div class="iskelet" style="height:52px"></div></div></div>`;
  try {
    const b = await api("bilgi", { url });
    if (no !== d.istek) return;
    d.bilgi = b;
    d.liste = b.tur === "liste";
    if (b.sadeceSes && d.mod !== "muzik") modSec("muzik", false);
    else onizlemeCiz();
  } catch (e) {
    if (no !== d.istek) return;
    $("#onizleme").innerHTML = `<div class="kart hata-kart">${ikon("uyari")}<p>${kacis(e.message)}</p></div>`;
  }
}

function videoSecenekleri(b) {
  const enIyi = b.kaliteler[0];
  return [
    ["en-iyi", t("enIyi"), enIyi ? (enIyi >= 1440 ? `${kaliteAdi(enIyi)} · ${enIyi}p` : enIyi + "p") : t("enYuksekKalite")],
    ...b.kaliteler.slice(1).filter(h => h >= 360).map(h => [String(h), kaliteAdi(h), kaliteAlt(h)]),
  ];
}

function onizlemeCiz() {
  const b = d.bilgi;
  if (!b) return;
  const muzik = d.mod === "muzik";
  const secenekler = muzik ? muzikSecenekleri() : videoSecenekleri(b);
  if (!muzik && !secenekler.some(([k]) => k === d.videoKalite)) d.videoKalite = "en-iyi";
  const secili = secilenKalite();
  const liste = b.tur === "liste";
  const meta = [b.yukleyen, liste ? t("oge", b.adet) : ""].filter(Boolean).join(" · ");
  $("#onizleme").innerHTML = `
    <div class="kart onizleme">
      <div class="kapak ${muzik ? "kare" : ""}">
        ${b.kucukResim ? `<img src="${kacis(b.kucukResim)}" alt="" referrerpolicy="no-referrer">` : ""}
        ${b.sure ? `<span class="sure">${sure(b.sure)}</span>` : ""}
      </div>
      <div class="bilgi">
        <div class="kaynak-satir"><span class="kaynak">${kacis(siteAdi(b.kaynak))}</span><span>${kacis(meta)}</span></div>
        <h2 title="${kacis(b.baslik)}">${kacis(b.baslik)}</h2>
        <div class="etiket">${kacis(muzik ? t("sesBicimi") : t("kalite"))}</div>
        <div class="secenekler">${secenekler.map(([k, ad, alt]) =>
          `<button type="button" class="secenek" data-kalite="${k}" aria-pressed="${k === secili}"><b>${kacis(ad)}</b><small>${kacis(alt)}</small></button>`).join("")}</div>
      </div>
      <div class="alt">
        <div class="ekler">
          ${liste ? `<label class="anahtar"><input type="checkbox" id="oListe" ${d.liste ? "checked" : ""}><span class="ray"></span>${kacis(t("listeninTamami", b.adet))}</label>` : ""}
          ${!liste ? `<button type="button" class="kirp-btn" id="kirpBtn" aria-pressed="${d.kirp}">${ikon("kes")}${kacis(t("kirp"))}</button>` : ""}
          ${!liste && b.kucukResim ? `<button type="button" class="kirp-btn" id="kapakBtn">${ikon("resim")}<span>${kacis(t("kapakIndir"))}</span></button>` : ""}
          ${!muzik && b.altyaziVar ? `<label class="anahtar"><input type="checkbox" id="oAltyazi" ${d.altyazi ? "checked" : ""}><span class="ray"></span>${kacis(t("altyazi"))}</label>
            <select id="altyaziDil" class="alt-sec ${d.altyazi ? "" : "gizli"}" aria-label="${kacis(t("altyazi"))}">
              <option value="en" ${d.altyaziDil === "en" ? "selected" : ""}>EN</option>
              <option value="tr" ${d.altyaziDil === "tr" ? "selected" : ""}>TR</option>
              <option value="es" ${d.altyaziDil === "es" ? "selected" : ""}>ES</option>
              <option value="de" ${d.altyaziDil === "de" ? "selected" : ""}>DE</option>
              <option value="fr" ${d.altyaziDil === "fr" ? "selected" : ""}>FR</option>
              <option value="ja" ${d.altyaziDil === "ja" ? "selected" : ""}>JA</option>
              <option value="all" ${d.altyaziDil === "all" ? "selected" : ""}>${kacis(t("altyaziTumu"))}</option>
            </select>` : ""}
          ${!muzik && !liste && b.bolumSayisi > 0 ? `<label class="anahtar"><input type="checkbox" id="oBolum" ${d.bolumAyir ? "checked" : ""}><span class="ray"></span>${kacis(t("bolumlereAyir", b.bolumSayisi))}</label>` : ""}
          ${!muzik ? `<label class="anahtar"><input type="checkbox" id="oProres" ${d.prores ? "checked" : ""}><span class="ray"></span>${kacis(t("prores"))}</label>` : ""}
        </div>
        <button type="button" class="ana buyuk" id="indirBtn">${ikon("indir")}<span></span></button>
      </div>
      <div class="kirp ${d.kirp ? "" : "gizli"}" id="kirpAlan">
        ${ikon("kes")} ${kacis(t("yalnizAralik"))}
        <span class="aralik"><input id="kBas" placeholder="0:00" value="${kacis(d.bas)}" aria-label="${kacis(t("baslangic"))}"> –
        <input id="kBit" placeholder="${kacis(sure(b.sure) || t("sonu"))}" value="${kacis(d.bit)}" aria-label="${kacis(t("bitis"))}"></span>
        <span>${kacis(t("dakikaSaniye"))}</span>
        ${!muzik ? `<label class="anahtar kirp-gif"><input type="checkbox" id="oGif" ${d.gif ? "checked" : ""}><span class="ray"></span>${kacis(t("gifKaydet"))}</label>` : ""}
      </div>
    </div>`;
  indirYazisi();
}

function indirYazisi() {
  const b = d.bilgi, k = secilenKalite();
  let ad;
  if (d.mod === "muzik") ad = k.toUpperCase();
  else if (d.gif) ad = "GIF";
  else if (d.prores) ad = "ProRes";
  else ad = k === "en-iyi" ? (b.kaliteler[0] ? kaliteAdi(b.kaliteler[0]) : t("enIyi")) : kaliteAdi(Number(k));
  $("#indirBtn span").textContent = t("indirAd", ad);
}

$("#onizleme").addEventListener("click", async e => {
  const s = e.target.closest("[data-kalite]");
  if (s) {
    if (d.mod === "muzik") { d.muzikBicim = s.dataset.kalite; api("ayarlar", { muzikBicim: d.muzikBicim }).catch(() => {}); }
    else d.videoKalite = s.dataset.kalite;
    $$("#onizleme [data-kalite]").forEach(x => x.setAttribute("aria-pressed", String(x === s)));
    return indirYazisi();
  }
  if (e.target.closest("#kirpBtn")) {
    d.kirp = !d.kirp;
    if (!d.kirp && d.gif) { d.gif = false; if ($("#oGif")) $("#oGif").checked = false; indirYazisi(); }
    $("#kirpBtn").setAttribute("aria-pressed", String(d.kirp));
    $("#kirpAlan").classList.toggle("gizli", !d.kirp);
    if (d.kirp) $("#kBas").focus();
  }
  const kapakBtn = e.target.closest("#kapakBtn");
  if (kapakBtn && !kapakBtn.disabled) {
    kapakBtn.disabled = true;
    const span = $("span", kapakBtn);
    span.textContent = t("kapakIndiriliyor");
    try {
      await api("kapak", { url: d.url, goster: true });
      toast(t("kapakIndirildi"), "tamam");
    } catch (err) { toast(err.message, "hata"); }
    kapakBtn.disabled = false;
    span.textContent = t("kapakIndir");
  }
  if (e.target.closest("#indirBtn")) indir();
});
$("#onizleme").addEventListener("change", e => {
  if (e.target.id === "oListe") d.liste = e.target.checked;
  if (e.target.id === "oAltyazi") { d.altyazi = e.target.checked; $("#altyaziDil")?.classList.toggle("gizli", !d.altyazi); }
  if (e.target.id === "altyaziDil") d.altyaziDil = e.target.value;
  if (e.target.id === "oBolum") d.bolumAyir = e.target.checked;
  if (e.target.id === "oProres") {
    d.prores = e.target.checked;
    if (d.prores && d.gif) { d.gif = false; if ($("#oGif")) $("#oGif").checked = false; }
    indirYazisi();
  }
  if (e.target.id === "oGif") {
    d.gif = e.target.checked;
    if (d.gif && d.prores) { d.prores = false; if ($("#oProres")) $("#oProres").checked = false; }
    indirYazisi();
  }
});
$("#onizleme").addEventListener("input", e => {
  if (e.target.id === "kBas") d.bas = e.target.value.trim();
  if (e.target.id === "kBit") d.bit = e.target.value.trim();
});

async function indir() {
  const b = d.bilgi;
  const aralik = d.kirp && (d.bas || d.bit) ? `${d.bas || "0"}-${d.bit || "inf"}` : "";
  const btn = $("#indirBtn"); btn.disabled = true;
  try {
    await api("indir", {
      url: d.url, kalite: secilenKalite(), liste: d.liste, aralik,
      altyazi: d.mod !== "muzik" && d.altyazi ? d.altyaziDil : "",
      bolumAyir: d.mod !== "muzik" && !d.liste && d.bolumAyir,
      prores: d.mod !== "muzik" && d.prores,
      gif: d.mod !== "muzik" && d.kirp && d.gif,
      baslik: b.baslik, kucukResim: b.kucukResim,
    });
    d.bilgi = null; d.url = ""; $("#onizleme").innerHTML = ""; $("#url").value = "";
    toast(d.mod === "muzik" ? t("muzikSirada") : t("videoSirada"), "tamam");
    yenile();
  } catch (e) { toast(e.message, "hata"); btn.disabled = false; }
}

// ——— İndirme listesi ———
const ogeler = new Map();
const filtreUyar = i => d.filtre === "tumu" || (d.filtre === "suren" ? CALISIYOR.includes(i.durum) : !CALISIYOR.includes(i.durum));

function altSatir(i) {
  const p = [];
  const renk = i.durum === "bitti" ? "yesil" : i.durum === "hata" ? "kirmizi" : "";
  p.push(`<span class="${renk}">${kacis(i.asama)}</span>`);
  if ((i.durum === "indiriliyor" || i.durum === "donusturuluyor") && i.yuzde) p.push(`<span>${t("yuzde", i.yuzde.toFixed(0))}</span>`);
  if (i.hiz && i.durum === "indiriliyor") p.push(`<span>${t("hizBirim", boyut(i.hiz))}</span>`);
  if (i.kalan && i.durum === "indiriliyor") p.push(`<span>${t("kaldi", sure(i.kalan))}</span>`);
  const etiket = i.gif ? "GIF" : i.prores ? "ProRes" : i.muzik ? i.kalite.toUpperCase() : i.kalite === "en-iyi" ? t("enIyi") : kaliteAdi(Number(i.kalite));
  p.push(`<span>${etiket}</span>`);
  if (i.dosyalar.length > 1) p.push(`<span>${t("dosyaSayisi", i.dosyalar.length)}</span>`);
  return p.join("");
}

function eylemler(i) {
  const e = [];
  const b = (ne, ik, baslik, sinif = "") => `<button type="button" class="ikon ${sinif}" data-is="${ne}" title="${kacis(baslik)}" aria-label="${kacis(baslik)}">${ik}</button>`;
  if (CALISIYOR.includes(i.durum)) e.push(b("iptal", ikon("x"), t("iptalEt")));
  if (i.durum === "bitti") {
    e.push(b("ac", ikon("oynat"), t("oynat"), "oynat"), b("goster", ikon("goster"), t("klasordeGoster")));
  }
  if (!CALISIYOR.includes(i.durum)) e.push(b("kaldir", ikon("x"), t("listedenKaldir")));
  return e.join("");
}

function yaz(el, html) { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } }

function ogeGuncelle(el, i) {
  el.className = `is ${i.durum}${i.muzik ? " muzik" : ""}${i.durum === "indiriliyor" && !i.yuzde ? " bekliyor" : ""}`;
  const img = $(".kapak img", el);
  if (i.kucukResim && img.getAttribute("src") !== i.kucukResim) img.src = i.kucukResim;
  img.style.visibility = i.kucukResim ? "" : "hidden";
  $(".ad", el).textContent = i.baslik;
  $(".ad", el).title = i.dosyalar[0] || i.url;
  yaz($(".kapak .tur", el), ikon(i.liste ? "liste" : i.muzik ? "muzik" : "video"));
  yaz($(".alt", el), altSatir(i));
  yaz($(".hata", el), i.hata ? kacis(i.hata) : "");
  const cubuk = $(".cubuk", el);
  cubuk.classList.toggle("gizli", !CALISIYOR.includes(i.durum));
  $("i", cubuk).style.width = (i.durum === "sirada" ? 0 : i.yuzde) + "%";
  yaz($(".eylemler", el), eylemler(i));
}

function listeCiz() {
  const l = $("#liste");
  const gorunen = d.isler.filter(filtreUyar);
  const kalan = new Set(gorunen.map(i => i.id));
  for (const [id, el] of ogeler) if (!kalan.has(id)) { el.remove(); ogeler.delete(id); }
  gorunen.forEach((i, sira) => {
    let el = ogeler.get(i.id);
    if (!el) {
      el = document.createElement("article");
      el.dataset.id = i.id;
      el.innerHTML = `<div class="kapak"><img alt="" referrerpolicy="no-referrer" loading="lazy"><span class="tur"></span></div>
        <div class="govde"><div class="ad"></div><div class="alt"></div><div class="hata"></div><div class="cubuk"><i></i></div></div>
        <div class="eylemler"></div>`;
      ogeler.set(i.id, el);
    }
    ogeGuncelle(el, i);
    if (l.children[sira] !== el) l.insertBefore(el, l.children[sira] || null);
  });
  const suren = d.isler.filter(i => CALISIYOR.includes(i.durum)).length;
  $("#sayiSuren").textContent = suren || "";
  $("#sayiBiten").textContent = (d.isler.length - suren) || "";
  $("#bos").classList.toggle("gizli", gorunen.length > 0 || (!d.isler.length && Boolean(d.bilgi)));
  $("#bos h3").textContent = d.isler.length ? t("buradaBirSeyYok") : t("indirmeyeHazir");
  $("#bos p").textContent = t("bosAciklama");
  $("#temizleBtn").classList.toggle("gizli", d.isler.length === suren);
  yerelIlet("rozet", suren);
}

// Biten ya da hata veren işleri bildir (pencere arka plandaysa sistem bildirimi).
function degisiklikleriBildir() {
  for (const i of d.isler) {
    const once = d.onceki.get(i.id);
    if (!d.ilk && once && once !== i.durum && (i.durum === "bitti" || i.durum === "hata")) {
      const tamam = i.durum === "bitti";
      if (document.hasFocus()) toast((tamam ? t("indirildi") : t("indirilemedi")) + ": " + i.baslik, tamam ? "tamam" : "hata");
      else api("bildir", { baslik: tamam ? t("indirildi") : t("indirilemedi"), metin: i.baslik }).catch(() => {});
    }
    d.onceki.set(i.id, i.durum);
  }
  d.ilk = false;
}

async function yenile() {
  try {
    d.isler = await api("isler");
    degisiklikleriBildir();
    listeCiz();
  } catch {
    $("#bos").classList.remove("gizli");
    $("#bos h3").textContent = t("motoraUlasilamiyor");
    $("#bos p").textContent = t("uygulamayiYenidenAc");
  }
}

$("#liste").addEventListener("click", async e => {
  const b = e.target.closest("[data-is]"); if (!b) return;
  const id = b.closest(".is").dataset.id, ne = b.dataset.is;
  try {
    await api(ne, { id });
    yenile();
  } catch (err) { toast(err.message, "hata"); }
});
$("#filtre").addEventListener("click", e => {
  const b = e.target.closest("[data-f]"); if (!b) return;
  d.filtre = b.dataset.f;
  $$("#filtre button").forEach(x => x.classList.toggle("secili", x === b));
  listeCiz();
});
$("#temizleBtn").onclick = async () => { await api("temizle", {}); yenile(); };

// ——— Pano, yapıştırma, sürükle-bırak ———
function panoGizle() { $("#panoOneri").classList.add("gizli"); }
async function panoKontrol() {
  try {
    const { metin } = await api("pano");
    if (!URL_MI(metin) || metin === d.panoSon || metin === d.url || $("#url").value.trim()) return;
    d.panoSon = metin;
    const el = $("#panoOneri");
    el.innerHTML = `${ikon("pano")}<span>${kacis(t("panodaBaglantiVar", metin))}</span><b>${kacis(t("bul"))}</b>`;
    el.onclick = () => bul(metin);
    el.classList.remove("gizli");
  } catch {}
}
$("#yapistirBtn").onclick = async () => {
  let s = "";
  try { s = (await api("pano")).metin; } catch {}
  if (!s) try { s = await navigator.clipboard.readText(); } catch {}
  if (URL_MI(s.trim())) bul(s); else { toast(t("panodaBaglantiYok")); $("#url").focus(); }
};
$("#form").onsubmit = e => { e.preventDefault(); bul(); };
$("#url").addEventListener("paste", e => {
  const urller = cokluUrl(e.clipboardData?.getData("text") || "");
  if (urller.length > 1) { e.preventDefault(); $("#url").value = ""; return topluAc(urller.join("\n")); }
  setTimeout(() => { if (URL_MI($("#url").value.trim())) bul(); }, 0);
});
// Odak başka yerdeyken Cmd+V: tek bağlantıysa doğrudan bul, çokluysa toplu pencereyi aç.
const cokluUrl = metin => String(metin || "").split(/\s+/).map(x => x.trim()).filter(URL_MI);
function topluAc(onDeger = "") {
  if (onDeger) $("#topluMetin").value = onDeger;
  $("#tKalite").value = d.mod === "muzik" ? d.muzikBicim : (d.ayar.kalite || "en-iyi");
  pencereAc($("#topluDialog"));
  $("#topluMetin").focus();
}
$("#topluBtn").onclick = () => topluAc();
$("#tKapat").onclick = () => $("#topluDialog").close();
$("#topluDialog").addEventListener("click", e => { if (e.target === $("#topluDialog")) $("#topluDialog").close(); });
$("#topluEkle").onclick = async () => {
  const urller = [...new Set(cokluUrl($("#topluMetin").value))];
  if (!urller.length) return toast(t("topluUrlYok"), "hata");
  const btn = $("#topluEkle"); btn.disabled = true;
  let eklenen = 0;
  for (const url of urller) {
    try {
      await api("indir", {
        url, kalite: $("#tKalite").value,
        prores: $("#tProres").checked,
      });
      eklenen++;
    } catch {}
  }
  btn.disabled = false;
  $("#topluMetin").value = "";
  $("#topluDialog").close();
  toast(t("topluEklendi", eklenen), "tamam");
  yenile();
};

document.addEventListener("paste", e => {
  if (e.target.closest?.("input, textarea, dialog")) return;
  const raw = (e.clipboardData?.getData("text") || "").trim();
  const urller = cokluUrl(raw);
  if (urller.length > 1) { e.preventDefault(); topluAc(urller.join("\n")); }
  else if (urller.length === 1) { e.preventDefault(); bul(urller[0]); }
});
let surukleSayac = 0;
document.addEventListener("dragenter", e => { if (e.dataTransfer?.types.some(x => x.startsWith("text"))) { surukleSayac++; $("#birak").classList.add("acik"); } });
document.addEventListener("dragleave", () => { if (--surukleSayac <= 0) { surukleSayac = 0; $("#birak").classList.remove("acik"); } });
document.addEventListener("dragover", e => e.preventDefault());
document.addEventListener("drop", e => {
  e.preventDefault(); surukleSayac = 0; $("#birak").classList.remove("acik");
  const s = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain") || "").split("\n")[0].trim();
  if (URL_MI(s)) bul(s); else toast(t("birakilanBaglantiDegil"), "hata");
});
window.addEventListener("focus", panoKontrol);

// ——— Üst şerit ———
$("#mod").addEventListener("click", e => { const b = e.target.closest("[data-mod]"); if (b && b.dataset.mod !== d.mod) modSec(b.dataset.mod); });
$("#klasorBtn").onclick = () => api("klasoru-ac", { tur: d.mod });
$("#temaBtn").onclick = async () => {
  const yeni = d.tema === "koyu" ? "acik" : "koyu";
  temaUygula(yeni);
  try { d.ayar = await api("ayarlar", { tema: yeni }); } catch {}
};
window.addEventListener("scroll", () => $("#ust").classList.toggle("golgeli", scrollY > 4), { passive: true });
window.addEventListener("resize", suruklemeBildir);

// ——— Ayarlar ve durum ———
async function durumYenile() {
  try {
    const s = await api("durum");
    d.ayar = s.ayar;
    d.ytdlpSurum = s.ytdlp;
    if (s.ayar.dil && s.ayar.dil !== aktifDil) diliYenile(s.ayar.dil);
    if (s.ayar.tema && s.ayar.tema !== d.tema) temaUygula(s.ayar.tema);
    $("#aSurum").textContent = s.ytdlp ? "yt-dlp " + s.ytdlp : t("ytdlpYok");
    return s;
  } catch {}
}
function ayarDoldur() {
  const a = d.ayar;
  $("#aKlasor").textContent = kisaYol(a.klasor); $("#aKlasor").title = a.klasor;
  $("#aMuzikKlasor").textContent = kisaYol(a.muzikKlasoru); $("#aMuzikKlasor").title = a.muzikKlasoru;
  $("#aKalite").value = a.kalite || "en-iyi";
  $("#aUyumlu").checked = a.uyumlu; $("#aBolumGom").checked = a.bolumGom !== false; $("#aBildirim").checked = a.bildirim !== false;
  $("#aDil").value = a.dil || aktifDil;
  $("#aCerez").value = a.cerez || "";
  $("#aEsZamanli").value = a.esZamanli;
}
$("#ayarBtn").onclick = () => { ayarDoldur(); pencereAc($("#ayarlar")); };
$("#aKapat").onclick = () => $("#ayarlar").close();
$("#ayarlar").addEventListener("click", async e => {
  if (e.target === $("#ayarlar")) return $("#ayarlar").close();
  const k = e.target.closest("[data-klasor]");
  if (k) { d.ayar = await api("klasor-sec", { tur: k.dataset.klasor }); ayarDoldur(); }
});
$("#aKaydet").onclick = async () => {
  try {
    const yeniDil = $("#aDil").value;
    d.ayar = await api("ayarlar", {
      dil: yeniDil,
      kalite: $("#aKalite").value, uyumlu: $("#aUyumlu").checked, bolumGom: $("#aBolumGom").checked, bildirim: $("#aBildirim").checked, cerez: $("#aCerez").value,
      esZamanli: Math.max(1, Math.min(8, Number($("#aEsZamanli").value) || 3)),
    });
    d.videoKalite = d.ayar.kalite;
    diliYenile(d.ayar.dil || yeniDil);
    $("#ayarlar").close();
    toast(t("ayarlarKaydedildi"), "tamam");
  } catch (e) { toast(e.message, "hata"); }
};
$("#aGuncelle").onclick = async e => {
  const b = e.currentTarget;
  b.disabled = true; b.textContent = t("guncelleniyor");
  try { const r = await api("guncelle", {}); d.ytdlpSurum = r.ytdlp; $("#aSurum").textContent = "yt-dlp " + r.ytdlp; toast(t("motorGuncel"), "tamam"); }
  catch (err) { toast(err.message, "hata"); }
  b.disabled = false; b.textContent = t("guncelle");
};

// ——— Başlangıç ———
(async () => {
  dilUygula(aktifDil);
  const s = await durumYenile();
  d.videoKalite = s?.ayar.kalite || "en-iyi";
  d.muzikBicim = s?.ayar.muzikBicim || "mp3";
  if (s?.ayar.dil) dilUygula(s.ayar.dil);
  modSec(s?.ayar.mod === "muzik" ? "muzik" : "video", false);
  yenile();
  panoKontrol();
  suruklemeBildir();
  setInterval(yenile, 800);
  setInterval(durumYenile, 3000);
})();
