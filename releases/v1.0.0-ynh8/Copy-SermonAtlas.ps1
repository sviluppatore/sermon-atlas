#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9.-]*$')][string]$Server,
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$')][string]$User,
    [ValidateRange(1,65535)][int]$Port = 22,
    [string]$IdentityFile
)
$ErrorActionPreference = 'Stop'
$expected = 'f2ffcfff6b926d89d67179c70ae0cab41a4a68782290ba0f5e3ea6fb013606ad'
$url = 'https://raw.githubusercontent.com/sviluppatore/sermon-atlas/v1.0.0-ynh8/releases/v1.0.0-ynh8/sermonatlas_ynh.tar.gz'
$ssh = (Get-Command ssh -CommandType Application).Source
$scp = (Get-Command scp -CommandType Application).Source
$options = @()
if ($IdentityFile) { $options = @('-i', (Resolve-Path -LiteralPath $IdentityFile).Path) }
$target = "$User@$Server"
$remote = 'sermonatlas-' + [guid]::NewGuid().ToString('N') + '.tar.gz'
$file = [IO.Path]::GetTempFileName()
try {
    if ($PSVersionTable.PSVersion.Major -eq 5) {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    }
    Invoke-WebRequest -Uri $url -OutFile $file -UseBasicParsing
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
        throw 'Package checksum mismatch. Transfer cancelled.'
    }
    & $scp -P $Port @options $file "${target}:$remote"
    if ($LASTEXITCODE -ne 0) { throw 'SCP transfer failed.' }
    $result = & $ssh -p $Port @options $target "sha256sum -- $remote"
    if ($LASTEXITCODE -ne 0 -or ($result -split '\s+')[0] -ne $expected) {
        throw 'Remote verification failed. Do not install this file.'
    }
    Write-Host "Verified upload to $target in your home directory."
    Write-Host "Run on the VM as $User after reviewing the installation guide:"
    Write-Host ('sudo yunohost app upgrade sermonatlas --file "$HOME/' + $remote + '"')
} finally {
    Remove-Item -LiteralPath $file -Force
}
