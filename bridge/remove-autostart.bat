@echo off
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path ([Environment]::GetFolderPath('Startup')) 'MizanGoldBridge.lnk'; if (Test-Path $p) { Remove-Item $p -Force; Write-Host 'اتشال' } else { Write-Host 'مش موجود' }"
netsh advfirewall firewall delete rule name="Mizan Gold Bridge" >nul 2>&1
echo خلاص: الجسر مش هيشتغل تلقائي.
pause
