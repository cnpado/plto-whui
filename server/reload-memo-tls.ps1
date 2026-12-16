$ErrorActionPreference = 'Stop'
$memoTaskName = 'PLTO Memo Server'
$memoTask = Get-ScheduledTask -TaskName $memoTaskName -ErrorAction SilentlyContinue

# First issuance can happen before the memo service is installed.
if (!$memoTask -or $memoTask.State -ne 'Running') { exit 0 }

Stop-ScheduledTask -InputObject $memoTask
$memoDeadline = (Get-Date).AddSeconds(30)
while ((Get-ScheduledTask -TaskName $memoTaskName).State -eq 'Running') {
    if ((Get-Date) -ge $memoDeadline) { throw 'The memo task did not stop.' }
    Start-Sleep -Milliseconds 500
}
Start-ScheduledTask -TaskName $memoTaskName
Start-Sleep -Seconds 4
if ((Get-ScheduledTask -TaskName $memoTaskName).State -ne 'Running') {
    throw 'The memo task did not start. Check the certificate and private key permissions.'
}
