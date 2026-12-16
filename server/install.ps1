#Requires -RunAsAdministrator
$ErrorActionPreference = 'Stop'
$taskName = 'PLTO Memo Server'
$node = (Get-Command node.exe -CommandType Application).Source
if ([int](& $node -p "process.versions.node.split('.')[0]") -lt 24) { throw 'Node.js 24+ required.' }
$manager = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'manager.mjs')).Path
$config = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'memos.json')).Path
$settings = Get-Content -LiteralPath $config -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($file in @($settings.cert, $settings.key, $settings.updatePublicKey)) {
  if ($file -and !(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing file $file" }
}
if (!$settings.cert -or !$settings.key -or !$settings.database) { throw 'Configure TLS and database first.' }
if (!(Test-Path -LiteralPath (Split-Path -Parent $settings.database) -PathType Container)) { throw 'Missing database directory.' }
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) { throw 'Already installed.' }
$action = New-ScheduledTaskAction -Execute $node -WorkingDirectory $PSScriptRoot -Argument ('"{0}" "{1}"' -f $manager,$config)
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount -RunLevel Limited
$options = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $options | Out-Null
Start-ScheduledTask -TaskName $taskName
Start-Sleep -Seconds 4
if ((Get-ScheduledTask -TaskName $taskName).State -ne 'Running') { throw 'Check Local Service permissions and memos.json.' }
Write-Output 'PLTO Memo Server running.'
