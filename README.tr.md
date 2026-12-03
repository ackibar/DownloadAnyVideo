# DownloadAnyVideo

**Türkçe** | [English](README.md)

![DownloadAnyVideo](assets/screenshot.png)

`yt-dlp` ve `ffmpeg` tabanlı, ek paket bağımlılığı olmayan yerel video ve ses indirici. macOS için yerel uygulama (`Swift + WKWebView`), Windows için Edge uygulama kipi kısayolu ile çalışır.

## Sorumluluk Reddi

> [!IMPORTANT]
> Bu araç **yalnızca kişisel kullanım ve indirme hakkına/iznine sahip olduğun içerikler** (kendi yüklediğin videolar, Creative Commons veya izinli medya vb.) için geliştirilmiştir.
> **DRM korumalı servisler (Netflix, Disney+, Spotify vb.) desteklenmez**; herhangi bir koruma veya erişim denetimi aşılmaz. Telif hakkı yasalarına ve platform kullanım şartlarına uymak tamamen kullanıcının sorumluluğundadır.

## Özellikler

- **6 Dil Desteği ve Açık / Koyu Tema:** Varsayılan **İngilizce**; **Ayarlar › Dil** içinden **Türkçe, İspanyolca, Almanca, Fransızca ve Japonca** seçilebilir, üst çubuktan Braun Stone (açık) / Carbon (koyu) tema geçişi yapılır.
- **Video ve Müzik Kipi:**
  - **Video:** En iyi / 4K / 2K / 1080p / 720p sesli MP4.
  - **Müzik:** MP3 (320 kbps), M4A (kaynak AAC), FLAC veya WAV; kapak resmi, şarkı adı ve sanatçı bilgisi dosyaya gömülür (WAV hariç).
- **Aralık Kırpma ve GIF:** Videonun tamamını indirmeden yalnızca belirli bir aralığı (`dakika:saniye`) indirebilir, istersen kırpılan aralığı doğrudan optimize `.gif` olarak kaydedebilirsin.
- **Kapak Resmi (Thumbnail) İndirme:** Tek tıkla en yüksek çözünürlüklü kapak görselini `.jpg` olarak kaydet.
- **Altyazı (`.srt`) İndirme:** Videoyla birlikte Türkçe, İngilizce, ikisi birden veya tüm dillerde `.srt` altyazı (manuel ya da otomatik) indir.
- **Bölüm (Chapter) Desteği:** Video bölümlerini varsayılan olarak MP4 içine gömer; istersen bölümlere ayırarak ayrı klipler halinde indirir.
- **Toplu Bağlantı (Batch) Kuyruğu:** Birden fazla linki alt alta yapıştırıp tek seferde kuyruğa ekle.
- **Uyumlu MP4 ve ProRes 422 LT:** VP9/AV1/Opus akışlarını macOS'ta **VideoToolbox**, Windows'ta **NVIDIA NVENC** ile yüksek bit hızlı HEVC + AAC MP4'e çevirir; kurgucular için tek tıkla **ProRes 422 LT (`.mov`)** çıktısı da sunar.
- **Gömülü Binary Yok:** `yt-dlp` ve `ffmpeg` repo içinde dağıtılmaz; kurulum betikleri bunları resmi paket yöneticileriyle (Homebrew / winget) kurar.

## Kurulum

### macOS

```bash
./kur.sh
```

Betik eksik araçları (`yt-dlp`, `ffmpeg`, `node`) Homebrew ile kurar, motoru `~/Library/Application Support/Video İndirici` altına kopyalar ve `~/Applications/Video İndirici.app` uygulamasını derler.
Kodda değişiklik yaptıktan sonra `./kur.sh` betiğini yeniden çalıştır.

### Windows

Sistemde Node.js kurulu olmalıdır.

```powershell
powershell -ExecutionPolicy Bypass -File kur.ps1
```

Betik eksik `yt-dlp` ve `ffmpeg` araçlarını `winget` ile kurar, motoru `%LOCALAPPDATA%\VideoIndirici` altına kopyalar, oturum açılınca çalışan zamanlanmış görev ve Başlat menüsü / Masaüstü kısayollarını kurar.

## Dosya Yapısı

| Yol | Ne yapar |
|---|---|
| `sunucu/sunucu.mjs` | Yerel HTTP motoru ve API (yalnız `127.0.0.1:7799`) |
| `sunucu/ytdlp.mjs` | `yt-dlp` ile bilgi alma ve indirme argümanları |
| `sunucu/isler.mjs` | İndirme kuyruğu, ilerleme, yeniden deneme |
| `sunucu/donustur.mjs` | Donanım hızlandırmalı MP4, ProRes ve GIF dönüştürme |
| `sunucu/dil.mjs` | Sunucu tarafı TR / EN dil desteği |
| `arayuz/` | Arayüz (macOS uygulaması, Windows uygulaması ve tarayıcıda aynı) |
| `mac-uygulama/` | Yerel macOS uygulaması (`main.swift`) ve simge çizimi (`simge.swift`) |
| `kur.sh` | macOS kurulum ve `.app` derleme betiği |
| `kur.ps1`, `windows/simge.ps1` | Windows kurulum ve simge oluşturma betikleri |

## Lisans

[MIT](LICENSE)
