# kurtce-ses.mjs calistirir: klasordeki wav dosyalarini Windows'un kendi kodlayicisiyla mp3 yapar.
param([string]$Klasor)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$uzanti = [System.WindowsRuntimeSystemExtensions].GetMethods()
$bekleSonuc = $uzanti | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$bekleIs = $uzanti | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Sonuc($is, $tur) { $g = $bekleSonuc.MakeGenericMethod($tur).Invoke($null, @($is)); $g.Wait(); $g.Result }
$k = Wait-Sonuc ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Resolve-Path $Klasor).Path)) ([Windows.Storage.StorageFolder])
$cevirici = New-Object Windows.Media.Transcoding.MediaTranscoder
$n = 0
foreach ($w in Get-ChildItem -Path $Klasor -Filter *.wav) {
  $profil = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $profil.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3(22050, 1, 48000)
  $kaynak = Wait-Sonuc ([Windows.Storage.StorageFile]::GetFileFromPathAsync($w.FullName)) ([Windows.Storage.StorageFile])
  $hedef = Wait-Sonuc ($k.CreateFileAsync($w.BaseName + '.mp3', [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $hazir = Wait-Sonuc ($cevirici.PrepareFileTranscodeAsync($kaynak, $hedef, $profil)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $hazir.CanTranscode) { throw "$($w.Name): $($hazir.FailureReason)" }
  $bekleIs.MakeGenericMethod([double]).Invoke($null, @($hazir.TranscodeAsync())).Wait()
  $n++
}
"$n mp3"
