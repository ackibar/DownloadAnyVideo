// Braun Inverted Eject uygulama simgesi: swift simge.swift cikti.png (1024×1024)
import AppKit

let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 1024, pixelsHigh: 1024, bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let r = { (h: Int) in CGFloat((h >> 16) & 255) / 255 }, g = { (h: Int) in CGFloat((h >> 8) & 255) / 255 }, b = { (h: Int) in CGFloat(h & 255) / 255 }
func renk(_ h: Int, _ a: CGFloat = 1) -> NSColor { NSColor(srgbRed: r(h), green: g(h), blue: b(h), alpha: a) }

// macOS simge ızgarası: 824×824 sıcak taş grisi gövde
let kare = NSRect(x: 100, y: 100, width: 824, height: 824)
let zemin = NSBezierPath(roundedRect: kare, xRadius: 184, yRadius: 184)
NSGraphicsContext.saveGraphicsState()
let golge = NSShadow(); golge.shadowColor = renk(0x000000, 0.24); golge.shadowBlurRadius = 26; golge.shadowOffset = NSSize(width: 0, height: -10)
golge.set()
renk(0xECEAE4).setFill(); zemin.fill()
NSGraphicsContext.restoreGraphicsState()

NSGradient(colors: [renk(0xF3F1EC), renk(0xE6E3DB)], atLocations: [0, 1], colorSpace: .sRGB)!.draw(in: zemin, angle: -90)
renk(0xCFCBC2).setStroke()
zemin.lineWidth = 18
zemin.stroke()

// Keskin karbon ters üçgen (y ekseni macOS'ta yukarı)
renk(0x151513).setFill()
let ucgen = NSBezierPath()
ucgen.move(to: NSPoint(x: 278, y: 718))
ucgen.line(to: NSPoint(x: 746, y: 718))
ucgen.line(to: NSPoint(x: 512, y: 402))
ucgen.close()
ucgen.fill()

// Sinyal turuncusu mekanik taban şeridi
renk(0xE5481B).setFill()
NSBezierPath(roundedRect: NSRect(x: 278, y: 244, width: 468, height: 88), xRadius: 20, yRadius: 20).fill()

NSGraphicsContext.current = nil
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
