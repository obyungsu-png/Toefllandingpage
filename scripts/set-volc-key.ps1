# 화산엔진 TTS API Key 를 .env.local 에 저장 (키는 화면에 표시되지 않음)
$envPath = Join-Path $PSScriptRoot '..\.env.local'
$secure = Read-Host 'Volcano API Key (paste, then Enter)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim() }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
if (-not $key) { Write-Host 'Empty key - nothing saved.' -ForegroundColor Yellow; exit 1 }
$lines = @()
if (Test-Path $envPath) { $lines = Get-Content $envPath | Where-Object { $_ -notmatch '^\s*VOLC_TTS_API_KEY=' } }
$lines += "VOLC_TTS_API_KEY=$key"
[IO.File]::WriteAllLines((Resolve-Path -LiteralPath (Split-Path $envPath)).Path + '\.env.local', $lines)
Write-Host ('Saved VOLC_TTS_API_KEY to .env.local (' + $key.Length + ' chars).') -ForegroundColor Green
