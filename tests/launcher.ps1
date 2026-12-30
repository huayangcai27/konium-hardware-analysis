# Use the upstream Demo.SchDoc. Exercise the PowerShell argument boundary.
param([Parameter(Mandatory=$true)][string]$Demo)
$ErrorActionPreference = 'Stop'
$inspect = Join-Path $PSScriptRoot '..\scripts\inspect.ps1'
$runtime = & $inspect --runtime | ConvertFrom-Json
if ($LASTEXITCODE -or -not (Test-Path -LiteralPath $runtime.node) -or -not (Test-Path -LiteralPath $runtime.cli)) {
    throw 'Runtime resolution failed'
}
$result = & $inspect $Demo --part R1 --pin 1,2 --json | ConvertFrom-Json
if ($LASTEXITCODE -or $result[0].sheets[0].parts[0].pins.Count -ne 2) { throw 'Multi-pin query failed' }
$missing = & $inspect $Demo --part R1 --pin 1,999 --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 2 -or $missing[0].unmatched[0] -ne 'pin=999') { throw 'Unmatched query failed' }
Write-Output 'PASS: runtime, multi-pin arguments, JSON and exit status'
exit 0
