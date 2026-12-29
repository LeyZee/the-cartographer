# click.ps1 - goes through the real windows of the setup, by the names a screen reader hears. The windows stay off the screen, and no mouse moves.
#   powershell -ExecutionPolicy Bypass -File setup\click.ps1 <The-Cartographer-Setup.exe> <new folder>
param([string]$Setup, [string]$Folder)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$A = [System.Windows.Automation.AutomationElement]
$bad = 0
function Say($good, $what) { if ($good) { "ok - $what" } else { $script:bad++; "FAILED - $what" } }
function Find-Named($id, $name, $seconds) {
  $c = New-Object System.Windows.Automation.AndCondition((New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, $id)), (New-Object System.Windows.Automation.PropertyCondition($A::NameProperty, $name)))
  $t = [Diagnostics.Stopwatch]::StartNew()
  do {
    foreach ($w in $A::RootElement.FindAll('Children', (New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, $id)))) {
      $e = $w.FindFirst('Descendants', $c)
      if ($e) { return $e }
    }
    Start-Sleep -Milliseconds 80
  } while ($t.Elapsed.TotalSeconds -lt $seconds)
}
function Push-Named($id, $name, $seconds) {
  $e = Find-Named $id $name $seconds
  if (-not $e) { return $false }
  $e.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
  $true
}
$env:CARTOGRAPHER_QUIET = '1'
$env:CARTOGRAPHER_NO_WINDOW = '1'
$env:CARTOGRAPHE_PORT = '4578'
$env:CARTOGRAPHE_DOCUMENTS = "$Folder\documents"
$dir = "$Folder\The Cartographer"
$data = "$Folder\data"
$exe = "$dir\The Cartographer.exe"

$p = Start-Process $Setup -ArgumentList "`"/dir=$dir`"", "`"/data=$data`"", '/trial', '/lang=en' -PassThru
Say (Find-Named $p.Id 'Install' 15) 'the first page has one button, Install'
$null = Push-Named $p.Id 'Licence' 2
Say (Push-Named $p.Id 'Back' 5) 'the licence opens and closes'
$fr = "Fran$([char]0xe7)ais"
$null = Push-Named $p.Id $fr 5
Say (Find-Named $p.Id 'Installer' 5) 'one click turns it into French'
$null = Push-Named $p.Id 'English' 5
$null = Push-Named $p.Id 'Install' 5
Say (Push-Named $p.Id 'Stop' 10) 'it can be stopped'
Say (Find-Named $p.Id 'Install' 20) 'stopped, it is back on the first page'
Say (-not (Test-Path $dir)) 'and nothing is left behind'
$t = [Diagnostics.Stopwatch]::StartNew()
$null = Push-Named $p.Id 'Install' 5
$box = Find-Named $p.Id 'Keep it up to date' 120
Say $box "installed with one click, in $([int]$t.Elapsed.TotalSeconds) s"
$toggle = $box.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
$toggle.Toggle()
Start-Sleep -Milliseconds 300
Say ((Get-Content "$dir\installed.json" -Raw) -match '"updates":false') 'the updates can be switched off there'
$toggle.Toggle()
$null = Push-Named $p.Id 'Open The Cartographer' 5
Say ($p.WaitForExit(8000)) 'Open closes the setup'
$up = $false
for ($i = 0; $i -lt 150 -and -not $up; $i++) {
  Start-Sleep -Milliseconds 200
  try { $k = Get-Content "$data\maps\.open.json" -Raw | ConvertFrom-Json; $up = (Invoke-RestMethod "http://127.0.0.1:$($k.port)/api/ping" -TimeoutSec 2).ok } catch { }
}
Say $up 'and the map table opens'
for ($i = 0; $i -lt 100 -and (Get-Process 'The Cartographer' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }); $i++) { Start-Sleep -Milliseconds 200 }
Say (-not (Get-Process 'The Cartographer' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })) 'the starter does not stay in memory'

$p = Start-Process $exe -ArgumentList '/uninstall', '/lang=en' -PassThru
Say (Push-Named $p.Id 'Keep it' 15) 'removing asks first, and Keep it leaves'
$null = $p.WaitForExit(5000)
Say (Test-Path $exe) 'then nothing has moved'
$p = Start-Process $exe -ArgumentList '/uninstall', '/lang=en' -PassThru
$null = Push-Named $p.Id 'Remove' 15
$e = Find-Named $p.Id 'It is gone' 30
Say $e 'Remove does it, and says so'
$null = Push-Named $p.Id 'Close' 5
$null = $p.WaitForExit(5000)
for ($i = 0; $i -lt 60 -and (Test-Path $dir); $i++) { Start-Sleep -Milliseconds 200 }
Say (-not (Test-Path $dir)) 'the folder of the program is gone'
if ($bad) { "$bad FAILED"; exit 1 }
'all good'
