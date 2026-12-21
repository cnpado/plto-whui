' Runs update.ps1 (same folder) without a console window. Started by Task Scheduler every 5 minutes.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\update.ps1"" -Watch", 0, False
