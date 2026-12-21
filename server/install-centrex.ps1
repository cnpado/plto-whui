param([string]$ConfigPath)
$ErrorActionPreference = 'Stop'
$expected = '91067999bb25a33bf499d6189db47b2a193fe97029997ac1f3c6c9d27cdad1c8'
function Test-CentrexModule([string]$Path) {
    if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $expected) {
        throw 'LG 모듈이 검증한 버전과 다릅니다. 설치를 중단합니다.'
    }
    $signature = Get-AuthenticodeSignature -LiteralPath $Path
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'CN=BMLINK[, ]') {
        throw 'LG 모듈의 BMLINK 전자서명을 확인할 수 없습니다.'
    }
}
$source = Join-Path $PSScriptRoot 'LGUBaseOpenApi.ocx'
Test-CentrexModule $source
$base = $null
if (!$ConfigPath) {
    $task = Get-ScheduledTask -TaskName 'PLTO Memo Server'
    $action = $task.Actions[0]
    $base = $action.WorkingDirectory
    if ($action.Arguments -match '"([^"]+\\memos\.json)"') {
        $ConfigPath = $Matches[1]
    } elseif ($base) {
        $ConfigPath = Join-Path $base 'memos.json'
    } else { throw '예약 작업의 memos.json 경로를 확인하세요.' }
}
$config = Get-Item -LiteralPath $ConfigPath
$database = (Get-Content -LiteralPath $config.FullName -Raw -Encoding UTF8 | ConvertFrom-Json).database
if (!$database) { throw '메모 DB 설정이 없습니다.' }
if (![IO.Path]::IsPathRooted($database)) {
    if (!$base) { $base = $config.DirectoryName }
    $database = Join-Path $base $database
}
$db = Get-Item -LiteralPath $database
if ($db.PSIsContainer) { throw '메모 DB 파일을 확인하세요.' }
$dir = Join-Path $db.DirectoryName 'centrex'
[IO.Directory]::CreateDirectory($dir) | Out-Null
if ((Get-Item -LiteralPath $dir).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw '연결된 폴더에는 설치하지 않습니다.'
}
$target = Join-Path $dir 'LGUBaseOpenApi.ocx'
if (!(Test-Path -LiteralPath $target)) {
    [IO.File]::Copy($source,$target,$false)
}
Test-CentrexModule $target
Write-Host "설치 확인 완료  $target" -ForegroundColor Green
Write-Host '메모 서버와 기존 설정은 변경하지 않았습니다. 전화 연동 서버 업데이트가 적용되면 모듈을 불러옵니다.'
