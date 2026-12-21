@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo تفعيل تشغيل الجسر تلقائيًا مع الويندوز...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$w=New-Object -ComObject WScript.Shell; $p=Join-Path ([Environment]::GetFolderPath('Startup')) 'MizanGoldBridge.lnk'; $s=$w.CreateShortcut($p); $s.TargetPath='%~dp0goldshop-bridge.exe'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Description='Mizan Gold Bridge'; $s.Save(); Write-Host ('تم: '+$p)"
netsh advfirewall firewall add rule name="Mizan Gold Bridge" dir=in action=allow protocol=TCP localport=47821 >nul 2>&1
start "" /min "%~dp0goldshop-bridge.exe"
echo تم. الجسر شغال وهيشتغل لوحده مع كل تشغيل للكمبيوتر.
pause
