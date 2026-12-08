$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:8768/'
$python = (Get-Command python -ErrorAction Stop).Source
$listener = Get-NetTCPConnection -LocalPort 8768 -State Listen -ErrorAction SilentlyContinue
if ($listener) {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
    if ($response.Content -notmatch 'dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb') {
        throw 'Port 8768 belongs to another or old service. Close that service first.'
    }
} else {
    $serverScript = Join-Path $PSScriptRoot 'serve.py'
    $logFolder = Join-Path ([IO.Path]::GetTempPath()) 'dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb'
    New-Item -ItemType Directory -Force -Path $logFolder | Out-Null
    Start-Process -FilePath $python -ArgumentList @('"' + $serverScript + '"') -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logFolder 'server.out.log') -RedirectStandardError (Join-Path $logFolder 'server.err.log') | Out-Null
    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try {
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1
            if ($response.Content -match 'dogolab-shockmini-c6-dbl-cc-nnc-consol-appweb') { $ready = $true; break }
        } catch { }
        Start-Sleep -Milliseconds 200
    }
    if (-not $ready) { throw "Server did not start. See $logFolder" }
}
Start-Process $url
