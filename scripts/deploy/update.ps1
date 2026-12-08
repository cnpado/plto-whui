# PLTO whUI 업데이트(각 PC에서 5분마다, 작업 스케줄러가 update.vbs를 통해 창 없이 실행).
# GitHub 최신 릴리스(source.txt)의 version.txt가 지난번 받은 것과 다르면 plto-whui.zip을 받아 확장 폴더를 맞춘다.
# manifest.json은 맨 마지막에 바꾼다. 확장은 manifest.json 버전이 바뀐 것을 보고 「업데이트 있음」 알림을 띄우고, 누르면 적용한다(src/background.ts).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Join-Path $env:LOCALAPPDATA 'PLTO-whUI'
$ext = Join-Path $root 'extension'
$log = Join-Path $root 'update.log'
$stamp = Join-Path $root 'installed.txt'

function Write-UpdateLog([string]$msg) {
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $msg" | Add-Content -Path $log -Encoding UTF8
  $lines = @(Get-Content -Path $log -Encoding UTF8)
  if ($lines.Count -gt 300) { $lines[-200..-1] | Set-Content -Path $log -Encoding UTF8 }
}

$tmp = Join-Path $env:TEMP ('plto-whui-' + [guid]::NewGuid().ToString('N'))
try {
  $base = (Get-Content -Path (Join-Path $root 'source.txt') -Raw -Encoding UTF8).Trim()
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null

  $vf = Join-Path $tmp 'version.txt'
  try { Invoke-WebRequest -Uri "$base/version.txt" -OutFile $vf -UseBasicParsing -Headers @{ 'Cache-Control' = 'no-cache' } }
  catch { throw "GitHub에 닿지 않습니다: $($_.Exception.Message)" }
  $remote = (Get-Content -LiteralPath $vf -Raw).Trim()
  $local = ''
  if (Test-Path -LiteralPath $stamp) { $local = (Get-Content -LiteralPath $stamp -Raw).Trim() }
  if ($remote -eq $local -and (Test-Path -LiteralPath (Join-Path $ext 'manifest.json'))) { return }

  $zip = Join-Path $tmp 'plto-whui.zip'
  Invoke-WebRequest -Uri "$base/plto-whui.zip" -OutFile $zip -UseBasicParsing
  $pkg = Join-Path $tmp 'pkg'
  Expand-Archive -LiteralPath $zip -DestinationPath $pkg -Force
  $from = Join-Path $pkg 'extension'
  if (-not (Test-Path -LiteralPath (Join-Path $from 'manifest.json'))) { throw '받은 파일에 확장이 없습니다' }

  # 업데이트 스크립트 자신도 새것으로 맞춘다(다음 실행부터 적용).
  foreach ($f in 'update.ps1', 'update.vbs') {
    $p = Join-Path $pkg $f
    if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination (Join-Path $root $f) -Force }
  }

  $before = ''
  $manifest = Join-Path $ext 'manifest.json'
  if (Test-Path -LiteralPath $manifest) { $before = (Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).version }
  New-Item -ItemType Directory -Force -Path $ext | Out-Null
  robocopy $from $ext /MIR /XF manifest.json /R:2 /W:2 /NP /NJH /NJS /NFL /NDL | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "파일 복사 실패(robocopy $LASTEXITCODE)" }
  Copy-Item -LiteralPath (Join-Path $from 'manifest.json') -Destination $manifest -Force
  Set-Content -LiteralPath $stamp -Value $remote -Encoding ASCII
  $now = (Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).version
  Write-UpdateLog "업데이트 $before -> $now"
} catch {
  Write-UpdateLog "오류: $($_.Exception.Message)"
} finally {
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}