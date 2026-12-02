# Video İndirici Windows kurulumu: motoru kopyalar, oturum açılınca başlatan görev ve Başlat menüsü/Masaüstü kısayolu
# (Edge uygulama penceresi) kurar.
# Kullanım: powershell -ExecutionPolicy Bypass -File kur.ps1
$ErrorActionPreference = 'Stop'
$kok = Split-Path -Parent $MyInvocation.MyCommand.Path
foreach ($a in 'yt-dlp','ffmpeg') {
  if (-not (Get-Command $a -ErrorAction SilentlyContinue)) {
    $id = @{ 'yt-dlp'='yt-dlp.yt-dlp'; 'ffmpeg'='Gyan.FFmpeg' }[$a]
    Write-Host "-> $a kuruluyor (winget)"
    winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements | Out-Null
  }
}
$node = (Get-Command node -ErrorAction Stop).Source
$calisma = Join-Path $env:LOCALAPPDATA 'VideoIndirici'
New-Item -ItemType Directory -Force $calisma | Out-Null
# ayarlar.json korunur
robocopy "$kok\sunucu" "$calisma\sunucu" /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
robocopy "$kok\arayuz" "$calisma\arayuz" /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
# Başlatıcı (gizli pencere) + oturum açılınca görev
$vbs = Join-Path $calisma 'baslat.vbs'
Set-Content -Encoding ASCII $vbs "CreateObject(`"WScript.Shell`").Run `"`"`"$node`"`" `"`"$calisma\sunucu\sunucu.mjs`"`"`", 0, False"
$eylem = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$vbs`""
$tetik = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
# Görev zaten aynı başlatıcıyı çalıştırıyorsa dokunma (yönetici olarak açılmış görev yeniden yazılamayabilir).
$gorev = Get-ScheduledTask -TaskName 'VideoIndirici' -ErrorAction SilentlyContinue
if (-not $gorev -or $gorev.Actions[0].Arguments -ne "`"$vbs`"") {
  try { Register-ScheduledTask -TaskName 'VideoIndirici' -Action $eylem -Trigger $tetik -Force | Out-Null }
  catch { Write-Warning "Zamanlanmış görev yazılamadı ($($_.Exception.Message)). kur.ps1'i bir kez yönetici olarak çalıştır." }
}
# Eski motoru yalnız portundan bulup kapat (yeni kod yüklensin), sonra yeniden başlat.
(netstat -ano | Select-String '127\.0\.0\.1:7799\s+\S+\s+LISTENING\s+(\d+)').Matches |
  ForEach-Object { Stop-Process -Id ([int]$_.Groups[1].Value) -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500
try { Start-ScheduledTask -TaskName 'VideoIndirici' } catch { Start-Process wscript.exe "`"$vbs`"" }

# Simge (.ico + bildirimler için .png)
$simge = Join-Path $calisma 'simge.ico'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$kok\windows\simge.ps1" $simge
if ($LASTEXITCODE) { throw 'Simge çizilemedi' }

# Uygulama penceresi: Edge uygulama kipi (sekmesiz, adres çubuksuz kendi penceresi). Ayrı --user-data-dir kullanma:
# Edge yeni profile hesabı otomatik bağlayıp eklentileri eşitliyor, fazladan pencereler açıyor.
$edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction SilentlyContinue).'(default)'
if (-not $edge) { $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe" }
if (-not (Test-Path $edge)) { throw 'Microsoft Edge bulunamadı' }
# Motor kapalıysa önce başlatır, port açılınca pencereyi açar.
$ac = Join-Path $calisma 'ac.vbs'
Set-Content -Encoding ASCII $ac @"
' Video Indirici baslatici: motor kapaliysa acar, hazir olunca uygulama penceresini acar.
Set sh = CreateObject("WScript.Shell")
Function Acik()
  On Error Resume Next
  Dim h: Set h = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  h.setTimeouts 800, 800, 800, 800
  h.open "GET", "http://127.0.0.1:7799/", False
  h.send
  Acik = (Err.Number = 0) And (h.status = 200)
End Function
If Not Acik() Then
  sh.Run "wscript.exe ""$vbs""", 0, False
  For i = 1 To 80
    WScript.Sleep 250
    If Acik() Then Exit For
  Next
End If
sh.Run """$edge"" --app=http://127.0.0.1:7799/ --window-size=1060,820", 1, False
"@
$kabuk = New-Object -ComObject WScript.Shell
$kisayollar = @(
  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Video İndirici.lnk'),
  (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Video İndirici.lnk')
)
foreach ($yol in $kisayollar) {
  # WScript.Shell "İ"yi dosya adında "I"ya çeviriyor: ASCII adla yazıp sonra yeniden adlandır.
  $gecici = Join-Path (Split-Path $yol) 'VideoIndirici-kur.lnk'
  Remove-Item $gecici, ($yol -replace 'İ', 'I') -Force -ErrorAction SilentlyContinue
  $k = $kabuk.CreateShortcut($gecici)
  $k.TargetPath = "$env:WINDIR\System32\wscript.exe"
  $k.Arguments = "`"$ac`""
  $k.IconLocation = "$simge,0"
  $k.Description = 'Video İndirici'
  $k.WorkingDirectory = $calisma
  $k.Save()
  Move-Item -LiteralPath $gecici -Destination $yol -Force
}
# Bildirimlerde "Video İndirici" adı ve simgesi görünsün (sunucu bu kimlikle toast gösterir).
$aumid = 'HKCU:\Software\Classes\AppUserModelId\VideoIndirici'
New-Item -Force $aumid | Out-Null
Set-ItemProperty $aumid DisplayName 'Video İndirici'
Set-ItemProperty $aumid IconUri ([IO.Path]::ChangeExtension($simge, '.png'))

Write-Host "OK: Başlat menüsü ve Masaüstünde 'Video İndirici' kısayolu hazır. Motor: http://127.0.0.1:7799  (kod değişince kur.ps1'i yeniden çalıştır)"
