// Render a brochure PDF's pages with macOS PDFKit — no poppler needed.
//
//   swift brochure.swift <pdf> <outdir>                 every page at 500 px + contact sheets (sheet1.jpg …, 20 pages each)
//   swift brochure.swift <pdf> <outdir> 5000 3 6 35     those pages at 5000 px on the long side, as PNG, to crop from
//
// Also writes text.txt (each page's text) on the first form. Spreads come out as one wide page:
// crop the half you want with crop.py.
import PDFKit
import AppKit

let a = CommandLine.arguments
guard a.count >= 3, let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else {
  print("usage: swift brochure.swift <pdf> <outdir> [longSide page page …]"); exit(2)
}
let out = a[2]
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)

func render(_ i: Int, _ longSide: CGFloat) -> NSBitmapImageRep {
  let p = doc.page(at: i)!
  let b = p.bounds(for: .mediaBox)
  let s = longSide / max(b.width, b.height)
  let w = Int(b.width * s), h = Int(b.height * s)
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8,
                             samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                             bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  let ctx = NSGraphicsContext(bitmapImageRep: rep)!
  NSGraphicsContext.current = ctx
  let cg = ctx.cgContext
  cg.setFillColor(NSColor.white.cgColor); cg.fill(CGRect(x: 0, y: 0, width: w, height: h))
  cg.interpolationQuality = .high
  cg.scaleBy(x: s, y: s)
  p.draw(with: .mediaBox, to: cg)
  NSGraphicsContext.restoreGraphicsState()
  return rep
}

func write(_ rep: NSBitmapImageRep, _ path: String, png: Bool) {
  let d = png ? rep.representation(using: .png, properties: [:])!
              : rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82])!
  try! d.write(to: URL(fileURLWithPath: path))
}

if a.count > 3 {
  let long = CGFloat(Double(a[3]) ?? 5000)
  for n in a[4...] {
    guard let k = Int(n), k >= 1, k <= doc.pageCount else { print("no page \(n)"); continue }
    write(render(k - 1, long), String(format: "%@/p%02d.png", out, k), png: true)
    print(String(format: "%@/p%02d.png", out, k))
  }
  exit(0)
}

print("pages \(doc.pageCount)")
var text = ""
var thumbs: [NSBitmapImageRep] = []
for i in 0..<doc.pageCount {
  text += "=== page \(i + 1)\n" + (doc.page(at: i)!.string ?? "") + "\n"
  let r = render(i, 500)
  write(r, String(format: "%@/p%02d.jpg", out, i + 1), png: false)
  thumbs.append(r)
}
try! text.write(toFile: out + "/text.txt", atomically: true, encoding: .utf8)

// contact sheets: 4 across, 5 down, the page number over each
let cw = 500, ch = 300, lab = 26, cols = 4, per = 20
for (si, start) in stride(from: 0, to: thumbs.count, by: per).enumerated() {
  let chunk = Array(thumbs[start..<min(start + per, thumbs.count)])
  let rows = (chunk.count + cols - 1) / cols
  let W = cols * cw, H = rows * (ch + lab)
  let sheet = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                               bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: sheet)
  NSColor.white.setFill(); NSRect(x: 0, y: 0, width: W, height: H).fill()
  for (j, r) in chunk.enumerated() {
    let x = (j % cols) * cw, top = (j / cols) * (ch + lab)
    let y = H - top - lab - ch  // AppKit's origin is bottom-left
    let sc = min(CGFloat(cw - 8) / CGFloat(r.pixelsWide), CGFloat(ch) / CGFloat(r.pixelsHigh))
    r.draw(in: NSRect(x: CGFloat(x) + 4, y: CGFloat(y), width: CGFloat(r.pixelsWide) * sc, height: CGFloat(r.pixelsHigh) * sc))
    ("p\(start + j + 1)" as NSString).draw(at: NSPoint(x: x + 6, y: H - top - lab + 4),
      withAttributes: [.font: NSFont.systemFont(ofSize: 16), .foregroundColor: NSColor.black])
  }
  NSGraphicsContext.restoreGraphicsState()
  write(sheet, "\(out)/sheet\(si + 1).jpg", png: false)
  print("\(out)/sheet\(si + 1).jpg")
}
