# باكب لآخر تحديثات البرنامج جوه نفس مجلد البرنامج: backups\<timestamp>\
# شغّله بأي وقت: powershell -ExecutionPolicy Bypass -File F:\gold-shop-app\backup.ps1
$src = $PSScriptRoot
if (-not $src) { $src = 'F:\gold-shop-app' }
$stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
$dst = Join-Path $src "backups\$stamp"
New-Item -ItemType Directory -Path $dst -Force | Out-Null
$files = @('index.html','gold-math.js','sw.js','version.json','manifest.webmanifest','backup.ps1')
foreach ($f in $files) { $p = Join-Path $src $f; if (Test-Path $p) { Copy-Item $p $dst -Force } }
$tdst = Join-Path $dst 'tests'
New-Item -ItemType Directory -Path $tdst -Force | Out-Null
Get-ChildItem (Join-Path $src 'tests\*.test.js') | ForEach-Object { Copy-Item $_.FullName $tdst -Force }
$exe = Get-ChildItem (Join-Path $src 'MizanGold-Setup-*.exe') -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($exe) { Copy-Item $exe.FullName $dst -Force }
try { git -C $src log --oneline -15 | Out-File (Join-Path $dst 'git-log.txt') -Encoding utf8 } catch {}
Write-Output "BACKUP_AT: $dst"
Get-ChildItem $dst -Recurse -File | Select-Object Name, @{n='KB';e={[math]::Round($_.Length/1KB)}} | Format-Table -AutoSize | Out-String -Width 150
