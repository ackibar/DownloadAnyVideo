// Video İndirici: arayüzü kendi penceresinde açan yerel Mac uygulaması.
// Motoru (node sunucu/sunucu.mjs) gerekirse başlatır, sonra http://127.0.0.1:7799'u WKWebView'da gösterir.
import Cocoa
import WebKit

let ADRES = URL(string: "http://127.0.0.1:7799/")!
let TR = (Locale.preferredLanguages.first ?? "en").lowercased().hasPrefix("tr")
let bilgi = Bundle.main.infoDictionary ?? [:]
let NODE = bilgi["VINode"] as? String ?? "/opt/homebrew/bin/node"
let CALISMA = bilgi["VICalisma"] as? String ?? NSHomeDirectory() + "/Library/Application Support/Video İndirici"

// Braun Broadcast Deck zemin rengi (stil.css --zemin ile aynı: taş grisi / karbon).
let ZEMIN = NSColor(name: nil) { g in
  g.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
    ? NSColor(srgbRed: 0x1a / 255, green: 0x1a / 255, blue: 0x18 / 255, alpha: 1)
    : NSColor(srgbRed: 0xec / 255, green: 0xea / 255, blue: 0xe4 / 255, alpha: 1)
}

// Pencerenin üst şeridi sayfanın kendi başlığıdır. Bu görünüm şeridin boş yerlerinde pencereyi sürükler;
// düğmelerin olduğu dikdörtgenleri (sayfa bildirir) tıklamalar için web görünümüne bırakır.
final class SurukleAlani: NSView {
  var yukseklik: CGFloat = 0
  var engeller: [NSRect] = []
  override var isFlipped: Bool { true }
  override func hitTest(_ p: NSPoint) -> NSView? {
    let q = convert(p, from: superview)
    guard q.y >= 0, q.y < yukseklik, bounds.contains(q) else { return nil }
    return engeller.contains { $0.contains(q) } ? nil : self
  }
  override func mouseDown(with e: NSEvent) {
    if e.clickCount == 2 { window?.performZoom(nil) } else { window?.performDrag(with: e) }
  }
}

final class Uygulama: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  var pencere: NSWindow!
  var web: WKWebView!
  let surukle = SurukleAlani()
  var deneme = 0
  var isikX: [NSWindow.ButtonType: CGFloat] = [:]

  func applicationDidFinishLaunching(_ n: Notification) {
    menuKur()
    let yap = WKWebViewConfiguration()
    for ad in ["rozet", "surukle"] { yap.userContentController.add(self, name: ad) }
    yap.userContentController.addUserScript(WKUserScript(
      source: "document.documentElement.classList.add('yerel')", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: .zero, configuration: yap)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    web.autoresizingMask = [.width, .height]

    pencere = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1060, height: 820),
                       styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                       backing: .buffered, defer: false)
    pencere.title = TR ? "Video İndirici" : "Video Downloader"
    pencere.titleVisibility = .hidden
    pencere.titlebarAppearsTransparent = true
    pencere.backgroundColor = ZEMIN
    pencere.minSize = NSSize(width: 720, height: 560)
    pencere.delegate = self
    pencere.isReleasedWhenClosed = false
    let icerik = NSView()
    pencere.contentView = icerik
    web.frame = icerik.bounds
    icerik.addSubview(web)
    surukle.frame = icerik.bounds
    surukle.autoresizingMask = [.width, .height]
    icerik.addSubview(surukle)
    pencere.center()
    pencere.setFrameAutosaveName("AnaPencere")
    isiklariYerlestir()
    pencere.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)

    motoruHazirla()
  }

  // Trafik ışıklarını sayfanın 52 px'lik üst şeridinin ortasına indir.
  func isiklariYerlestir() {
    let serit: CGFloat = 52
    guard let kapat = pencere.standardWindowButton(.closeButton), let kap = kapat.superview?.superview,
          !pencere.styleMask.contains(.fullScreen) else { return }
    var f = kap.frame
    f.size.height = serit
    f.origin.y = pencere.frame.height - serit
    kap.frame = f
    for t in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] {
      guard let b = pencere.standardWindowButton(t) else { continue }
      if isikX[t] == nil { isikX[t] = b.frame.origin.x + 6 }
      b.setFrameOrigin(NSPoint(x: isikX[t]!, y: (serit - b.frame.height) / 2))
    }
  }
  func windowDidResize(_ n: Notification) { isiklariYerlestir() }
  func windowDidExitFullScreen(_ n: Notification) { isiklariYerlestir() }
  func windowDidBecomeKey(_ n: Notification) { isiklariYerlestir() }

  // ——— Motor ———
  func motorAcikMi(_ sonuc: @escaping (Bool) -> Void) {
    var r = URLRequest(url: ADRES.appendingPathComponent("api/isler"))
    r.setValue("1", forHTTPHeaderField: "X-Video-Indirici")
    r.timeoutInterval = 2
    URLSession.shared.dataTask(with: r) { _, yanit, _ in
      DispatchQueue.main.async { sonuc((yanit as? HTTPURLResponse)?.statusCode == 200) }
    }.resume()
  }

  func motoruHazirla() {
    motorAcikMi { acik in
      if acik { self.web.load(URLRequest(url: ADRES)); return }
      self.yukleniyor(TR ? "Motor başlatılıyor…" : "Starting engine…")
      self.motoruBaslat()
      self.bekle()
    }
  }

  func motoruBaslat() {
    let log = NSHomeDirectory() + "/Library/Logs/VideoIndirici.log"
    FileManager.default.createFile(atPath: log, contents: nil)
    let p = Process()
    p.executableURL = URL(fileURLWithPath: NODE)
    p.arguments = ["sunucu/sunucu.mjs"]
    p.currentDirectoryURL = URL(fileURLWithPath: CALISMA)
    var ortam = ProcessInfo.processInfo.environment
    ortam["PATH"] = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
    p.environment = ortam
    p.standardInput = FileHandle.nullDevice
    if let h = FileHandle(forWritingAtPath: log) { p.standardOutput = h; p.standardError = h }
    // Motor arka planda çalışmaya devam eder.
    do { try p.run() } catch { yukleniyor(TR ? "Motor başlatılamadı: \(error.localizedDescription). kur.sh'yi yeniden çalıştır." : "Failed to start engine: \(error.localizedDescription). Re-run kur.sh.") }
  }

  func bekle() {
    deneme += 1
    motorAcikMi { acik in
      if acik { self.web.load(URLRequest(url: ADRES)); return }
      if self.deneme > 50 { return self.yukleniyor(TR ? "Motor yanıt vermiyor. Kayıt: ~/Library/Logs/VideoIndirici.log" : "Engine not responding. Log: ~/Library/Logs/VideoIndirici.log") }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.bekle() }
    }
  }

  func yukleniyor(_ metin: String) {
    let m = metin.replacingOccurrences(of: "<", with: "&lt;")
    web.loadHTMLString("""
      <style>html{color-scheme:light dark}body{margin:0;height:100vh;display:grid;place-items:center;
      font:500 14px -apple-system;color:#8a8a93;-webkit-user-select:none}</style><body>\(m)</body>
      """, baseURL: nil)
  }

  // ——— Sayfadan gelen iletiler ———
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) {
    switch m.name {
    case "rozet":
      let n = (m.body as? NSNumber)?.intValue ?? 0
      NSApp.dockTile.badgeLabel = n > 0 ? String(n) : nil
    case "surukle":
      guard let d = m.body as? [String: Any] else { return }
      surukle.yukseklik = CGFloat((d["h"] as? NSNumber)?.doubleValue ?? 0)
      surukle.engeller = (d["engel"] as? [[NSNumber]] ?? []).compactMap { r in
        r.count == 4 ? NSRect(x: r[0].doubleValue, y: r[1].doubleValue, width: r[2].doubleValue, height: r[3].doubleValue) : nil
      }
    default: break
    }
  }

  // Dış bağlantılar varsayılan tarayıcıda açılır.
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler karar: @escaping (WKNavigationActionPolicy) -> Void) {
    if let u = a.request.url, a.navigationType == .linkActivated, !["127.0.0.1", "localhost"].contains(u.host ?? "") {
      NSWorkspace.shared.open(u); return karar(.cancel)
    }
    karar(.allow)
  }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url { NSWorkspace.shared.open(u) }
    return nil
  }
  // Motor yeniden başlarsa sayfa düşer; tekrar bağlan.
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
    deneme = 0; yukleniyor(TR ? "Motora bağlanılıyor…" : "Connecting to engine…"); motoruBaslat(); bekle()
  }
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler tamam: @escaping () -> Void) {
    let a = NSAlert(); a.messageText = m; a.beginSheetModal(for: pencere) { _ in tamam() }
  }
  func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler tamam: @escaping (Bool) -> Void) {
    let a = NSAlert(); a.messageText = m; a.addButton(withTitle: TR ? "Tamam" : "OK"); a.addButton(withTitle: TR ? "Vazgeç" : "Cancel")
    a.beginSheetModal(for: pencere) { y in tamam(y == .alertFirstButtonReturn) }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

  // ——— Menü (kopyala/yapıştır kısayolları için gerekli) ———
  func menuKur() {
    let ana = NSMenu()
    func alt(_ ad: String, _ ogeler: [NSMenuItem]) {
      let m = NSMenu(title: ad); ogeler.forEach(m.addItem)
      let o = NSMenuItem(); o.submenu = m; ana.addItem(o)
    }
    func oge(_ ad: String, _ s: Selector?, _ k: String, _ ek: NSEvent.ModifierFlags = []) -> NSMenuItem {
      let o = NSMenuItem(title: ad, action: s, keyEquivalent: k)
      if !ek.isEmpty { o.keyEquivalentModifierMask = [.command, ek] }
      return o
    }
    let ad = TR ? "Video İndirici" : "Video Downloader"
    let digerleri = oge(TR ? "Diğerlerini Gizle" : "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", .option)
    alt(ad, [
      oge(TR ? "\(ad) Hakkında" : "About \(ad)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
      .separator(),
      oge(TR ? "\(ad)'yi Gizle" : "Hide \(ad)", #selector(NSApplication.hide(_:)), "h"), digerleri,
      .separator(),
      oge(TR ? "\(ad)'den Çık" : "Quit \(ad)", #selector(NSApplication.terminate(_:)), "q"),
    ])
    alt(TR ? "Düzen" : "Edit", [
      oge(TR ? "Geri Al" : "Undo", Selector(("undo:")), "z"), oge(TR ? "Yinele" : "Redo", Selector(("redo:")), "z", .shift),
      .separator(),
      oge(TR ? "Kes" : "Cut", #selector(NSText.cut(_:)), "x"), oge(TR ? "Kopyala" : "Copy", #selector(NSText.copy(_:)), "c"),
      oge(TR ? "Yapıştır" : "Paste", #selector(NSText.paste(_:)), "v"), oge(TR ? "Tümünü Seç" : "Select All", #selector(NSText.selectAll(_:)), "a"),
    ])
    alt(TR ? "Görüntü" : "View", [oge(TR ? "Yenile" : "Reload", #selector(WKWebView.reload(_:)), "r")])
    let pencereMenu = NSMenu(title: TR ? "Pencere" : "Window")
    pencereMenu.addItem(oge(TR ? "Küçült" : "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
    pencereMenu.addItem(oge(TR ? "Kapat" : "Close", #selector(NSWindow.performClose(_:)), "w"))
    let po = NSMenuItem(); po.submenu = pencereMenu; ana.addItem(po)
    NSApp.mainMenu = ana
    NSApp.windowsMenu = pencereMenu
  }
}

let uygulama = NSApplication.shared
let temsilci = Uygulama()
uygulama.delegate = temsilci
uygulama.setActivationPolicy(.regular)
uygulama.run()
