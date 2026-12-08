# 플토 UX 제거(각 PC). 자동 업데이트 작업을 지우고, 파일 폴더를 연다(Chrome에서 확장을 먼저 삭제한 뒤 폴더를 지운다).
$root = Join-Path $env:LOCALAPPDATA 'PlayautoUX'
schtasks.exe /Delete /F /TN 'PlayautoUX Update' 2>$null | Out-Null
Write-Host '자동 업데이트를 껐습니다.' -ForegroundColor Green
Write-Host '  1. chrome://extensions 에서 「플토 2.0 UX 개편」을 「삭제」합니다.'
Write-Host "  2. 그다음 이 폴더를 지우면 끝입니다: $root"
if (Test-Path -LiteralPath $root) { Start-Process explorer.exe $root }
