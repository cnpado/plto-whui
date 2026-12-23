# Run once in the Windows account that uses Beeper Desktop.
[CmdletBinding()]
param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$exe = Join-Path $env:LOCALAPPDATA 'Programs\BeeperTexts\Beeper.exe'
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Install Beeper Desktop for this user first.' }
$watch = {
  $exe = Join-Path $env:LOCALAPPDATA 'Programs\BeeperTexts\Beeper.exe'
  $session = [Diagnostics.Process]::GetCurrentProcess().SessionId
  $missed = 0
  while ($true) {
    $found = Get-Process -Name Beeper -ErrorAction SilentlyContinue | Where-Object { $_.SessionId -eq $session -and $_.Path -eq $exe }
    if ($found) { $missed = 0 } else { $missed++ }
    if ($missed -ge 2 -and (Test-Path -LiteralPath $exe -PathType Leaf)) {
      Start-Process -FilePath $exe -WindowStyle Hidden -ErrorAction SilentlyContinue
      $missed = 0
      Start-Sleep -Seconds 240
    }
    Start-Sleep -Seconds 30
  }
}
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$name = 'PLTO Beeper Watch'
if ($CheckOnly) { Write-Output 'Beeper Desktop located. No task installed.'; return }
if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) { throw 'Task already exists.' }
$action = New-ScheduledTaskAction -Execute "$PSHOME\powershell.exe" -Argument ('-NoProfile -NonInteractive -WindowStyle Hidden -Command "' + $watch.ToString() + '"')
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$options = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $options | Out-Null
Start-ScheduledTask -TaskName $name
Write-Output 'PLTO Beeper Watch registered. Check Task Scheduler for status.'
