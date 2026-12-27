param(
    [string]$Mode = "Installer", # Options: Installer, Unpacked, SingleFile, Standalone, Standard, All, Dual, Sequential
    [string]$TargetFramework = "net8.0-windows", # Options: net8.0-windows, net10.0-windows
    [switch]$Net10,
    [switch]$Dual,
    [switch]$Sequential,
    [switch]$SkipXamlCheck
)

if ($Net10) {
    $TargetFramework = "net10.0-windows"
}

$IsDual = ($Dual -or $Sequential -or ($Mode -eq "Dual") -or ($Mode -eq "Sequential"))

# WinPurify Pro v4.80.17 PowerShell 1-Click Automation Builder
Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host "   WinPurify Pro v4.80.17 Unified Automation Builder" -ForegroundColor Cyan
Write-Host "   Target: Native C++ Core + .NET 8 / .NET 10 WPF Suite" -ForegroundColor Cyan
if ($IsDual) {
    Write-Host "   Mode: Sequential Dual-TFM Build (.NET 10.0 & .NET 8.0 Isolated Paths)" -ForegroundColor Cyan
} else {
    Write-Host "   Framework: $TargetFramework | Mode: $Mode" -ForegroundColor Cyan
}
Write-Host "=====================================================================" -ForegroundColor Cyan

# 0. Preliminary XAML Validation Check
if (-not $SkipXamlCheck) {
    Write-Host "`n[*] [Step 0/3] Running preliminary XAML validation check..." -ForegroundColor Cyan
    $validatorPassed = $true
    if (Test-Path "$PSScriptRoot\validate-xaml.ps1") {
        & "$PSScriptRoot\validate-xaml.ps1" -TargetDir $PSScriptRoot
        if ($LASTEXITCODE -ne 0) { $validatorPassed = $false }
    } elseif (Test-Path "$PSScriptRoot\validate-xaml.js") {
        if (Get-Command node -ErrorAction SilentlyContinue) {
            node "$PSScriptRoot\validate-xaml.js" $PSScriptRoot
            if ($LASTEXITCODE -ne 0) { $validatorPassed = $false }
        }
    }

    if (-not $validatorPassed) {
        Write-Host "`n[FATAL] Preliminary XAML validation failed. Aborting build pipeline before C++ and .NET compilation." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "`n[INFO] Skipping preliminary XAML validation check (-SkipXamlCheck)." -ForegroundColor DarkGray
}

# 1. Check & Compile C++ Native Core
Write-Host "`n[*] [Step 1/2] Invoking C++ Native Compiler..." -ForegroundColor Yellow
if (Test-Path "build_dll.bat") {
    $dllProc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c build_dll.bat nopause" -NoNewWindow -Wait -PassThru
    if ($dllProc.ExitCode -ne 0 -or -not (Test-Path "PurifyEngineCore.dll")) {
        Write-Host "[ERROR] C++ Native Core build_dll.bat failed (ExitCode: $($dllProc.ExitCode))." -ForegroundColor Red
        exit 1
    }
}

# 2. Check dotnet CLI
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] dotnet CLI not found in system path." -ForegroundColor Red
    exit 1
}

function Invoke-CheckedDotnet([string[]]$dotnetArgs, [string]$contextLabel) {
    & dotnet @dotnetArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] $contextLabel failed with exit code $LASTEXITCODE." -ForegroundColor Red
        exit $LASTEXITCODE
    }
}

function Copy-Assets([string]$destDir) {
    if (-not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
    if (Test-Path "PurifyEngineCore.dll") { Copy-Item "PurifyEngineCore.dll" -Destination "$destDir\PurifyEngineCore.dll" -Force }
    if (Test-Path "modules.manifest.json") { Copy-Item "modules.manifest.json" -Destination "$destDir\modules.manifest.json" -Force }
    if (Test-Path "WinPurify_logo.png") { Copy-Item "WinPurify_logo.png" -Destination "$destDir\WinPurify_logo.png" -Force }
    if (Test-Path "WinPurify_icon.png") { Copy-Item "WinPurify_icon.png" -Destination "$destDir\WinPurify_icon.png" -Force }
    if (Test-Path "WinPurify.ico") { Copy-Item "WinPurify.ico" -Destination "$destDir\WinPurify.ico" -Force }
    if (Test-Path "LICENSE_KO.txt") { Copy-Item "LICENSE_KO.txt" -Destination "$destDir\LICENSE_KO.txt" -Force }
    if (Test-Path "LICENSE_EN.txt") { Copy-Item "LICENSE_EN.txt" -Destination "$destDir\LICENSE_EN.txt" -Force }
}

function Build-FrameworkTarget([string]$tfm, [string]$targetMode) {
    $tfmDir = if ($tfm -match "10") { "net10.0" } else { "net8.0" }
    $pubBase = "publish\$tfmDir"
    
    Write-Host "`n=====================================================================" -ForegroundColor Cyan
    Write-Host "   Target Framework: $tfm (Isolated Output: $pubBase\)" -ForegroundColor Cyan
    Write-Host "=====================================================================" -ForegroundColor Cyan

    Write-Host "[*] Restoring NuGet dependencies for $tfm..." -ForegroundColor DarkGray
    Invoke-CheckedDotnet @("restore", "WinPurifyPro.csproj", "-p:TargetFramework=$tfm", "--verbosity", "quiet") "dotnet restore WinPurifyPro"

    if ($targetMode -eq "Unpacked" -or $targetMode -eq "Installer" -or $targetMode -eq "All") {
        Write-Host "`n[*] Publishing Unpacked Multi-File Application Directory ($pubBase\App)..." -ForegroundColor Cyan
        Write-Host "    Mode: Self-Contained Unpacked (Slim R2R-Off, ~75MB) [$tfm]" -ForegroundColor DarkCyan
        if (Test-Path "$pubBase\App") {
            Write-Host "[*] Cleaning previous unpacked application directory..." -ForegroundColor DarkGray
            Remove-Item "$pubBase\App" -Recurse -Force -ErrorAction SilentlyContinue
        }
        Write-Host "[+] Building WinPurifyPro.exe (Unpacked Multi-File Assemblies, Slim)..." -ForegroundColor Yellow
        Invoke-CheckedDotnet @("publish", "WinPurifyPro.csproj", "-c", "Release", "-r", "win-x64", "--self-contained", "true", "-f", $tfm, "-p:TargetFramework=$tfm", "-p:PublishSingleFile=false", "-p:PublishReadyToRun=false", "-p:DebugType=none", "-p:DebugSymbols=false", "-o", "$pubBase\App") "dotnet publish WinPurifyPro (Unpacked)"
        if (-not (Test-Path "$pubBase\App\WinPurifyPro.exe")) {
            Write-Host "[ERROR] WinPurifyPro.exe missing in $pubBase\App after publish." -ForegroundColor Red
            exit 1
        }

        Copy-Assets "$pubBase\App"
        if (Test-Path "installed.tag") { Copy-Item "installed.tag" -Destination "$pubBase\App\installed.tag" -Force }
        Write-Host "[SUCCESS] Unpacked Multi-File Publish (~75MB Slim): $pubBase\App\WinPurifyPro.exe (supports --commander)" -ForegroundColor Green
    }

    if ($targetMode -eq "Installer" -or $targetMode -eq "All") {
        Write-Host "`n[*] Compiling Inno Setup 6 Installer (installer.iss) for $tfm..." -ForegroundColor Cyan
        if (-not (Test-Path "$pubBase\App\WinPurifyPro.exe")) {
            Write-Host "[ERROR] Cannot compile installer: $pubBase\App\WinPurifyPro.exe not found." -ForegroundColor Red
            exit 1
        }
        $iscc = $null
        if (Get-Command iscc.exe -ErrorAction SilentlyContinue) {
            $iscc = "iscc.exe"
        } else {
            $candidatePaths = @(
                "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
                "${env:ProgramFiles}\Inno Setup 6\ISCC.exe",
                "C:\Program Files (x86)\Inno Setup 6\ISCC.exe",
                "C:\Program Files\Inno Setup 6\ISCC.exe",
                "D:\Program Files (x86)\Inno Setup 6\ISCC.exe",
                "D:\Program Files\Inno Setup 6\ISCC.exe",
                "C:\Inno Setup 6\ISCC.exe",
                "${env:LOCALAPPDATA}\Programs\Inno Setup 6\ISCC.exe"
            )
            foreach ($p in $candidatePaths) {
                if (Test-Path $p) {
                    $iscc = $p
                    break
                }
            }
        }

        if ($iscc -and (Test-Path "installer.iss")) {
            Write-Host "[+] Running ISCC: $iscc with Isolated Paths" -ForegroundColor Yellow
            $setupFilename = "WinPurifyPro_v4.80.17_${tfmDir}_Setup"
            $appVer = if ($setupFilename -match "_v(\d+\.\d+\.\d+)_") { $Matches[1] } else { "4.80.17" }
            $isccArgs = @(
                "/DMyAppVersion=`"$appVer`"",
                "/DAppSourceDir=`"$pubBase\App`"",
                "/DOutputDir=`"$pubBase\Installer`"",
                "/DOutputBaseFilename=`"$setupFilename`"",
                "`"installer.iss`""
            )
            $isccProc = Start-Process -FilePath $iscc -ArgumentList $isccArgs -NoNewWindow -Wait -PassThru
            if ($isccProc.ExitCode -ne 0 -or -not (Test-Path "$pubBase\Installer\$setupFilename.exe")) {
                Write-Host "[ERROR] Inno Setup compilation failed (ExitCode: $($isccProc.ExitCode))." -ForegroundColor Red
                exit 1
            }
            Write-Host "[SUCCESS] Inno Setup 6 Installer created: $pubBase\Installer\$setupFilename.exe" -ForegroundColor Green
        } else {
            Write-Host "[INFO] Inno Setup 6 (ISCC.exe) not found. Download from: https://jrsoftware.org/isdl.php" -ForegroundColor DarkYellow
        }
    }

    if ($targetMode -eq "SingleFile" -or $targetMode -eq "All") {
        Write-Host "`n[*] Publishing Single-File Portable Executable ($pubBase\SingleFile)..." -ForegroundColor Cyan
        Write-Host "[+] Building WinPurifyPro.exe (Unified Client + --commander)..." -ForegroundColor Yellow
        Invoke-CheckedDotnet @("publish", "WinPurifyPro.csproj", "-c", "Release", "-r", "win-x64", "--self-contained", "false", "-f", $tfm, "-p:TargetFramework=$tfm", "-p:PublishSingleFile=true", "-p:IncludeNativeLibrariesForSelfExtract=true", "-p:PublishReadyToRun=false", "-p:DebugType=none", "-p:DebugSymbols=false", "-o", "$pubBase\SingleFile") "dotnet publish WinPurifyPro (SingleFile)"
        Copy-Assets "$pubBase\SingleFile"
        Write-Host "[SUCCESS] Single-File Publish: $pubBase\SingleFile\WinPurifyPro.exe" -ForegroundColor Green
    }

    if ($targetMode -eq "Standalone" -or $targetMode -eq "All") {
        Write-Host "`n[*] Publishing Standalone Single-File (.NET Runtime Embedded)..." -ForegroundColor Cyan
        Write-Host "[+] Building Standalone WinPurifyPro.exe..." -ForegroundColor Yellow
        Invoke-CheckedDotnet @("publish", "WinPurifyPro.csproj", "-c", "Release", "-r", "win-x64", "--self-contained", "true", "-f", $tfm, "-p:TargetFramework=$tfm", "-p:PublishSingleFile=true", "-p:IncludeNativeLibrariesForSelfExtract=true", "-p:EnableCompressionInSingleFile=true", "-p:PublishReadyToRun=false", "-p:DebugType=none", "-p:DebugSymbols=false", "-o", "$pubBase\Standalone") "dotnet publish WinPurifyPro (Standalone)"
        Copy-Assets "$pubBase\Standalone"
        Write-Host "[SUCCESS] Standalone Single-File Publish: $pubBase\Standalone\WinPurifyPro.exe (~70MB)" -ForegroundColor Green
    }

    if ($targetMode -eq "Standard" -or $targetMode -eq "All") {
        Write-Host "`n[*] Building Standard Framework-Dependent WPF Application..." -ForegroundColor Cyan
        Write-Host "[+] Building WinPurifyPro.exe (Framework-Dependent)..." -ForegroundColor Yellow
        Invoke-CheckedDotnet @("build", "WinPurifyPro.csproj", "-c", "Release", "-r", "win-x64", "--self-contained", "false", "-f", $tfm, "-p:TargetFramework=$tfm", "-o", "$pubBase\Standard") "dotnet build WinPurifyPro (Standard)"
        Copy-Assets "$pubBase\Standard"
        Write-Host "[SUCCESS] Standard Build: $pubBase\Standard\WinPurifyPro.exe" -ForegroundColor Green
    }
}

# 3. Execute Builds
if ($IsDual) {
    Write-Host "`n[*] Starting Sequential Dual-TFM Build (Stage 1/2: .NET 10.0 SDK)..." -ForegroundColor Magenta
    Build-FrameworkTarget "net10.0-windows" "All"

    Write-Host "`n[*] Starting Sequential Dual-TFM Build (Stage 2/2: .NET 8.0 LTS)..." -ForegroundColor Magenta
    Build-FrameworkTarget "net8.0-windows" "All"

    Write-Host "`n=====================================================================" -ForegroundColor Cyan
    Write-Host "   SEQUENTIAL DUAL-FRAMEWORK BUILD COMPLETED SUCCESSFULLY!" -ForegroundColor Green
    Write-Host "   - .NET 10.0 Artifacts: publish\net10.0\ (Zero file collision)" -ForegroundColor Green
    Write-Host "   - .NET 8.0  Artifacts: publish\net8.0\  (Zero file collision)" -ForegroundColor Green
    Write-Host "=====================================================================" -ForegroundColor Cyan
} else {
    Build-FrameworkTarget $TargetFramework $Mode
    Write-Host "`n=====================================================================" -ForegroundColor Cyan
    Write-Host "   BUILD OPERATION COMPLETED FOR $TargetFramework!" -ForegroundColor Green
    Write-Host "=====================================================================" -ForegroundColor Cyan
}
