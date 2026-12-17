$ErrorActionPreference = "Stop"

$SdkRoot = "$env:LOCALAPPDATA\Android\Sdk"
$BuildTools = "$SdkRoot\build-tools\35.0.0"
$PlatformJar = "$SdkRoot\platforms\android-35\android.jar"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectDir = Split-Path -Parent $RootDir
$BuildDir = Join-Path $RootDir "build"
$ResDir = Join-Path $RootDir "res"
$MipmapDir = Join-Path $ResDir "mipmap-xxxhdpi"
$OutputDir = Join-Path $ProjectDir "public\downloads"
$FinalApk = Join-Path $OutputDir "smartcity-lab.apk"

New-Item -ItemType Directory -Force -Path $BuildDir, $MipmapDir, $OutputDir | Out-Null

# Convert smartcity-logo.png to a genuine 192x192 PNG for aapt2
Add-Type -AssemblyName System.Drawing
$SrcImg = [System.Drawing.Image]::FromFile((Join-Path $ProjectDir "public\smartcity-logo.png"))
$Bmp = New-Object System.Drawing.Bitmap 192, 192
$Graphics = [System.Drawing.Graphics]::FromImage($Bmp)
$Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$Graphics.DrawImage($SrcImg, 0, 0, 192, 192)
$Bmp.Save((Join-Path $MipmapDir "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$Graphics.Dispose()
$Bmp.Dispose()
$SrcImg.Dispose()

$FlatZip = Join-Path $BuildDir "res.zip"
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"
$UnalignedApk = Join-Path $BuildDir "unaligned.apk"
$AlignedApk = Join-Path $BuildDir "aligned.apk"
$Keystore = Join-Path $RootDir "smartcitylab.keystore"

New-Item -ItemType Directory -Force -Path $GenDir, $ClassesDir, $DexDir | Out-Null

Write-Host "1. Compiling resources with aapt2..."
& "$BuildTools\aapt2.exe" compile --dir $ResDir -o $FlatZip

Write-Host "2. Linking resources & generating R.java..."
& "$BuildTools\aapt2.exe" link -o $UnalignedApk `
  -I $PlatformJar `
  --manifest (Join-Path $RootDir "AndroidManifest.xml") `
  --java $GenDir `
  $FlatZip

Write-Host "3. Compiling Java sources..."
$JavaFiles = Get-ChildItem -Path (Join-Path $RootDir "src"), $GenDir -Recurse -Filter "*.java" | Select-Object -ExpandProperty FullName
& javac --release 11 -classpath $PlatformJar -d $ClassesDir $JavaFiles

Write-Host "4. Converting class files to classes.dex with d8..."
$ClassFiles = Get-ChildItem -Path $ClassesDir -Recurse -Filter "*.class" | Select-Object -ExpandProperty FullName
& "$BuildTools\d8.bat" --lib $PlatformJar --output $DexDir $ClassFiles

Write-Host "5. Adding classes.dex into APK..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$Zip = [System.IO.Compression.ZipFile]::Open($UnalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
$ExistingDex = $Zip.GetEntry("classes.dex")
if ($ExistingDex) { $ExistingDex.Delete() }
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Zip, (Join-Path $DexDir "classes.dex"), "classes.dex") | Out-Null
$Zip.Dispose()

Write-Host "6. Aligning APK..."
& "$BuildTools\zipalign.exe" -f 4 $UnalignedApk $AlignedApk

$Keytool = Get-ChildItem "C:\Program Files\Java\jdk*\bin\keytool.exe" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
if (-not $Keytool -and $env:JAVA_HOME) { $Keytool = Join-Path $env:JAVA_HOME "bin\keytool.exe" }
if (-not $Keytool) { $Keytool = "keytool" }

if (-not (Test-Path $Keystore)) {
  Write-Host "7. Generating signing keystore..."
  & $Keytool -genkeypair -v -keystore $Keystore -alias smartcitylab -keyalg RSA -keysize 2048 -validity 10000 -storepass smartcity123 -keypass smartcity123 -dname "CN=KIET Smart City Lab, OU=Research, O=KIET, L=Ghaziabad, ST=UP, C=IN"
}

Write-Host "8. Signing APK..."
& "$BuildTools\apksigner.bat" sign --ks $Keystore --ks-pass pass:smartcity123 --key-pass pass:smartcity123 --out $FinalApk $AlignedApk

Write-Host "Done! Signed APK created at: $FinalApk"
Get-Item $FinalApk | Select-Object Name, Length
