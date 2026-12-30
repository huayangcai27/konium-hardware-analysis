# Bootstrap a private Node executable only if the current PATH cannot run Node 22+.
$ErrorActionPreference = 'Stop'
$node = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if ($node) {
    $versionText = & $node --version
    if ($LASTEXITCODE -ne 0 -or "$versionText" -notmatch '^v(\d+)\.' -or [int]$Matches[1] -lt 22) {
        $node = $null
    }
}
if (-not $node) {
    $base = $env:KONIUM_SKILL_HOME
    if (-not $base) { $base = Join-Path $HOME '.konium-hardware-analysis' }
    if (-not [IO.Path]::IsPathRooted($base)) { throw 'KONIUM_SKILL_HOME must be an absolute path' }
    $arch = $env:PROCESSOR_ARCHITEW6432
    if (-not $arch) { $arch = $env:PROCESSOR_ARCHITECTURE }
    switch ($arch) {
        'AMD64' {
            $platform = 'win-x64'
            $expected = '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e'
        }
        'ARM64' {
            $platform = 'win-arm64'
            $expected = 'd195496fd982b3eb399836039a4e94a110c887aa500d33ac3e4c0a4f347de096'
        }
        default { throw "Unsupported architecture $arch. Provide Node.js 22+ on PATH." }
    }
    $version = 'v24.24.0'
    $dir = Join-Path $base "node-$version-$platform"
    $node = Join-Path $dir 'node.exe'
    if (-not (Test-Path -LiteralPath $node -PathType Leaf) -or
        (Get-FileHash -LiteralPath $node -Algorithm SHA256).Hash -ne $expected) {
        [Console]::Error.WriteLine("Installing private Node.js $version ($platform)...")
        [IO.Directory]::CreateDirectory($dir) | Out-Null
        $stage = Join-Path $dir ([IO.Path]::GetRandomFileName())
        try {
            & "$env:SystemRoot\System32\curl.exe" -q -fsS --proto '=https' --retry 2 --connect-timeout 15 --max-time 240 --max-filesize 134217728 -o $stage "https://nodejs.org/dist/$version/$platform/node.exe"
            if ($LASTEXITCODE -ne 0) { throw 'Node.js download failed. Check HTTPS access to nodejs.org.' }
            if ((Get-FileHash -LiteralPath $stage -Algorithm SHA256).Hash -ne $expected) { throw 'Node.js checksum mismatch' }
            Move-Item -LiteralPath $stage -Destination $node -Force
        } finally {
            if (Test-Path -LiteralPath $stage -PathType Leaf) { Remove-Item -LiteralPath $stage }
        }
    }
}
# PowerShell parses unquoted --pin PA0,PA1 as a single array argument.
$forward = for ($i = 0; $i -lt $args.Count; $i++) {
    if ($args[$i] -is [array] -and $i -gt 0 -and $args[$i-1] -in '--part','--pin','--net') {
        $args[$i] -join ','
    } else {
        $args[$i]
    }
}
$forward = @($forward)
& $node (Join-Path $PSScriptRoot 'inspect.mjs') @forward
exit $LASTEXITCODE
