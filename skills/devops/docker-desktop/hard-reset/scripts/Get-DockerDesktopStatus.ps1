param(
    [ValidateRange(1, 60)]
    [int]$CommandTimeoutSeconds = 8
)

$ErrorActionPreference = 'Stop'

function Invoke-DockerCli {
    param(
        [Parameter(Mandatory)][string[]]$Arguments,
        [Parameter(Mandatory)][int]$TimeoutSeconds
    )

    $docker = Get-Command docker.exe -ErrorAction SilentlyContinue
    if (-not $docker) {
        return [pscustomobject]@{ ExitCode = 127; Output = ''; Error = 'docker.exe was not found on PATH.' }
    }

    $stdout = [IO.Path]::GetTempFileName()
    $stderr = [IO.Path]::GetTempFileName()
    try {
        $process = Start-Process -FilePath $docker.Source -ArgumentList $Arguments `
            -RedirectStandardOutput $stdout -RedirectStandardError $stderr `
            -NoNewWindow -PassThru
        if (-not $process.WaitForExit($TimeoutSeconds * 1000)) {
            Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
            return [pscustomobject]@{
                ExitCode = 124
                Output = ''
                Error = "docker $($Arguments -join ' ') timed out after $TimeoutSeconds seconds."
            }
        }
        $process.Refresh()
        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            Output = (Get-Content -LiteralPath $stdout -Raw -ErrorAction SilentlyContinue)
            Error = (Get-Content -LiteralPath $stderr -Raw -ErrorAction SilentlyContinue)
        }
    } finally {
        Remove-Item -LiteralPath $stdout, $stderr -Force -ErrorAction SilentlyContinue
    }
}

$service = Get-Service -Name 'com.docker.service' -ErrorAction SilentlyContinue
if ($service) {
    Write-Output "Docker Desktop service: $($service.Status) ($($service.StartType))"
} else {
    Write-Output 'Docker Desktop service: not installed or unavailable'
}

$desktopProcesses = Get-Process -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessName -in @('Docker Desktop', 'com.docker.backend', 'com.docker.build') } |
    Select-Object ProcessName, Id, StartTime
if ($desktopProcesses) {
    Write-Output 'Docker Desktop processes:'
    $desktopProcesses | Format-Table -AutoSize | Out-String | Write-Output
} else {
    Write-Output 'Docker Desktop processes: none found'
}

    $info = Invoke-DockerCli -Arguments @('info', '--format={{.ServerVersion}}-{{.OperatingSystem}}') `
    -TimeoutSeconds $CommandTimeoutSeconds
if ($info.ExitCode -eq 0) {
    Write-Output "Docker daemon: ready. $($info.Output.Trim())"
    $containers = Invoke-DockerCli -Arguments @('ps', '-a', '--format={{.Names}}|{{.Status}}') `
        -TimeoutSeconds $CommandTimeoutSeconds
    if ($containers.ExitCode -eq 0) {
        Write-Output 'Containers:'
        if ($containers.Output.Trim()) {
            Write-Output $containers.Output.TrimEnd()
        } else {
            Write-Output '(none)'
        }
    } else {
        Write-Output "Container list unavailable: $($containers.Error.Trim())"
    }
} else {
    Write-Output "Docker daemon: unavailable. $($info.Error.Trim())"
}
