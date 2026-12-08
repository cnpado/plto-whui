# 플토 UX 업데이트(각 PC에서 5분마다, 작업 스케줄러가 update.vbs를 통해 창 없이 실행).
# 배포 폴더(source.txt)의 version.txt가 이 PC의 확장 버전과 다르면 확장 폴더를 배포 폴더와 같게 맞춘다.
# manifest.json은 맨 마지막에 바꾼다. 확장은 manifest.json 버전이 바뀐 것을 보고 「업데이트 있음」 알림을 띄우고, 누르면 적용한다(src/background.ts).
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'PlayautoUX'
$ext = Join-Path $root 'extension'
$log = Join-Path $root 'update.log'

function Write-UpdateLog([string]$msg) {
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $msg" | Add-Content -Path $log -Encoding UTF8
  $lines = @(Get-Content -Path $log -Encoding UTF8)
  if ($lines.Count -gt 300) { $lines[-200..-1] | Set-Content -Path $log -Encoding UTF8 }
}

try {
  $src = (Get-Content -Path (Join-Path $root 'source.txt') -Raw -Encoding UTF8).Trim()
  $versionFile = Join-Path $src 'version.txt'
  if (-not (Test-Path -LiteralPath $versionFile)) { throw "배포 폴더에 닿지 않습니다: $src" }
  $remote = (Get-Content -LiteralPath $versionFile -Raw).Trim()

  $manifest = Join-Path $ext 'manifest.json'
  $local = ''
  if (Test-Path -LiteralPath $manifest) { $local = (Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).version }

  # 업데이트 스크립트 자신도 배포 폴더의 것으로 맞춘다(다음 실행부터 적용).
  foreach ($f in 'update.ps1', 'update.vbs') {
    $from = Join-Path $src $f
    $to = Join-Path $root $f
    if ((Test-Path -LiteralPath $from) -and (-not (Test-Path -LiteralPath $to) -or (Get-FileHash -LiteralPath $from).Hash -ne (Get-FileHash -LiteralPath $to).Hash)) {
      Copy-Item -LiteralPath $from -Destination $to -Force
    }
  }

  if ($remote -eq $local) { return }

  $from = Join-Path $src 'extension'
  New-Item -ItemType Directory -Force -Path $ext | Out-Null
  robocopy $from $ext /MIR /XF manifest.json /R:2 /W:2 /NP /NJH /NJS /NFL /NDL | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "파일 복사 실패(robocopy $LASTEXITCODE)" }
  Copy-Item -LiteralPath (Join-Path $from 'manifest.json') -Destination $manifest -Force
  $now = (Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json).version
  Write-UpdateLog "업데이트 $local -> $now"
} catch {
  Write-UpdateLog "오류: $($_.Exception.Message)"
}
