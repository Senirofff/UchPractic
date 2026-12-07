param([string]$InputDoc,[string]$OutputPdf,[string]$StatsPath)
$ErrorActionPreference='Stop'
$word=$null
$doc=$null
try {
 $word=New-Object -ComObject Word.Application
 $word.Visible=$false
 $word.DisplayAlerts=0
 $word.AutomationSecurity=3
 $doc=$word.Documents.Open($InputDoc,$false,$true,$false)
 $doc.Fields.Update() | Out-Null
 $doc.Repaginate()
 $marks=@{}
 foreach($name in @('lab1','lab2','lab3')) { if($doc.Bookmarks.Exists($name)) { $marks[$name]=$doc.Bookmarks.Item($name).Range.Information(3) } }
 $stats=@{pages=$doc.ComputeStatistics(2);bookmarks=$marks;inlineShapes=$doc.InlineShapes.Count}
 $doc.ExportAsFixedFormat($OutputPdf,17)
 $stats | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 -LiteralPath $StatsPath
 Write-Output ($stats | ConvertTo-Json -Compress)
} finally {
 if($doc){$doc.Close(0)}
 if($word){$word.Quit()}
 if($doc){[void][Runtime.InteropServices.Marshal]::ReleaseComObject($doc)}
 if($word){[void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)}
}
