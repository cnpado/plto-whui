# 플토 UX 설치(각 PC에서 한 번). 배포 폴더의 설치.cmd가 이 스크립트를 실행한다.
# - 확장 파일을 이 PC(%LOCALAPPDATA%\PlayautoUX\extension)로 복사한다.
# - 5분마다 배포 폴더에서 새 버전을 가져오는 작업을 작업 스케줄러에 등록한다(이 사용자로, 관리자 권한 불필요).
# - Chrome에 한 번 「압축해제된 확장 프로그램」으로 올리는 방법을 안내한다.
$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$root = Join-Path $env:LOCALAPPDATA 'PlayautoUX'
$ext = Join-Path $root 'extension'
$task = 'PlayautoUX Update'

Write-Host ''
Write-Host '플토 UX 설치' -ForegroundColor Cyan
Write-Host "배포 폴더: $src"

New-Item -ItemType Directory -Force -Path $root | Out-Null
Set-Content -Path (Join-Path $root 'source.txt') -Value $src -Encoding UTF8
Copy-Item -LiteralPath (Join-Path $src 'update.ps1'), (Join-Path $src 'update.vbs') -Destination $root -Force

# 첫 복사
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'update.ps1')
if (-not (Test-Path -LiteralPath (Join-Path $ext 'manifest.json'))) {
  Write-Host '확장 파일을 복사하지 못했습니다. 자세한 내용:' -ForegroundColor Red
  Get-Content -Path (Join-Path $root 'update.log') -Tail 5 -ErrorAction SilentlyContinue
  exit 1
}
$version = (Get-Content -LiteralPath (Join-Path $ext 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version

# 5분마다 업데이트 받기(창 없이)
$vbs = Join-Path $root 'update.vbs'
schtasks.exe /Create /F /TN $task /SC MINUTE /MO 5 /TR "wscript.exe `"$vbs`"" | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host '자동 업데이트 작업을 등록하지 못했습니다.' -ForegroundColor Yellow }

Set-Clipboard -Value $ext
Write-Host ''
Write-Host "설치했습니다(버전 $version). 이제 Chrome에서 한 번만 아래를 해 주세요." -ForegroundColor Green
Write-Host '  1. 주소창에 chrome://extensions 를 열고, 오른쪽 위 「개발자 모드」를 켭니다.'
Write-Host '  2. 예전에 넣어 둔 「플토 2.0 UX 개편」이 있으면 「삭제」합니다(두 개가 같이 돌지 않게).'
Write-Host '  3. 「압축해제된 확장 프로그램 로드」를 누르고, 폴더 주소 칸에 붙여넣기(Ctrl+V) 후 「폴더 선택」.'
Write-Host "     (폴더 주소는 클립보드에 복사해 두었습니다: $ext)"
Write-Host '  4. 플토 탭을 새로고침합니다.'
Write-Host ''
Write-Host '이후 새 버전이 오면 「플토 UX 업데이트가 있습니다」 알림이 뜹니다. 누르면 업데이트되고 플토 탭이 새로고침됩니다.'
try { Start-Process 'chrome.exe' 'chrome://extensions' } catch { }
