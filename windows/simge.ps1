# Braun Inverted Eject uygulama simgesini .ico olarak çizer (mac-uygulama/simge.swift ile aynı tasarım).
# Kullanım: powershell -File simge.ps1 cikti.ico   (yanına aynı adla 256 px .png de yazar)
param([Parameter(Mandatory)][string]$Cikti)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System.Drawing; using System.Drawing.Drawing2D;
public static class VISimge {
  static GraphicsPath Yuvarlak(float x, float y, float w, float h, float r) {
    var p = new GraphicsPath(); float d = r * 2;
    p.AddArc(x, y, d, d, 180, 90); p.AddArc(x + w - d, y, d, d, 270, 90);
    p.AddArc(x + w - d, y + h - d, d, d, 0, 90); p.AddArc(x, y + h - d, d, d, 90, 90);
    p.CloseFigure(); return p;
  }
  public static Bitmap Ciz() {
    var bmp = new Bitmap(1024, 1024, System.Drawing.Imaging.PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(bmp)) {
      g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      for (int i = 14; i >= 1; i--) {
        using (var gp = Yuvarlak(100 - i * 2, 110 - i * 2, 824 + i * 4, 824 + i * 4, 184 + i * 2))
        using (var b = new SolidBrush(Color.FromArgb(4, 0, 0, 0))) g.FillPath(b, gp);
      }
      using (var zemin = Yuvarlak(100, 100, 824, 824, 184)) {
        using (var lg = new LinearGradientBrush(new PointF(0, 100), new PointF(0, 924), ColorTranslator.FromHtml("#F3F1EC"), ColorTranslator.FromHtml("#E6E3DB")))
          g.FillPath(lg, zemin);
        using (var kenar = new Pen(ColorTranslator.FromHtml("#CFCBC2"), 18))
          g.DrawPath(kenar, zemin);
      }
      // Keskin karbon ters üçgen
      var ucgen = new[] { new PointF(278, 306), new PointF(746, 306), new PointF(512, 622) };
      using (var karbon = new SolidBrush(ColorTranslator.FromHtml("#151513")))
        g.FillPolygon(karbon, ucgen);

      // Sinyal turuncusu taban şeridi
      using (var taban = Yuvarlak(278, 692, 468, 88, 20))
      using (var turuncu = new SolidBrush(ColorTranslator.FromHtml("#E5481B")))
        g.FillPath(turuncu, taban);
    }
    return bmp;
  }
  public static byte[] Png(Bitmap kaynak, int boyut) {
    using (var b = new Bitmap(boyut, boyut, System.Drawing.Imaging.PixelFormat.Format32bppArgb))
    using (var g = Graphics.FromImage(b))
    using (var ms = new System.IO.MemoryStream()) {
      g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.DrawImage(kaynak, new Rectangle(0, 0, boyut, boyut), new Rectangle(72, 72, 880, 880), GraphicsUnit.Pixel);
      b.Save(ms, System.Drawing.Imaging.ImageFormat.Png); return ms.ToArray();
    }
  }
}
'@ -ReferencedAssemblies System.Drawing

$ana = [VISimge]::Ciz()
$boyutlar = 256, 64, 48, 40, 32, 24, 20, 16
$pngler = foreach ($b in $boyutlar) { ,([VISimge]::Png($ana, $b)) }
$ana.Dispose()

$ms = New-Object IO.MemoryStream
$w = New-Object IO.BinaryWriter($ms)
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$boyutlar.Count)
$konum = 6 + 16 * $boyutlar.Count
for ($i = 0; $i -lt $boyutlar.Count; $i++) {
  $b = $boyutlar[$i]; $v = $pngler[$i]
  $w.Write([byte]($b % 256)); $w.Write([byte]($b % 256)); $w.Write([byte]0); $w.Write([byte]0)
  $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$v.Length); $w.Write([uint32]$konum)
  $konum += $v.Length
}
foreach ($v in $pngler) { $w.Write($v) }
$w.Flush()
[IO.File]::WriteAllBytes($Cikti, $ms.ToArray())
[IO.File]::WriteAllBytes([IO.Path]::ChangeExtension($Cikti, '.png'), $pngler[0])
