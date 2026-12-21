$ErrorActionPreference = "Stop"
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\output"))
$env:GOTOOLCHAIN = 'local'
$env:GOPROXY = 'off'
$env:GOENV = 'off'
$env:GOWORK = 'off'
$env:GOCACHE = Join-Path $root 'go-cache'
$env:GOPATH = Join-Path $root 'go-path'
$env:GOMODCACHE = Join-Path $env:GOPATH 'pkg\mod'
$env:GOTMPDIR = $env:TEMP = $env:TMP = Join-Path $root 'tmp'
New-Item -ItemType Directory -Force -Path $env:GOTMPDIR | Out-Null
$env:APPDATA = Join-Path $root "go-config"
Set-Location $PSScriptRoot
& go @args
exit $LASTEXITCODE
