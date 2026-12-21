@echo off
title STS2 Save Rescue
set "RESCUE_BAT=%~f0"
set "RESCUE_ARGS=%*"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:RESCUE_BAT,[Text.Encoding]::UTF8); iex $s.Substring($s.IndexOf('#PS'+'-BEGIN'))"
echo.
pause
exit /b
#PS-BEGIN
# Slay the Spire 2 record rescue. Everything below runs in Windows PowerShell 5.1; nothing is sent anywhere.
# With a recovery code it downloads the repaired files made for that code and puts those in place instead.
# The rules are the same as the recovery page (fix/engine.js): keep that file and this one in step.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = [int]::MaxValue; $ser.RecursionLimit = 400

$FLAT = 'total_wins', 'total_losses', 'fastest_win_time', 'best_win_streak', 'current_streak', 'badges'
$BUCKETS = 'standard_stats', 'standard_stats_multiplayer', 'blitz_stats', 'blitz_stats_multiplayer', 'dread_stats', 'dread_stats_multiplayer'
$ID_KEYS = 'id', 'character', 'ancient_id', 'encounter_id', 'enemy_id'
$HAW = 'highest_ascension_won'
$NEWEST = 27      # newest progress format this tool knows
$OLDEST = 20      # oldest one it can bring up to date
$CHAR = @{ IRONCLAD = '아이언클래드'; SILENT = '사일런트'; REGENT = '리젠트'; NECROBINDER = '네크로바인더'; DEFECT = '디펙트'; FOOL = '풀' }

# ---- the window: a turning mark while something takes long, a few colours -----------------------------------
# Only when a person is watching: with the output sent elsewhere, plain lines are printed instead.
$WATCHED = $false; try { $WATCHED = (-not [Console]::IsOutputRedirected) -and ((-not $env:RESCUE_TEST) -or ($env:RESCUE_LIVE -eq '1')) } catch { }
$global:BusyText = $null; $global:BusyI = 0; $global:BusyClock = [Diagnostics.Stopwatch]::StartNew()
function Wipe { if ($WATCHED) { $w = 79; try { $w = [Console]::WindowWidth - 1 } catch { }; Write-Host ("`r" + (' ' * $w) + "`r") -NoNewline } }
function Quiet { if ($null -ne $global:BusyText) { $global:BusyText = $null; Wipe } }
function Say($t, $c) { Quiet; if ($c) { Write-Host $t -ForegroundColor $c } else { Write-Host $t } }
function Busy([string]$t) {
  Quiet; $global:BusyText = $t; $global:BusyI = 0
  if ($WATCHED) { Write-Host ('  | ' + $t) -NoNewline -ForegroundColor Cyan } else { Write-Host ('  ' + $t + '…') }
}
function Tick([string]$more) {
  if ((-not $WATCHED) -or ($null -eq $global:BusyText) -or ($global:BusyClock.ElapsedMilliseconds -lt 90)) { return }
  $global:BusyClock.Restart(); $global:BusyI = ($global:BusyI + 1) % 4
  $line = '  ' + '|/-\'[$global:BusyI] + ' ' + $global:BusyText; if ($more) { $line += '  ' + $more }
  Write-Host ("`r" + $line + '   ') -NoNewline -ForegroundColor Cyan
}
function Done([string]$t) {
  if ($null -eq $global:BusyText) { return }
  Quiet
  if ($WATCHED) { Write-Host '  √ ' -NoNewline -ForegroundColor Green; Write-Host $t }
}
function Wide([string]$t) { $n = 0; foreach ($ch in $t.ToCharArray()) { if ([int]$ch -ge 0x1100) { $n += 2 } else { $n++ } }; return $n }
function Bar([string]$t, $bg, $fg) {
  Quiet; $pad = 62 - (Wide $t); if ($pad -lt 1) { $pad = 1 }
  Write-Host '  ' -NoNewline; Write-Host (' ' + $t + (' ' * $pad)) -BackgroundColor $bg -ForegroundColor $fg
}
function Step([string]$t) { Say ''; Say ('  ▶ ' + $t) Yellow }
function NewMap { return , ([System.Collections.Generic.Dictionary[string,object]]::new()) }
function IsMap($v) { return ($v -is [System.Collections.IDictionary]) }
function IsList($v) { return (($v -is [System.Collections.IList]) -and ($v -isnot [string])) }
function IsNum($v) { return (($v -is [int]) -or ($v -is [long]) -or ($v -is [decimal]) -or ($v -is [double])) }
function Num($v) { if (IsNum $v) { return $v } return 0 }
# Functions that may hand back a list always return ",value": PowerShell would otherwise unwrap it.
function Clone($v) {
  if ((IsMap $v) -or (IsList $v)) { return , ($ser.DeserializeObject($ser.Serialize($v))) }
  return , $v
}

# ---- format steps: the game's own ProgressSaveV20ToV21 .. V26ToV27 -----------------------------------------
# The order the game hands out its score unlocks in (EpochModel.AgnosticUnlocks).
$UNLOCKS = @('COLORLESS1','RELIC1','POTION1','UNDERDOCKS','COLORLESS2','RELIC2','POTION2','ACT2_B','COLORLESS3','RELIC3','ACT3_B','COLORLESS4','RELIC4','EVENT1','COLORLESS5','RELIC5','EVENT2','EVENT3') | ForEach-Object { $_ + '_EPOCH' }
$GONE = @('MONSTER.OSTY', 'MONSTER.PAELS_LEGION', 'MONSTER.BYRDPIP')
function RenameIds($node, $map) {
  if (IsList $node) {
    for ($i = 0; $i -lt $node.Count; $i++) {
      $x = $node[$i]
      if (($x -is [string]) -and $map.ContainsKey($x)) { $node[$i] = $map[$x] } else { RenameIds $x $map }
    }
  } elseif (IsMap $node) {
    foreach ($k in @($node.Keys)) {
      $x = $node[$k]
      if (($x -is [string]) -and $map.ContainsKey($x)) { $node[$k] = $map[$x] } else { RenameIds $x $map }
    }
  }
}
function Migrate($data, $to) {
  $p = Clone $data
  for ($v = [int]$p['schema_version']; $v -lt $to; $v++) {
    if ($v -eq 21) {
      if (IsList $p['enemy_stats']) {
        $keep = New-Object System.Collections.ArrayList
        foreach ($e in $p['enemy_stats']) { if (-not ((IsMap $e) -and ($GONE -ccontains $e['enemy_id']))) { [void]$keep.Add($e) } }
        $p['enemy_stats'] = $keep.ToArray()
      }
    }
    elseif ($v -eq 22) { $m = New-Object System.Collections.Hashtable; $m['CARD.SCARE'] = 'CARD.SIDESTEP'; RenameIds $p $m }
    elseif ($v -eq 23) {
      # Unlocks the score had already earned but the timeline never showed. The game stamps them with the moment it
      # converts the file; the file's own latest date is used here so the same file always converts the same way.
      $tu = $p['total_unlocks']
      if ((IsList $p['epochs']) -and (($tu -is [int]) -or ($tu -is [long]))) {
        $when = 0; $list = New-Object System.Collections.ArrayList
        foreach ($e in $p['epochs']) { [void]$list.Add($e); if (IsMap $e) { $d = Num $e['obtain_date']; if ($d -gt $when) { $when = $d } } }
        for ($i = 0; ($i -lt $tu) -and ($i -lt $UNLOCKS.Count); $i++) {
          $found = $null
          foreach ($e in $list) { if ((IsMap $e) -and ($e['id'] -ceq $UNLOCKS[$i])) { $found = $e; break } }
          if ($null -eq $found) { $x = NewMap; $x['id'] = $UNLOCKS[$i]; $x['obtain_date'] = $when; $x['state'] = 'obtained_no_slot'; [void]$list.Add($x) }
          elseif ($found['state'] -ceq 'not_obtained') { $found['state'] = 'obtained'; $found['obtain_date'] = $when }
        }
        $p['epochs'] = $list.ToArray()
      }
    }
    elseif ($v -eq 24) { $m = New-Object System.Collections.Hashtable; $m['CARD.RAPID_SHOT'] = 'CARD.TWIN_SHOT'; RenameIds $p $m }
    elseif ($v -eq 25) { foreach ($c in $p['character_stats']) { $m = Num $c['max_ascension']; if ($m -eq 10) { $c[$HAW] = 10 } else { $c[$HAW] = [Math]::Max($m - 1, 0) } } }
    elseif ($v -eq 26) {
      foreach ($c in $p['character_stats']) {
        $b = NewMap
        foreach ($k in $FLAT) { if ($c.ContainsKey($k)) { if ($null -ne $c[$k]) { $b[$k] = $c[$k] }; [void]$c.Remove($k) } }
        $c['standard_stats'] = $b
      }
    }
    $p['schema_version'] = $v + 1
  }
  return , $p
}

# ---- win/loss records --------------------------------------------------------------------------------------
function EmptyBucket {
  $b = NewMap
  $b['badges'] = [System.Collections.ArrayList]::new()
  $b['best_win_streak'] = 0; $b['current_streak'] = 0; $b['fastest_win_time'] = -1; $b['total_losses'] = 0; $b['total_wins'] = 0
  return , $b
}
function BucketNames($schema) { if ($schema -ge 27) { return $BUCKETS } return , @('') }
function GetBucket($ch, $name) {
  if ($name -ne '') { if (IsMap $ch[$name]) { return , $ch[$name] } return $null }
  $b = NewMap
  foreach ($k in $FLAT) { if ($ch.ContainsKey($k)) { $b[$k] = $ch[$k] } }
  return , $b
}
function SetBucket($ch, $name, $b) { if ($name -ne '') { $ch[$name] = $b } else { foreach ($k in $FLAT) { $ch[$k] = $b[$k] } } }
function Games($ch, $schema) {
  $w = 0; $l = 0
  foreach ($n in (BucketNames $schema)) { $b = GetBucket $ch $n; if ($null -ne $b) { $w += Num $b['total_wins']; $l += Num $b['total_losses'] } }
  return @{ w = $w; l = $l }
}
function RunMode($run) { if ($run['game_mode'] -is [string]) { return $run['game_mode'].ToLowerInvariant() } return 'standard' }
# Mirrors ProgressSaveManager.UpdateWithRunData.
function ApplyRun($ch, $run, $me, $schema) {
  $mode = RunMode $run; $solo = ($run['players'].Count -eq 1)
  $name = ''
  if ($schema -ge 27) {
    $kind = 'standard'; if (($mode -eq 'blitz') -or ($mode -eq 'dread')) { $kind = $mode }
    $name = $kind + '_stats'; if (-not $solo) { $name += '_multiplayer' }
  }
  $b = EmptyBucket
  $old = GetBucket $ch $name
  if ($null -ne $old) { foreach ($k in @($old.Keys)) { $b[$k] = $old[$k] } }
  $badges = [System.Collections.ArrayList]::new()
  if (IsList $b['badges']) { foreach ($x in $b['badges']) { [void]$badges.Add($x) } }
  $b['badges'] = $badges
  if ($run['win'] -eq $true) {
    $b['total_wins'] = (Num $b['total_wins']) + 1
    $b['current_streak'] = (Num $b['current_streak']) + 1
    if ((Num $b['best_win_streak']) -lt $b['current_streak']) { $b['best_win_streak'] = $b['current_streak'] }
    $t = Num $run['run_time']; $f = $b['fastest_win_time']
    if ((-not (IsNum $f)) -or ($f -lt 0) -or ($f -gt $t)) { $b['fastest_win_time'] = $t }
    if (($schema -ge 26) -and $solo -and ($mode -ne 'blitz')) { if ((Num $ch[$HAW]) -lt (Num $run['ascension'])) { $ch[$HAW] = Num $run['ascension'] } }
  } else {
    $b['total_losses'] = (Num $b['total_losses']) + 1
    $b['current_streak'] = 0
  }
  if (IsList $me['badges']) {
    foreach ($e in $me['badges']) {
      $same = $null
      foreach ($x in $badges) { if (($x['id'] -ceq $e['id']) -and ($x['rarity'] -ceq $e['rarity'])) { $same = $x; break } }
      if ($null -ne $same) { $same['count'] = (Num $same['count']) + 1 }
      else { $n = NewMap; $n['count'] = 1; $n['id'] = $e['id']; $n['rarity'] = $e['rarity']; [void]$badges.Add($n) }
    }
  }
  SetBucket $ch $name $b
}

# ---- joining two files: the newer one wins, totals never go down, what only one has is kept -----------------
function LiveWins($k) { return ($k.StartsWith('preferred') -or $k.StartsWith('current') -or ($k -eq 'schema_version') -or ($k -eq 'fastest_win_time')) }
function AllUnique($arr, $k) {
  $s = New-Object System.Collections.Hashtable
  foreach ($x in $arr) {
    if (-not (IsMap $x)) { return $false }
    $v = $x[$k]
    if (($v -isnot [string]) -or $s.ContainsKey($v)) { return $false }
    $s[$v] = 1
  }
  return $true
}
function FindKey($a, $b) {
  foreach ($k in $ID_KEYS) { if ((AllUnique $a $k) -and (AllUnique $b $k)) { return $k } }
  $first = $null
  foreach ($x in $a) { if (IsMap $x) { $first = $x; break } }
  if ($null -eq $first) { foreach ($x in $b) { if (IsMap $x) { $first = $x; break } } }
  if ($null -ne $first) { foreach ($k in @($first.Keys)) { if ((AllUnique $a $k) -and (AllUnique $b $k)) { return $k } } }
  return $null
}
function Overlay($r, $l, [string]$key) {
  if ($null -eq $l) { return , (Clone $r) }
  if ($null -eq $r) { return , (Clone $l) }
  if ((IsMap $r) -and (IsMap $l)) {
    $o = NewMap
    foreach ($k in @($l.Keys)) { $o[$k] = Overlay ($r[$k]) ($l[$k]) $k }
    foreach ($k in @($r.Keys)) { if (-not $l.ContainsKey($k)) { $o[$k] = Clone ($r[$k]) } }
    return , $o
  }
  if ((IsList $r) -and (IsList $l)) {
    $allMaps = (($r.Count + $l.Count) -gt 0)
    foreach ($x in $r) { if (-not (IsMap $x)) { $allMaps = $false; break } }
    if ($allMaps) { foreach ($x in $l) { if (-not (IsMap $x)) { $allMaps = $false; break } } }
    $a = [System.Collections.ArrayList]::new()
    if ($allMaps) {
      $id = FindKey $r $l
      if ($null -eq $id) { if ($l.Count -gt 0) { return , (Clone $l) } return , (Clone $r) }
      $byId = New-Object System.Collections.Hashtable; $seen = New-Object System.Collections.Hashtable
      foreach ($x in $r) { $byId[$x[$id]] = $x }
      foreach ($x in $l) { $seen[$x[$id]] = 1; [void]$a.Add((Overlay ($byId[$x[$id]]) $x $key)) }
      foreach ($x in $r) { if (-not $seen.ContainsKey($x[$id])) { [void]$a.Add((Clone $x)) } }
      return , $a
    }
    $have = New-Object System.Collections.Hashtable
    foreach ($x in $l) { $have[$ser.Serialize($x)] = 1; [void]$a.Add((Clone $x)) }
    foreach ($x in $r) { $s = $ser.Serialize($x); if (-not $have.ContainsKey($s)) { $have[$s] = 1; [void]$a.Add((Clone $x)) } }
    return , $a
  }
  # Account numbers are numbers too, but never totals.
  if ((IsNum $r) -and (IsNum $l) -and (-not (LiveWins $key)) -and ([Math]::Abs([double]$r) -lt 1e15) -and ([Math]::Abs([double]$l) -lt 1e15)) { if ($r -gt $l) { return , $r } return , $l }
  return , (Clone $l)
}

# ---- one cell: a character taken from one file (plus the runs played after it), or rebuilt from runs alone ---
function Candidate($runs, $schema, $mig, $id, $src) {
  if ($null -eq $src) {
    $ch = NewMap; $ch['id'] = $id
    foreach ($n in (BucketNames $schema)) { SetBucket $ch $n (EmptyBucket) }
    if ($schema -ge 26) { $ch[$HAW] = 0 }
    $base = @{ w = 0; l = 0 }; $after = -1
  } else {
    $from = $null
    foreach ($c in $mig['character_stats']) { if ($c['id'] -ceq $id) { $from = $c; break } }
    if ($null -eq $from) { return $null }
    $ch = Clone $from; $base = Games $ch $schema; $after = $src.Until
  }
  $added = 0
  foreach ($r in $runs) { if (($r.Start -gt $after) -and ($r.Char -ceq $id)) { ApplyRun $ch $r.Data $r.Me $schema; $added++ } }
  $t = Games $ch $schema
  return [pscustomobject]@{ Ch = $ch; Base = $base; Added = $added; W = $t.w; L = $t.l; N = ($t.w + $t.l) }
}

# ---- what the runs show the player has seen ----------------------------------------------------------------
$RENAMED = New-Object System.Collections.Hashtable
$RENAMED['CARD.PREPARE'] = 'CARD.PREPARED'; $RENAMED['CARD.SCARE'] = 'CARD.SIDESTEP'; $RENAMED['CARD.RAPID_SHOT'] = 'CARD.TWIN_SHOT'
$SEENRX = New-Object System.Text.RegularExpressions.Regex('"((CARD|RELIC|POTION)\.[^"\\]+)"')
# Looks for the ids in the text form of a piece of the run: walking it value by value is far too slow here.
function SeenIn($v, $out) {
  foreach ($m in $SEENRX.Matches($ser.Serialize($v))) {
    $id = $m.Groups[1].Value
    if ($RENAMED.ContainsKey($id)) { $id = $RENAMED[$id] }
    if ($m.Groups[2].Value -ceq 'CARD') { $out.cards[$id] = 1 } elseif ($m.Groups[2].Value -ceq 'RELIC') { $out.relics[$id] = 1 } else { $out.potions[$id] = 1 }
  }
}
# Acts and events follow the game's own end-of-run rule exactly. Cards, relics and potions are marked by the game the
# moment they are drawn on screen, which a run file does not record; what it does record (the deck, what was offered,
# bought, used) is a part of that. The options an ancient offers are left out: the ones not taken were never marked.
function SeenInRun($d, $me, $out) {
  $acts = @(); if (IsList $d['acts']) { $acts = $d['acts'] }
  $hist = @(); if (IsList $d['map_point_history']) { $hist = $d['map_point_history'] }
  for ($i = 0; ($i -lt $hist.Count) -and ($i -lt $acts.Count); $i++) { $a = $acts[$i]; if (IsMap $a) { $a = $a['id'] }; if ($a -is [string]) { $out.acts[$a] = 1 } }
  SeenIn $me $out
  $mine = [string]$me['id']; $own = New-Object System.Collections.ArrayList
  foreach ($act in $hist) {
    if (-not (IsList $act)) { continue }
    foreach ($pt in $act) {
      if (-not (IsMap $pt)) { continue }
      $ev = $null
      if (IsList $pt['rooms']) { foreach ($r in $pt['rooms']) { if ((IsMap $r) -and ($r['room_type'] -ceq 'event')) { $ev = $r['model_id']; break } } }
      elseif ((IsList $pt['room_types']) -and ($pt['room_types'] -ccontains 'event')) { $ev = $pt['model_id'] }
      if (($ev -is [string]) -and $ev.StartsWith('EVENT.', [StringComparison]::Ordinal)) { $out.events[$ev] = 1 }
      if (IsList $pt['player_stats']) {
        foreach ($st in $pt['player_stats']) {
          if ((IsMap $st) -and ([string]$st['player_id'] -eq $mine)) { [void]$own.Add($st) }
        }
      }
    }
  }
  if ($own.Count -gt 0) { SeenIn $own $out }
}
# Puts what the runs show into the lists of the woven file; returns a line saying what was new, or ''.
function AddSeen($runs, $progress) {
  $out = @{}; foreach ($k in 'cards', 'relics', 'potions', 'events', 'acts') { $out[$k] = New-Object System.Collections.Hashtable }
  foreach ($r in $runs) { Tick; if ($null -ne $r.Who) { SeenInRun $r.Data $r.Who $out } }
  $parts = New-Object System.Collections.ArrayList
  foreach ($spec in @(@('cards', 'discovered_cards', '카드', '장'), @('relics', 'discovered_relics', '유물', '개'), @('potions', 'discovered_potions', '포션', '개'), @('events', 'discovered_events', '이벤트', '개'), @('acts', 'discovered_acts', '막', '개'))) {
    $list = New-Object System.Collections.ArrayList; $have = New-Object System.Collections.Hashtable
    if (IsList $progress[$spec[1]]) { foreach ($x in $progress[$spec[1]]) { [void]$list.Add($x); if ($x -is [string]) { $have[$x] = 1 } } }
    $new = [string[]]@($out[$spec[0]].Keys); [Array]::Sort($new, [StringComparer]::Ordinal); $n = 0
    foreach ($id in $new) { if (-not $have.ContainsKey($id)) { [void]$list.Add($id); $n++ } }
    if ($n -gt 0) { $progress[$spec[1]] = $list.ToArray(); [void]$parts.Add(('{0} {1}{2}' -f $spec[2], $n, $spec[3])) }
  }
  if ($parts.Count -eq 0) { return '' }
  return '판 기록에서 도감에 빠져 있던 항목을 찾아 넣었습니다: ' + ($parts -join ', ')
}

function LooksEdited($p, $id, $schema) {
  foreach ($c in $p['character_stats']) {
    if ($c['id'] -cne $id) { continue }
    foreach ($n in (BucketNames $schema)) { $b = GetBucket $c $n; if (($null -ne $b) -and ((Num $b['total_wins']) -gt 0) -and (-not ((Num $b['fastest_win_time']) -gt 0))) { return $true } }
  }
  return $false
}

function Weave($sources, $runs) {
  $schema = 0
  foreach ($s in $sources) { if ($s.Schema -gt $schema) { $schema = $s.Schema } }
  $mig = @{}
  foreach ($s in $sources) { Tick; $mig[$s.Id] = Migrate $s.Data $schema }
  $progress = $null
  foreach ($s in $sources) { Tick; if ($null -eq $progress) { $progress = Clone ($mig[$s.Id]) } else { $progress = Overlay $progress ($mig[$s.Id]) '' } }
  $progress['schema_version'] = $schema
  $global:RescueSeen = AddSeen $runs $progress
  foreach ($out in $progress['character_stats']) {
    $id = $out['id']; $best = $null
    foreach ($s in $sources) {
      Tick
      # The game sets the fastest win time on every win; wins without one were written by something else.
      if (LooksEdited ($mig[$s.Id]) $id $schema) { $global:RescueEdited = $true; continue }
      $c = Candidate $runs $schema ($mig[$s.Id]) $id $s; if (($null -ne $c) -and (($null -eq $best) -or ($c.N -ge $best.N))) { $best = $c }
    }
    $replay = Candidate $runs $schema $null $id $null
    # The run folder usually holds runs the game never counted, so a rebuild is only preferred when the files have
    # lost most of the record: less than half of what the runs alone add up to.
    if (($null -eq $best) -or (($best.N * 2) -lt $replay.N)) { $best = $replay }
    foreach ($n in (BucketNames $schema)) { $b = GetBucket $best.Ch $n; if ($null -ne $b) { SetBucket $out $n (Clone $b) } }
    if ($schema -ge 27) { foreach ($k in $FLAT) { [void]$out.Remove($k) } }
    if ($schema -ge 26) {
      $top = -1
      foreach ($s in $sources) { if ($s.Schema -ge 26) { foreach ($c in $mig[$s.Id]['character_stats']) { if (($c['id'] -ceq $id) -and ((Num $c[$HAW]) -gt $top)) { $top = Num $c[$HAW] } } } }
      if ($top -lt 0) { $top = Num $out[$HAW] }
      if ((Num $best.Ch[$HAW]) -gt $top) { $top = Num $best.Ch[$HAW] }
      $out[$HAW] = $top
    }
  }
  return , $progress
}

# What a file amounts to, for "did anything change" and for showing: records per character and how much it holds.
function Signature($p) {
  $schema = [int]$p['schema_version']; $parts = New-Object System.Collections.ArrayList
  foreach ($c in $p['character_stats']) {
    foreach ($n in (BucketNames $schema)) {
      $b = GetBucket $c $n; if ($null -eq $b) { continue }
      $bad = 0; if (IsList $b['badges']) { foreach ($x in $b['badges']) { $bad += Num $x['count'] } }
      [void]$parts.Add(('{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}' -f $c['id'], $n, (Num $b['total_wins']), (Num $b['total_losses']), (Num $b['best_win_streak']), (Num $b['current_streak']), $b['fastest_win_time'], $bad))
    }
    [void]$parts.Add(('{0}|haw|{1}|{2}' -f $c['id'], (Num $c[$HAW]), (Num $c['max_ascension'])))
  }
  foreach ($k in @($p.Keys | Sort-Object)) {
    $v = $p[$k]
    if (IsList $v) { [void]$parts.Add($k + '#' + $v.Count) } elseif ((IsNum $v) -and ($k -ne 'schema_version')) { [void]$parts.Add($k + '=' + $v) }
  }
  return 'v' + $schema + ';' + ($parts -join ';')
}
function Totals($p) {
  $schema = [int]$p['schema_version']; $rows = New-Object System.Collections.Specialized.OrderedDictionary
  foreach ($c in $p['character_stats']) { $rows[[string]$c['id']] = Games $c $schema }
  return , $rows
}

# ---- finding files -----------------------------------------------------------------------------------------
function ProfileOf($path) { $m = [regex]::Match($path, '[\\/]profile(\d)[\\/]'); if ($m.Success) { return [int]$m.Groups[1].Value } return 1 }
function Unix($utc) { return [Math]::Floor(($utc - [datetime]'1970-01-01').TotalSeconds) }
function FilesUnder($root) {
  if (-not (Test-Path -LiteralPath $root)) { return }
  Get-ChildItem -LiteralPath $root -Recurse -File -Force -ErrorAction SilentlyContinue |
    Where-Object { Tick; ($_.Length -gt 0) -and ($_.Length -le 8MB) -and (($_.Name -match '^\d+\.run(\.backup)?$') -or (($_.Name -like '*progress*') -and ($_.Name -match '\.(save|backup|corrupt|bak|json|pre-repair)$'))) }
}

# Reads everything found for one account and one profile slot.
function Gather($files, $account) {
  $sha = [System.Security.Cryptography.SHA1]::Create()
  $byHash = @{}; $runFiles = @{}; $runDirs = @{}; $notes = New-Object System.Collections.ArrayList
  $seen = 0
  foreach ($f in $files) {
    $seen++; Tick "$seen/$($files.Count)"
    if ($f.Name -match '^\d+\.run') {
      $name = $f.Name -replace '\.backup$', ''
      if (-not $runDirs.ContainsKey($f.DirectoryName)) { $runDirs[$f.DirectoryName] = New-Object System.Collections.Hashtable }
      $runDirs[$f.DirectoryName][$name] = 1
      if (-not $runFiles.ContainsKey($name)) { $runFiles[$name] = New-Object System.Collections.ArrayList }
      [void]$runFiles[$name].Add($f)
      continue
    }
    try { $text = [IO.File]::ReadAllText($f.FullName); $data = $ser.DeserializeObject($text) } catch { continue }
    if ((-not (IsMap $data)) -or (-not (IsList $data['character_stats'])) -or (-not (IsNum $data['schema_version']))) { continue }
    $schema = [int]$data['schema_version']
    if ($schema -lt 20) { continue }
    $h = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($text -replace '\s+', ''))))
    $mt = Unix $f.LastWriteTimeUtc
    if ($byHash.ContainsKey($h)) { $s = $byHash[$h]; [void]$s.Paths.Add($f.FullName); if ($mt -lt $s.MTime) { $s.MTime = $mt }; continue }
    $paths = New-Object System.Collections.ArrayList; [void]$paths.Add($f.FullName)
    $byHash[$h] = [pscustomobject]@{ Id = $h; Paths = $paths; Data = $data; Schema = $schema; MTime = $mt; Until = 0; Order = $byHash.Count }
  }
  $sources = New-Object System.Collections.ArrayList
  foreach ($s in $byHash.Values) {
    if ($s.Schema -gt $NEWEST) { return [pscustomobject]@{ TooNew = $s.Schema } }
    if ($s.Schema -lt $OLDEST) { [void]$notes.Add("아주 오래된 형식(v$($s.Schema)) 파일 1개는 쓰지 않았습니다."); continue }
    # The run folder next to a file tells up to when its records were counted.
    $lastRun = 0
    foreach ($p in $s.Paths) {
      $set = $runDirs[(Join-Path (Split-Path -Parent $p) 'history')]
      if ($null -ne $set) { foreach ($n in $set.Keys) { $v = [long]($n.Split('.')[0]); if ($v -gt $lastRun) { $lastRun = $v } } }
    }
    if ($lastRun -gt 0) { $s.Until = $lastRun } else {
      # With no run folder beside it only the file's date is left, and that date can be older than the contents:
      # this tool keeps the old date when it rewrites a file. What is inside cannot be older than itself.
      $s.Until = $s.MTime
      if (IsList $s.Data['epochs']) { foreach ($e in $s.Data['epochs']) { if ((IsMap $e) -and (IsNum $e['obtain_date']) -and ($e['obtain_date'] -lt 4e9) -and ($e['obtain_date'] -gt $s.Until)) { $s.Until = [long]$e['obtain_date'] } } }
      if ($global:Written.ContainsKey($s.Id) -and ($global:Written[$s.Id] -gt $s.Until)) { $s.Until = $global:Written[$s.Id] }
    }
    [void]$sources.Add($s)
  }
  $sorted = @($sources | Sort-Object Until, MTime, Order)
  $runs = New-Object System.Collections.ArrayList
  foreach ($name in $runFiles.Keys) {
    Tick "판 기록 $($runs.Count)/$($runFiles.Count)"
    foreach ($f in @($runFiles[$name] | Sort-Object Length -Descending)) {
      try { $d = $ser.DeserializeObject([IO.File]::ReadAllText($f.FullName)) } catch { continue }
      if ((-not (IsMap $d)) -or (-not (IsList $d['players'])) -or ($d['win'] -isnot [bool]) -or ($d['players'].Count -eq 0)) { continue }
      # The local player's entry, the way the game looks it up; daily and custom runs never count.
      $me = $null; $mode = RunMode $d
      if (($mode -ne 'daily') -and ($mode -ne 'custom') -and ($d['is_custom_game'] -ne $true)) {
        if ($d['players'].Count -eq 1) { $me = $d['players'][0] } else { foreach ($p in $d['players']) { if ([string]$p['id'] -eq $account) { $me = $p; break } } }
      }
      $char = $null; if ($null -ne $me) { $char = [string]$me['character'] }
      # What a run shows the player has seen counts in every mode.
      $who = $null
      if ($d['players'].Count -eq 1) { $who = $d['players'][0] } else { foreach ($p in $d['players']) { if ([string]$p['id'] -eq $account) { $who = $p; break } } }
      if (-not (IsMap $who)) { $who = $null }
      [void]$runs.Add([pscustomobject]@{ Name = $name; Start = [long]($name.Split('.')[0]); Data = $d; Me = $me; Who = $who; Char = $char; File = $f })
      break
    }
  }
  return [pscustomobject]@{ TooNew = 0; Sources = $sorted; Runs = @($runs | Sort-Object Start); Notes = $notes }
}

# The same two marks the recovery page and this tool use to tell one file's contents from another's.
function MarksOf([string]$text) {
  $flat = $text -replace '\s+', ''
  $sha = [BitConverter]::ToString([System.Security.Cryptography.SHA1]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($flat)))
  [long]$h = 5381
  foreach ($c in $flat.ToCharArray()) { $h = (($h * 33) + [int]$c) -band 0xFFFFFFFFL }
  return [pscustomobject]@{ Sha = $sha; Id = ('{0}:{1:x}' -f $flat.Length, $h) }
}
function WriteKeepingTime($path, $text, $fallbackTime) {
  $time = $fallbackTime
  if (Test-Path -LiteralPath $path) { $time = (Get-Item -LiteralPath $path -Force).LastWriteTimeUtc }
  $tmp = $path + '.rescue-tmp'
  [IO.File]::WriteAllText($tmp, $text, (New-Object System.Text.UTF8Encoding($false)))
  $check = $ser.DeserializeObject([IO.File]::ReadAllText($tmp))
  if (-not (IsList $check['character_stats'])) { Remove-Item -LiteralPath $tmp -Force; throw '쓴 파일을 다시 읽지 못했습니다.' }
  Move-Item -LiteralPath $tmp -Destination $path -Force
  # The game keeps its own file when its time equals Steam's; keeping the time keeps that agreement.
  (Get-Item -LiteralPath $path -Force).LastWriteTimeUtc = $time
}

# ---- main --------------------------------------------------------------------------------------------------
$changed = $false; $pack = $null; $tmpDir = $null
try {
  try { $Host.UI.RawUI.WindowTitle = '슬더스2 기록 복구' } catch { }
  Say ''
  Bar '슬더스2 기록 복구' DarkYellow Black
  Say ''
  Say '  이 컴퓨터에 남아 있는 저장 파일을 모두 찾아, 사라진 기록을 다시 맞춥니다.'
  Say '  이 컴퓨터의 파일은 어디로도 보내지 않습니다.' DarkGray
  Say ''

  $test = $env:RESCUE_TEST
  if ($test) { $saveRoot = Join-Path $test 'appdata\SlayTheSpire2'; $guardRoot = Join-Path $test 'appdata\SlayTheSpire2_SaveGuard'; $docs = Join-Path $test 'docs'; $steamRoot = Join-Path $test 'steam' }
  else {
    $saveRoot = Join-Path $env:APPDATA 'SlayTheSpire2'; $guardRoot = Join-Path $env:APPDATA 'SlayTheSpire2_SaveGuard'
    $docs = [Environment]::GetFolderPath('MyDocuments')
    $steamRoot = $null
    try { $steamRoot = (Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -Name SteamPath -ErrorAction Stop).SteamPath } catch { }
    if ((-not $steamRoot) -or (-not (Test-Path -LiteralPath $steamRoot))) { $steamRoot = Join-Path ${env:ProgramFiles(x86)} 'Steam' }
  }
  $backupRoot = Join-Path $docs '슬더스2 복구 백업'

  if ((-not $test) -and (Get-Process -Name 'SlayTheSpire2' -ErrorAction SilentlyContinue)) {
    Say '  게임이 켜져 있습니다. 게임을 완전히 끈 뒤 이 파일을 다시 실행해 주세요.' Red
    return
  }
  if (-not (Test-Path -LiteralPath $saveRoot)) {
    Say '  이 컴퓨터에서 슬더스2 저장 폴더를 찾지 못했습니다.' Red
    Say "  ($saveRoot)"
    return
  }

  # ---- recovery code: fetch the repaired files made for it ----
  $code = $env:RESCUE_CODE
  if ((-not $test) -and (-not $code)) {
    Say '  원격 복구를 요청해서 복구 코드가 있는 분은 코드를 입력하고 Enter 키를 누르세요.'
    Say '  코드가 없으면 그냥 Enter 키를 누르세요. 이 컴퓨터의 파일만으로 복구합니다.'
    $code = Read-Host '  복구 코드'
    Say ''
  }
  $code = ([string]$code).Trim().ToUpper()
  if ($code) {
    if ($code -notmatch '^[0-9A-Z]{6,12}$') { Say '  복구 코드는 보낼 때 정한 숫자 6자리입니다. 이 파일을 다시 실행해서 입력해 주세요.' Red; return }
    $site = 'https://sts2-save-rescue.pages.dev'; if ($env:RESCUE_SITE) { $site = $env:RESCUE_SITE }
    $tmpDir = Join-Path ([IO.Path]::GetTempPath()) ('sts2-rescue-' + [Guid]::NewGuid().ToString('N'))
    [void](New-Item -ItemType Directory -Force -Path $tmpDir)
    $zip = Join-Path $tmpDir 'pack.zip'
    Step '복구 파일 받기'
    Busy '복구 파일을 받는 중'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $wc = New-Object System.Net.WebClient; $got = $false; $missing = $false
    foreach ($v in 'beta', 'release') {
      $task = $wc.DownloadFileTaskAsync("$site/r/$code/$v", $zip)
      while (-not $task.IsCompleted) { Tick; Start-Sleep -Milliseconds 80 }
      if ($task.Status -eq [Threading.Tasks.TaskStatus]::RanToCompletion) { $got = $true; break }
      $ex = $task.Exception
      while (($null -ne $ex) -and ($ex -isnot [Net.WebException]) -and ($null -ne $ex.InnerException)) { $ex = $ex.InnerException }
      if ($ex -isnot [Net.WebException]) { throw $ex }
      $r = $ex.Response; if (($null -ne $r) -and ([int]$r.StatusCode -eq 404)) { $missing = $true }
    }
    if (-not $got) {
      if ($missing) { Say '  이 코드로 준비된 복구 파일이 아직 없습니다. 코드를 다시 확인하거나, 복구가 끝났다는 답을 받은 뒤 다시 실행해 주세요.' Red }
      else { Say '  복구 파일을 받지 못했습니다. 인터넷 연결을 확인한 뒤 다시 실행해 주세요.' Red }
      return
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $pack = Join-Path $tmpDir 'pack'
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $pack)
    Done '복구 파일을 받았습니다.'
  }

  # Folders dropped onto the file are searched too.
  $extra = New-Object System.Collections.ArrayList
  if ($env:RESCUE_ARGS) { foreach ($m in [regex]::Matches($env:RESCUE_ARGS, '"([^"]+)"|(\S+)')) { $p = $m.Groups[1].Value + $m.Groups[2].Value; if (Test-Path -LiteralPath $p -PathType Container) { [void]$extra.Add($p) } } }

  # When this tool rewrote a file before, it noted the moment in the backup folder: the file's own date was kept.
  $global:Written = @{}
  if (Test-Path -LiteralPath $backupRoot) {
    foreach ($d in @(Get-ChildItem -LiteralPath $backupRoot -Directory)) {
      $q = Join-Path $d.FullName 'rescue-written.json'
      if (-not (Test-Path -LiteralPath $q)) { continue }
      try {
        $led = $ser.DeserializeObject([IO.File]::ReadAllText($q))
        if ((IsMap $led) -and (IsNum $led['time']) -and (IsList $led['files'])) {
          foreach ($x in $led['files']) { if ((IsMap $x) -and ($x['sha'] -is [string]) -and ((-not $global:Written.ContainsKey($x['sha'])) -or ($global:Written[$x['sha']] -lt $led['time']))) { $global:Written[$x['sha']] = [long]$led['time'] } }
        }
      } catch { }
    }
  }
  $plans = New-Object System.Collections.ArrayList
  if (-not $pack) { Step '저장 파일 찾아 읽기' }
  foreach ($platform in @(Get-ChildItem -LiteralPath $saveRoot -Directory | Where-Object { $_.Name -match '^(steam|default)$' })) {
    foreach ($acct in @(Get-ChildItem -LiteralPath $platform.FullName -Directory | Where-Object { $_.Name -match '^\d+$' })) {
      $account = $acct.Name
      Busy '저장 파일을 찾는 중'
      $roots = New-Object System.Collections.ArrayList
      [void]$roots.Add($acct.FullName)
      if ($account.Length -eq 17) {
        $id3 = [string]([long]$account - 76561197960265728)
        [void]$roots.Add((Join-Path $steamRoot "userdata\$id3\2868840\remote"))
      }
      if (Test-Path -LiteralPath $guardRoot) { foreach ($d in @(Get-ChildItem -LiteralPath $guardRoot -Directory | Where-Object { $_.Name -like "*$account*" })) { [void]$roots.Add($d.FullName) } }
      if (Test-Path -LiteralPath $backupRoot) { foreach ($d in @(Get-ChildItem -LiteralPath $backupRoot -Directory)) { [void]$roots.Add((Join-Path $d.FullName "$($platform.Name)\$account")) } }
      foreach ($p in $extra) { [void]$roots.Add($p) }
      $all = New-Object System.Collections.ArrayList
      foreach ($r in $roots) { foreach ($f in @(FilesUnder $r)) { [void]$all.Add($f) } }
      Done "저장 파일 $($all.Count)개를 찾았습니다."

      foreach ($n in 1..3) {
        # Where the game reads this slot from: without mods, and with mods.
        $dests = New-Object System.Collections.ArrayList
        foreach ($rel in "profile$n\saves", "modded\profile$n\saves") {
          $dir = Join-Path $acct.FullName $rel
          if (Test-Path -LiteralPath (Join-Path $dir 'progress.save')) { [void]$dests.Add([pscustomobject]@{ Dir = $dir; Rel = $rel; Modded = $rel.StartsWith('modded') }) }
        }
        if ($dests.Count -eq 0) { continue }
        if ($pack) {
          # The repaired file is used as it is; nothing found on this computer is mixed into it.
          $src = $null
          foreach ($rel in "profile$n\saves\progress.save", "modded\profile$n\saves\progress.save") { $q = Join-Path $pack $rel; if ((-not $src) -and (Test-Path -LiteralPath $q)) { $src = $q } }
          if (-not $src) { continue }
          $given = $ser.DeserializeObject([IO.File]::ReadAllText($src))
          if ((-not (IsMap $given)) -or (-not (IsList $given['character_stats'])) -or (-not (IsNum $given['schema_version']))) { throw '받은 복구 파일을 읽지 못했습니다.' }
          $packRuns = @(Get-ChildItem -LiteralPath $pack -Recurse -File | Where-Object { ($_.Name -match '^\d+\.run$') -and ((ProfileOf $_.FullName) -eq $n) } | Group-Object Name | ForEach-Object { [pscustomobject]@{ Name = $_.Name; File = $_.Group[0] } })
          $noteList = New-Object System.Collections.ArrayList; [void]$noteList.Add("복구 코드 $code 로 받은 파일을 넣습니다.")
          $too = 0; if ([int]$given['schema_version'] -gt $NEWEST) { $too = [int]$given['schema_version'] }
          $g = [pscustomobject]@{ TooNew = $too; Sources = @($given); Runs = $packRuns; Notes = $noteList }
        } else {
          $mine = @($all | Where-Object { (ProfileOf $_.FullName) -eq $n })
          Busy "프로필 $n : 파일 $($mine.Count)개를 읽는 중"
          $g = Gather $mine $account
        }
        if ($g.TooNew) {
          Say "  프로필 $n : 이 도구가 모르는 새 게임 버전의 저장 파일(v$($g.TooNew))이 있어 건드리지 않았습니다." Red
          Say '             새 버전용 복구 도구를 받아 주세요.'
          continue
        }
        if ($g.Sources.Count -eq 0) { Quiet; continue }
        if (-not $pack) { Busy "프로필 $n : 기록을 맞추는 중" }
        $global:RescueEdited = $false; $global:RescueSeen = ''
        if ($pack) { $result = $given } else { $result = Weave $g.Sources $g.Runs }
        if ($global:RescueEdited) { [void]$g.Notes.Add('손으로 고친 흔적이 있는 파일의 승패 기록은 쓰지 않았습니다.') }
        if ($global:RescueSeen) { [void]$g.Notes.Add($global:RescueSeen) }
        Done "프로필 $n : 진행도 파일 $($g.Sources.Count)종류, 판 기록 $($g.Runs.Count)개를 읽었습니다."
        $schema = [int]$result['schema_version']
        # Older game versions read the records from the character entry itself; newer ones skip these lines.
        if ($schema -ge 27) { foreach ($c in $result['character_stats']) { $std = $c['standard_stats']; if (IsMap $std) { foreach ($k in $FLAT) { if ($std.ContainsKey($k)) { $c[$k] = $std[$k] } } } } }
        $sig = Signature $result; $after = Totals $result
        foreach ($d in $dests) {
          $liveText = [IO.File]::ReadAllText((Join-Path $d.Dir 'progress.save'))
          $live = $null; try { $live = $ser.DeserializeObject($liveText) } catch { }
          $liveOk = ((IsMap $live) -and (IsList $live['character_stats']) -and (IsNum $live['schema_version']))
          $before = $null; $same = $false
          if ($liveOk) { $before = Totals $live; $same = ((Signature $live) -ceq $sig) }
          $histDir = Join-Path $d.Dir 'history'
          $missing = @($g.Runs | Where-Object { -not (Test-Path -LiteralPath (Join-Path $histDir $_.Name)) })
          [void]$plans.Add([pscustomobject]@{ Platform = $platform.Name; Account = $account; AcctDir = $acct.FullName; N = $n; Dest = $d; Result = $result; Before = $before; After = $after; Same = $same; Missing = $missing; Notes = $g.Notes; Sources = $g.Sources.Count; RunCount = $g.Runs.Count })
        }
      }
    }
  }

  if ($plans.Count -eq 0) { Say ''; if ($pack) { Say '  받은 복구 파일을 넣을 프로필을 이 컴퓨터에서 찾지 못했습니다. 게임을 한 번 켰다가 끈 뒤 다시 실행해 주세요.' Red } else { Say '  복구할 수 있는 저장 파일을 찾지 못했습니다.' Red }; return }

  # ---- show what will happen ----
  Step '이렇게 고칩니다'
  $report = New-Object System.Collections.ArrayList
  function Line($t, $c) { Say $t $c; [void]$report.Add($t) }
  $todo = @($plans | Where-Object { (-not $_.Same) -or ($_.Missing.Count -gt 0) })
  foreach ($p in $plans) {
    Line ''
    $where = '모드 없이 플레이하는 쪽'; if ($p.Dest.Modded) { $where = '모드를 켜고 플레이하는 쪽' }
    Line "  ■ 프로필 $($p.N) · $where" Yellow
    if (-not $pack) { Line "    찾은 진행도 파일 $($p.Sources)종류, 판 기록 $($p.RunCount)개" }
    foreach ($t in $p.Notes) { Line "    $t" }
    $bw = 0; $bl = 0; $aw = 0; $al = 0
    foreach ($id in $p.After.Keys) {
      $a = $p.After[$id]; $b = @{ w = 0; l = 0 }
      if (($null -ne $p.Before) -and $p.Before.Contains($id)) { $b = $p.Before[$id] }
      $bw += $b.w; $bl += $b.l; $aw += $a.w; $al += $a.l
      if (($a.w + $a.l + $b.w + $b.l) -eq 0) { continue }
      $short = $id -replace '^CHARACTER\.', ''
      $name = $short; if ($CHAR.ContainsKey($short)) { $name = $CHAR[$short] }
      $mark = ''; $col = $null
      if (($a.w -ne $b.w) -or ($a.l -ne $b.l)) { $mark = '  ← 되살림'; $col = 'Green'; if (($a.w + $a.l) -lt ($b.w + $b.l)) { $mark = '  ← 바로잡음' } }
      Line ("    {0}: {1}승 {2}패  →  {3}승 {4}패{5}" -f $name, $b.w, $b.l, $a.w, $a.l, $mark) $col
    }
    Line ("    합계: {0}승 {1}패  →  {2}승 {3}패" -f $bw, $bl, $aw, $al)
    if ($p.Missing.Count -gt 0) { Line "    빠져 있던 판 기록 $($p.Missing.Count)개를 채웁니다." }
    if ($p.Same -and ($p.Missing.Count -eq 0)) { Line '    이미 온전합니다. 바꿀 것이 없습니다.' }
  }
  Say ''
  if ($todo.Count -eq 0) { Bar '모든 프로필이 이미 온전합니다. 아무것도 바꾸지 않았습니다.' DarkGreen White; return }

  if (-not $test) {
    Say '  위와 같이 고칩니다. 바꾸기 전 파일은 먼저 따로 복사해 둡니다.'
    [void](Read-Host '  계속하려면 Enter 키를 누르세요 (그만두려면 이 창을 닫으세요)')
  }

  # ---- back up, then write ----
  $stamp = Get-Date -Format 'yyyy-MM-dd HH시mm분ss초'
  $backupDir = Join-Path $backupRoot $stamp
  Step '백업하고 고치기'
  Busy '바꾸기 전 파일을 따로 복사하는 중'
  foreach ($p in $todo) {
    Tick
    $to = Join-Path $backupDir (Join-Path "$($p.Platform)\$($p.Account)" $p.Dest.Rel)
    [void](New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to))
    Copy-Item -LiteralPath $p.Dest.Dir -Destination $to -Recurse -Force
    $n1 = @(Get-ChildItem -LiteralPath $p.Dest.Dir -Recurse -File -Force).Count; $n2 = @(Get-ChildItem -LiteralPath $to -Recurse -File -Force).Count
    if ($n1 -ne $n2) { throw '백업 복사가 온전하지 않아 중단했습니다.' }
  }
  Done '바꾸기 전 파일을 따로 복사해 두었습니다.'
  Busy '기록을 고치는 중'
  $wrote = [System.Collections.ArrayList]::new()
  foreach ($p in $todo) {
    $changed = $true; Tick
    if (-not $p.Same) {
      $text = $ser.Serialize($p.Result)
      $mk = MarksOf $text; $one = NewMap; $one['sha'] = [string]$mk.Sha; $one['id'] = [string]$mk.Id; [void]$wrote.Add($one)
      $main = Join-Path $p.Dest.Dir 'progress.save'
      $time = (Get-Item -LiteralPath $main -Force).LastWriteTimeUtc
      WriteKeepingTime $main $text $time
      WriteKeepingTime ($main + '.backup') $text $time
    }
    if ($p.Missing.Count -gt 0) {
      $histDir = Join-Path $p.Dest.Dir 'history'
      [void](New-Item -ItemType Directory -Force -Path $histDir)
      foreach ($r in $p.Missing) { Tick; Copy-Item -LiteralPath $r.File.FullName -Destination (Join-Path $histDir $r.Name) -Force }
    }
  }
  if ($wrote.Count -gt 0) {
    $led = NewMap; $led['time'] = [long](Unix ([DateTime]::UtcNow)); $led['files'] = $wrote
    [IO.File]::WriteAllText((Join-Path $backupDir 'rescue-written.json'), $ser.Serialize($led), (New-Object System.Text.UTF8Encoding($false)))
  }
  [void]$report.Add(''); [void]$report.Add('되돌리려면: 이 폴더 안의 steam 폴더를 %APPDATA%\SlayTheSpire2 안에 덮어쓰면 됩니다.')
  [IO.File]::WriteAllLines((Join-Path $backupDir '복구 내용.txt'), [string[]]$report, (New-Object System.Text.UTF8Encoding($true)))

  Done '기록을 고쳤습니다.'
  Say ''
  Bar '복구를 마쳤습니다. 게임을 켜서 기록을 확인해 주세요.' DarkGreen White
  Say ''
  Say '  바꾸기 전 파일은 여기에 있습니다 (문제가 있으면 되돌릴 수 있습니다):'
  Say "    $backupDir" Cyan
  Say ''
  Say '  기록이 다시 예전으로 돌아가 있으면, 게임을 끄고 이 파일을 한 번 더 실행해 주세요.'
} catch {
  Say ''
  Bar '문제가 생겨 중단했습니다.' DarkRed White
  if ($changed) { Say '  일부 파일은 이미 바뀌었을 수 있습니다. 바꾸기 전 파일은 "문서\슬더스2 복구 백업" 폴더에 있습니다.' Red }
  else { Say '  저장 파일은 아무것도 바꾸지 않았습니다.' }
  Say "  이 화면을 찍어서 알려 주세요: $($_.Exception.Message)"
  Say "  ($($_.InvocationInfo.ScriptLineNumber)번째 줄)"
} finally {
  Quiet
  Say ''
  Say '  301STUDIO · sts2-save-rescue.pages.dev/fix' DarkGray
  if ($tmpDir -and (Test-Path -LiteralPath $tmpDir)) { Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue }
}
