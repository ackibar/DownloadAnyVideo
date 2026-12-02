// Ortak yardımcılar: API, biçimlendirme, bildirim balonları, soru penceresi, Mac uygulamasıyla iletişim.
const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];

async function api(yol, govde) {
  const r = await fetch("/api/" + yol, govde === undefined ? { headers: { "X-Video-Indirici": "1" } } : {
    method: "POST", headers: { "Content-Type": "application/json", "X-Video-Indirici": "1" }, body: JSON.stringify(govde),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.hata || r.statusText);
  return j;
}

const kacis = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function sure(sn) {
  if (!sn) return "";
  sn = Math.round(sn);
  const s = Math.floor(sn / 3600), d = Math.floor((sn % 3600) / 60), n = sn % 60;
  return (s ? s + ":" + String(d).padStart(2, "0") : d) + ":" + String(n).padStart(2, "0");
}
function boyut(b) {
  if (!b) return "";
  const k = ["B", "KB", "MB", "GB"]; let i = 0;
  while (b >= 1024 && i < 3) { b /= 1024; i++; }
  return b.toFixed(i ? 1 : 0) + " " + k[i];
}
const kaliteAdi = h => h >= 4320 ? "8K" : h >= 2160 ? "4K" : h >= 1440 ? "2K" : h + "p";
const kaliteAlt = h => h >= 4320 ? "4320p" : h >= 2160 ? "Ultra HD · 2160p" : h >= 1440 ? "QHD · 1440p" : h >= 1080 ? "Full HD" : h >= 720 ? "HD" : "SD";
const ikon = (ad, sinif = "") => `<svg class="ik ${sinif}" aria-hidden="true"><use href="#i-${ad}"/></svg>`;

function toast(metin, tur = "") {
  const el = document.createElement("div");
  el.className = "toast " + tur;
  el.innerHTML = (tur === "hata" ? ikon("uyari") : tur === "tamam" ? ikon("tamam") : "") + `<span>${kacis(metin)}</span>`;
  $("#toastlar").append(el);
  setTimeout(() => { el.classList.add("cik"); setTimeout(() => el.remove(), 300); }, tur === "hata" ? 6000 : 3200);
}

// Seçenekli soru: [[değer, etiket, ana?], …] → seçilen değer ya da null
function sor(baslik, metin, secenekler) {
  const d = $("#sor");
  $("#sorBaslik").textContent = baslik;
  $("#sorMetin").textContent = metin;
  $("#sorDugmeler").innerHTML = [["", t("vazgec")], ...secenekler]
    .map(([v, e, ana]) => `<button type="button" class="${ana ? "ana" : "hafif"}" data-v="${kacis(v)}">${kacis(e)}</button>`).join("");
  return new Promise(coz => {
    $("#sorDugmeler").onclick = e => { const b = e.target.closest("button"); if (b) { d.close(); coz(b.dataset.v || null); } };
    d.onclose = () => coz(null);
    pencereAc(d);
  });
}

// ——— Mac uygulaması (WKWebView) ———
const yerel = document.documentElement.classList.contains("yerel");
function yerelIlet(ad, veri) {
  try { window.webkit?.messageHandlers?.[ad]?.postMessage(veri); } catch {}
}
// Üst şeridin boş yerleri pencereyi sürükler; düğmeler tıklanabilir kalsın diye yerlerini bildir.
function suruklemeBildir() {
  if (!yerel) return;
  if ($$("dialog[open]").length) return yerelIlet("surukle", { h: 0, engel: [] });
  const ust = $("#ust");
  const engel = $$("button, input, select", ust).map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  yerelIlet("surukle", { h: ust.getBoundingClientRect().bottom, engel });
}
function pencereAc(d) { d.showModal(); suruklemeBildir(); }
document.addEventListener("close", suruklemeBildir, true);
