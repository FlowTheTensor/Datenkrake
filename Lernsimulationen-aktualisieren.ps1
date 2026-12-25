# Holt die Lernsituationen aus ihren eigenen Repos nach Raspberry/web/Lernsimulationen.
#   Doppelklick auf Lernsimulationen-aktualisieren.bat   Kopien erneuern
#   Lernsimulationen-aktualisieren.ps1 -Pruefen          nur vergleichen, nichts ändern (nutzt GitHub Actions)
param([switch]$Pruefen)

# Neue Lernsimulation: hier eine Zeile ergänzen (Ordner klein geschrieben, ohne LS-).
$Lernsimulationen = @(
    @{ Ordner = 'datenvorverarbeitung'; Repo = 'LS-Datenvorverarbeitung' }
    @{ Ordner = 'anomalieerkennung';    Repo = 'LS-Anomalieerkennung' }
    @{ Ordner = 'objekterkennung';      Repo = 'LS-Objekterkennung' }
)
$Quelle = 'https://github.com/FlowTheTensor'

$ErrorActionPreference = 'Stop'
$Ziel = [IO.Path]::Combine($PSScriptRoot, 'Raspberry', 'web', 'Lernsimulationen')
$Temp = Join-Path ([IO.Path]::GetTempPath()) ('lernsimulationen-' + [guid]::NewGuid().ToString('N'))
# Latin-1 bildet jedes Byte auf ein Zeichen ab, so bleiben auch Bilder und Umlaute unverändert.
$Latin1 = [Text.Encoding]::GetEncoding(28591)

function Lies($pfad) { $Latin1.GetString([IO.File]::ReadAllBytes($pfad)) }

# Alle Dateien als Tabelle "relativer Pfad -> voller Pfad", ohne Git-Dateien
function Dateien($ordner) {
    $liste = @{}
    if (Test-Path -LiteralPath $ordner) {
        $basis = (Get-Item -LiteralPath $ordner).FullName
        Get-ChildItem -LiteralPath $basis -Recurse -File -Force | ForEach-Object {
            $rel = $_.FullName.Substring($basis.Length + 1).Replace('\', '/')
            if ($rel -notmatch '^\.git') { $liste[$rel] = $_.FullName }
        }
    }
    return $liste
}

# Die Datenkrake läuft ohne Internet: Schriften aus vendor/fonts.css statt von Google Fonts
function Schriften-Umstellen($datei) {
    $html = Lies $datei
    $html = $html -replace '(?m)^[^\r\n]*<link rel="preconnect" href="https://fonts\.[^\r\n]*\r?\n', ''
    $html = $html -replace '<!-- Schriften[^\r\n]*-->', '<!-- Schriften liegen in der Datenkrake, es geht keine Verbindung zu Google Fonts auf -->'
    $html = $html -replace '<link[^>]*href="https://fonts\.googleapis\.com/[^>]*>', '<link rel="stylesheet" href="../../vendor/fonts.css">'
    if ($html -match 'fonts\.(googleapis|gstatic)\.com' -or $html -notmatch 'vendor/fonts\.css') {
        throw "Die Schriften in $datei konnten nicht umgestellt werden."
    }
    [IO.File]::WriteAllBytes($datei, $Latin1.GetBytes($html))
}

$code = 0
try {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git wurde nicht gefunden.' }

    # Erst alles holen und vergleichen, danach erst schreiben
    $arbeit = @()
    foreach ($ls in $Lernsimulationen) {
        $neu = Join-Path $Temp $ls.Ordner
        & git clone --quiet --depth 1 "$Quelle/$($ls.Repo).git" $neu
        if ($LASTEXITCODE -ne 0) { throw "$($ls.Repo) konnte nicht von GitHub geholt werden. Gibt es das Repo dort schon, und besteht eine Internetverbindung?" }
        $stand = & git -C $neu log -1 --date=format:'%d.%m.%Y %H:%M' --format='%cd'
        Schriften-Umstellen (Join-Path $neu 'index.html')

        $alt = Join-Path $Ziel $ls.Ordner
        $quell = Dateien $neu
        $vorhanden = Dateien $alt
        $schreiben = @($quell.Keys | Where-Object {
            -not $vorhanden.ContainsKey($_) -or
            -not [string]::Equals((Lies $quell[$_]).Replace("`r`n", "`n"), (Lies $vorhanden[$_]).Replace("`r`n", "`n"), [StringComparison]::Ordinal)
        } | Sort-Object)
        $loeschen = @($vorhanden.Keys | Where-Object { -not $quell.ContainsKey($_) } | Sort-Object)

        Write-Host ''
        Write-Host "$($ls.Repo) (Stand auf GitHub: $stand)"
        if ($schreiben.Count + $loeschen.Count -eq 0) { Write-Host '  ist aktuell' -ForegroundColor Green; continue }
        $schreiben | ForEach-Object { Write-Host "  neu oder geändert: $_" -ForegroundColor Yellow }
        $loeschen  | ForEach-Object { Write-Host "  entfällt:          $_" -ForegroundColor Yellow }
        $arbeit += @{ Alt = $alt; Quell = $quell; Vorhanden = $vorhanden; Schreiben = $schreiben; Loeschen = $loeschen }
    }

    Write-Host ''
    if ($arbeit.Count -eq 0) {
        Write-Host 'Alles aktuell, nichts zu tun.' -ForegroundColor Green
    } elseif ($Pruefen) {
        Write-Host 'Die Kopien sind veraltet. Bitte Lernsimulationen-aktualisieren.bat starten und danach pushen.' -ForegroundColor Red
        $code = 1
    } else {
        # Nicht committete Änderungen in den Kopien nicht stillschweigend überschreiben
        $offen = @($arbeit | ForEach-Object { & git -C $PSScriptRoot status --porcelain -- $_.Alt } | Where-Object { $_ })
        $weiter = $true
        if ($offen.Count -gt 0) {
            Write-Host 'In den Kopien gibt es Änderungen, die noch nicht committet sind:' -ForegroundColor Yellow
            $offen | ForEach-Object { Write-Host "  $_" }
            $weiter = (Read-Host 'Überschreiben? (j/n)') -eq 'j'
        }
        if ($weiter) {
            foreach ($a in $arbeit) {
                foreach ($rel in $a.Schreiben) {
                    $nach = Join-Path $a.Alt $rel
                    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($nach))
                    [IO.File]::WriteAllBytes($nach, [IO.File]::ReadAllBytes($a.Quell[$rel]))
                }
                foreach ($rel in $a.Loeschen) { Remove-Item -LiteralPath $a.Vorhanden[$rel] -Force }
            }
            Write-Host 'Fertig. Jetzt kontrollieren und die Datenkrake pushen.' -ForegroundColor Green
        } else {
            Write-Host 'Abgebrochen, nichts geändert.'
        }
    }
} catch {
    Write-Host ''
    Write-Host "Fehler: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Bitte erneut starten, sobald der Fehler behoben ist.'
    $code = 2
} finally {
    if (Test-Path -LiteralPath $Temp) { Remove-Item -LiteralPath $Temp -Recurse -Force -ErrorAction SilentlyContinue }
}
exit $code
