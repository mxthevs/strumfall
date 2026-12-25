# Creates a synthetic library on the Windows disk. All content is generated; nothing is copied.
param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][int]$Songs, [Parameter(Mandatory)][int]$AudioBytes, [int]$ImageBytes = 300000)
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath $Root) { throw "$Root already exists" }
$random = [Random]::new(1)
$audio = [byte[]]::new($AudioBytes); $random.NextBytes($audio)
$image = [byte[]]::new($ImageBytes); $random.NextBytes($image)
$lines = [Text.StringBuilder]::new("[Song]`r`n{`r`n  Resolution = 192`r`n}`r`n[SyncTrack]`r`n{`r`n  0 = TS 4`r`n  0 = B 120000`r`n}`r`n[ExpertSingle]`r`n{`r`n")
for ($i = 0; $i -lt 6000; $i++) { [void]$lines.Append("  $($i * 48) = N $($i % 5) 0`r`n") }
$chart = [Text.Encoding]::UTF8.GetBytes($lines.Append("}`r`n").ToString())
for ($n = 0; $n -lt $Songs; $n++) {
    # Folders of 100, so the tree has the nesting real libraries have
    $folder = '{0}\Pack {1:d3}\Synthetic Song {2:d5}' -f $Root, [int][Math]::Floor($n / 100), $n
    [void][IO.Directory]::CreateDirectory($folder)
    [IO.File]::WriteAllText("$folder\song.ini", "[song]`r`nname = Synthetic Song $n`r`nartist = Test Fixture`r`ncharter = Generator`r`ndiff_guitar = $($n % 7)`r`nsong_length = 180000`r`n")
    [IO.File]::WriteAllBytes("$folder\notes.chart", $chart)
    [IO.File]::WriteAllBytes("$folder\album.png", $image)
    [IO.File]::WriteAllBytes("$folder\song.ogg", $audio)
}
"$Songs songs, chart $($chart.Length) bytes"
