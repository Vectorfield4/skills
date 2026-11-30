param(
    [ValidateRange(30, 600)]
    [int]$TimeoutSeconds = 180
)

$ErrorActionPreference = 'Stop'
$desktopPath = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
if (-not (Test-Path -LiteralPath $desktopPath -PathType Leaf)) {
    throw "Docker Desktop executable was not found at $desktopPath"
}

Write-Output 'Stopping Docker Desktop processes and pending Docker CLI/build commands.'
Write-Output 'Running containers will stop. Docker volumes and data will remain untouched.'
$processNames = @(
    'Docker Desktop',
    'com.docker.backend',
    'com.docker.build',
    'docker',
    'docker-buildx',
    'docker-compose'
)
$processes = Get-Process -Name $processNames -ErrorAction SilentlyContinue
foreach ($process in $processes) {
    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 2

Start-Process -FilePath $desktopPath -WindowStyle Hidden

$docker = Get-Command docker.exe -ErrorAction SilentlyContinue
if (-not $docker) {
    throw 'docker.exe was not found on PATH after starting Docker Desktop.'
}

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$ready = $false
while ((Get-Date) -lt $deadline -and -not $ready) {
    $stdout = [IO.Path]::GetTempFileName()
    $stderr = [IO.Path]::GetTempFileName()
    try {
        $probe = Start-Process -FilePath $docker.Source `
            -ArgumentList @('info', '--format={{.ServerVersion}}-{{.OperatingSystem}}') `
            -RedirectStandardOutput $stdout -RedirectStandardError $stderr `
            -NoNewWindow -PassThru
        if ($probe.WaitForExit(5000)) {
            $probe.Refresh()
            if ($probe.ExitCode -eq 0) {
                $daemonInfo = (Get-Content -LiteralPath $stdout -Raw -ErrorAction SilentlyContinue).Trim()
                $ready = $true
            }
        } else {
            Stop-Process -Id $probe.Id -Force -ErrorAction SilentlyContinue
        }
    } finally {
        Remove-Item -LiteralPath $stdout, $stderr -Force -ErrorAction SilentlyContinue
    }
    if (-not $ready) {
        Start-Sleep -Seconds 3
    }
}

if (-not $ready) {
    throw "Docker Desktop did not become ready within $TimeoutSeconds seconds. Docker data and volumes were not changed."
}

Write-Output "Docker daemon ready: $daemonInfo"
$containers = & $docker.Source ps -a --format '{{.Names}}  {{.Status}}'
if ($LASTEXITCODE -ne 0) {
    throw 'Docker daemon responded to info but could not list containers.'
}
Write-Output 'Container states after restart:'
if ($containers) {
    $containers | Write-Output
} else {
    Write-Output '(none)'
}
