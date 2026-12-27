param(
  [ValidateSet('all','web-mobile','wechatgame','bytedance-mini-game')]
  [string]$Platform = 'all',
  [string]$Editor = $env:COCOS_CREATOR
)
$ErrorActionPreference = 'Stop'
if (!$Editor -or !(Test-Path -LiteralPath $Editor -PathType Leaf)) {
  throw 'Set COCOS_CREATOR or pass -Editor with the Cocos Creator 3.8.8 executable path.'
}
$Editor = (Resolve-Path -LiteralPath $Editor).Path
$logs = Join-Path (Split-Path -Parent $PSScriptRoot) 'output/s03/front'
New-Item -ItemType Directory -Path $logs -Force | Out-Null
$scene = (Get-Content -LiteralPath "$PSScriptRoot/assets/Main.scene.meta" -Raw | ConvertFrom-Json).uuid
$targets = if ($Platform -eq 'all') { 'web-mobile','wechatgame','bytedance-mini-game' } else { $Platform }
foreach ($name in $targets) {
  if (Get-Process CocosCreator -ErrorAction SilentlyContinue) { throw 'Creator is busy. Run one build at a time.' }
  $prefix = Join-Path $logs "$name-$(Get-Date -Format yyyyMMdd-HHmmss)"
  $options = @{
    platform=$name
    outputName=$name
    buildPath='project://build'
    debug=$false
    sourceMaps=$false
    startScene=$scene
    scenes=@(@{url='db://assets/Main.scene';uuid=$scene})
    packages=@{ $name=@{orientation='portrait'} }
  }
  [IO.File]::WriteAllText("$prefix.json", ($options | ConvertTo-Json -Depth 6))
  $argsList = @('--project', ('"{0}"' -f $PSScriptRoot), '--build', ('"platform={0};configPath={1}.json"' -f $name,$prefix))
  Write-Output "Building $name, log $prefix.log"
  $process = Start-Process -FilePath $Editor -WorkingDirectory $PSScriptRoot -ArgumentList $argsList -WindowStyle Hidden -RedirectStandardOutput "$prefix.log" -RedirectStandardError "$prefix.err" -PassThru -Wait
  $code = $process.ExitCode
  "platform=$name exit=$code" | Tee-Object -FilePath "$prefix.result"
  if ($code -ne 36) { throw "Creator failed for $name, see $prefix.err" }
  $required = if ($name -eq 'web-mobile') { 'index.html','index.js' } else { 'game.js','game.json','project.config.json' }
  foreach ($entry in $required) {
    if (!(Test-Path -LiteralPath "$PSScriptRoot/build/$name/$entry")) { throw "$name missing $entry" }
  }
  if ($name -ne 'web-mobile') {
    # Creator fills in platform defaults even for an offline build.
    $path = Join-Path $PSScriptRoot "build/$name/project.config.json"
    $config = Get-Content -LiteralPath $path -Encoding UTF8 -Raw | ConvertFrom-Json
    if ($config.appid) {
      $config.appid = ''
      [IO.File]::WriteAllText($path, ($config | ConvertTo-Json -Depth 32))
    }
  }
}
