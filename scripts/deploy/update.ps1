# PLTO whUI 업데이트(각 PC에서 5분마다, 작업 스케줄러가 update.vbs를 통해 창 없이 실행).
# GitHub 최신 릴리스(source.txt)의 version.txt가 지난번 받은 것과 다르면 plto-whui.zip을 받아 확장 폴더를 맞춘다.
# manifest.json은 맨 마지막에 바꾼다. 확장은 manifest.json 버전이 바뀐 것을 보고 「업데이트 있음」 알림을 띄우고, 누르면 적용한다(src/background.ts).
param([switch]$Watch, [string]$SignalVersion)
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

# 예약 작업 하나가 다음 예약 시점까지 신호를 기다린다. 수동 설치는 즉시 반환한다.
if ($Watch) {
  $until = [DateTime]::UtcNow.AddMinutes(5)
  $observed = '0.0.0'
  $nextCheck = [DateTime]::MinValue
  $scriptPath = $PSCommandPath
  do {
    if ([DateTime]::UtcNow -ge $nextCheck) {
      & $scriptPath -SignalVersion $observed
      $nextCheck = [DateTime]::UtcNow.AddMinutes(5)
    }
    try {
      $localVersion = (Get-Content -LiteralPath (Join-Path $ext 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
      if ([version]$localVersion -gt [version]$observed) { $observed = $localVersion }
      $result = Invoke-RestMethod -Uri 'https://apps.khplaza.co.kr:8743/deployment' -Headers @{ 'X-PLTO-Version' = $observed } -TimeoutSec 26 -MaximumRedirection 0
      if ($result.version -match '^\d{1,6}\.\d{1,6}\.\d{1,6}$' -and [version]$result.version -gt [version]$observed) {
        $nextCheck = [DateTime]::UtcNow
        $observed = $result.version
        Write-UpdateLog "배포 신호 $observed"
      }
    } catch { Start-Sleep -Seconds 4 }
  } while ([DateTime]::UtcNow -lt $until -and (Test-Path -LiteralPath $scriptPath))
  return
}

# 예약 경계에서 두 수신기가 겹쳐도 파일 교체는 한 번만 실행한다.
try { $gate = [IO.File]::Open((Join-Path $root 'update.lock'),'OpenOrCreate','ReadWrite','None') }
catch [IO.IOException] { return }
$tmp = Join-Path $env:TEMP ('plto-whui-' + [guid]::NewGuid().ToString('N'))
try {
  $base = (Get-Content -Path (Join-Path $root 'source.txt') -Raw -Encoding UTF8).Trim()
  # 인증된 신호가 알린 버전의 고정 GitHub 경로만 사용한다. 신호가 URL을 결정하지 않는다.
  if ($SignalVersion -match '^\d{1,6}\.\d{1,6}\.\d{1,6}$' -and $SignalVersion -ne '0.0.0' -and
      $base -eq 'https://github.com/cnpado/plto-whui/releases/latest/download') {
    $base = "https://github.com/cnpado/plto-whui/releases/download/v$SignalVersion"
  }
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null

  $vf = Join-Path $tmp 'version.txt'
  try { Invoke-WebRequest -TimeoutSec 20 -Uri "$base/version.txt" -OutFile $vf -UseBasicParsing -Headers @{ 'Cache-Control' = 'no-cache' } }
  catch { throw "GitHub에 닿지 않습니다: $($_.Exception.Message)" }
  $remote = (Get-Content -LiteralPath $vf -Raw).Trim()
  $requested = ($remote -split '\r?\n')[0]
  if ($requested -notmatch '^\d{1,6}\.\d{1,6}\.\d{1,6}$') { throw '버전 형식 오류' }
  $local = ''
  if (Test-Path -LiteralPath $stamp) { $local = (Get-Content -LiteralPath $stamp -Raw).Trim() }
  if ($remote -eq $local -and (Test-Path -LiteralPath (Join-Path $ext 'manifest.json'))) { return }

  $zip = Join-Path $tmp 'plto-whui.zip'
  Invoke-WebRequest -TimeoutSec 120 -Uri "$base/plto-whui.zip" -OutFile $zip -UseBasicParsing
  $pkg = Join-Path $tmp 'pkg'
  Expand-Archive -LiteralPath $zip -DestinationPath $pkg -Force
  $from = Join-Path $pkg 'extension'
  if (-not (Test-Path -LiteralPath (Join-Path $from 'manifest.json'))) { throw '받은 파일에 확장이 없습니다' }

  $downloaded = (Get-Content -LiteralPath (Join-Path $from 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
  if ($downloaded -ne $requested) { throw '버전과 다운로드 파일이 일치하지 않습니다.' }
  if ($local -and [version]$downloaded -lt [version](($local -split '\r?\n')[0])) { throw '이전 버전이므로 건너뜁니다.' }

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
  $gate.Dispose()
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}