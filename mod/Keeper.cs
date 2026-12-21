// Version Save Keeper: keeps win/loss records when the game is switched between versions.
// Pure file logic. Nothing here touches the game's own types, so it can be tested outside the game.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace VersionSaveKeeper;

public static class Keeper
{
    public const string Version = "0.1.0";
    const int Split = 27;                 // from this format on, stats sit in per-mode buckets
    const int OldestKnown = 24, NewestKnown = 27;
    static readonly string[] Flat = { "total_wins", "total_losses", "fastest_win_time", "best_win_streak", "current_streak", "badges" };
    // ids renamed by the game on the way up (format 24 -> 25); undone on the way down
    static readonly Dictionary<string, string> Renames25 = new() { ["CARD.RAPID_SHOT"] = "CARD.TWIN_SHOT" };
    static readonly JsonSerializerOptions Pretty = new() { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    static readonly Regex ProfilePath = new(@"[\\/](modded[\\/])?profile\d+[\\/]saves[\\/]progress\.save$", RegexOptions.IgnoreCase);

    public static Action<string> Log = _ => { };

    public static string DefaultRoot()
    {
        if (OperatingSystem.IsWindows()) return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "SlayTheSpire2");
        string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        return OperatingSystem.IsMacOS() ? Path.Combine(home, "Library", "Application Support", "SlayTheSpire2")
                                         : Path.Combine(Environment.GetEnvironmentVariable("XDG_DATA_HOME") ?? Path.Combine(home, ".local", "share"), "SlayTheSpire2");
    }

    /// <summary>Looks at every profile under root. gameFormat = the progress format this game version writes.</summary>
    public static void RunAll(string root, int gameFormat)
    {
        string store = Path.Combine(root, "VersionSaveKeeper");
        Directory.CreateDirectory(store);
        var old = Log;
        Log = s => { old(s); try { File.AppendAllText(Path.Combine(store, "log.txt"), $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {s}\n"); } catch { } };
        try
        {
            Log($"v{Version}: game writes progress format {gameFormat}");
            foreach (string file in Directory.EnumerateFiles(root, "progress.save", SearchOption.AllDirectories))
            {
                string rel = Path.GetRelativePath(root, file);
                if (rel.StartsWith("VersionSaveKeeper", StringComparison.OrdinalIgnoreCase) || !ProfilePath.IsMatch(Path.DirectorySeparatorChar + rel)) continue;
                string slot = Path.Combine(store, Path.GetDirectoryName(Path.GetDirectoryName(rel))!);   // .../steam/<id>/[modded/]profileN
                try { One(file, slot, gameFormat, rel); }
                catch (Exception e) { Log($"{rel}: left alone, {e.GetType().Name}: {e.Message}"); }
            }
        }
        finally { Log = old; }
    }

    static void One(string file, string slot, int game, string rel)
    {
        string text = File.ReadAllText(file);
        if (string.IsNullOrWhiteSpace(text) || text[0] == '\0') return;
        if (JsonNode.Parse(text) is not JsonObject cur) return;
        int fmt = Int(cur["schema_version"]);
        string id = new string(Str(cur["unique_id"]).Where(char.IsLetterOrDigit).ToArray());
        if (fmt <= 0 || id == "") return;

        // one kept copy per save identity, so a different save put into the slot never replaces it
        string keepFile = Path.Combine(slot, $"progress.{id}.keep");
        JsonObject? keep = File.Exists(keepFile) ? JsonNode.Parse(File.ReadAllText(keepFile)) as JsonObject : null;
        int keepFmt = keep == null ? 0 : Int(keep["schema_version"]);
        long curGames = Games(cur, fmt), keepGames = keep == null ? 0 : Games(keep, keepFmt);

        void SaveKeep(JsonObject k, string why)
        {
            Directory.CreateDirectory(slot);
            WriteWhole(keepFile, k.ToJsonString(Pretty));
            Log($"{rel}: kept a copy ({why}; format {Int(k["schema_version"])}, {Games(k, Int(k["schema_version"]))} games)");
        }
        void Rewrite(JsonObject data, string why)
        {
            string dir = Path.Combine(slot, "before");
            Directory.CreateDirectory(dir);
            File.Copy(file, Path.Combine(dir, $"{DateTime.Now:yyyyMMdd-HHmmss-fff}-format{fmt}.save"), true);
            foreach (string f in Directory.GetFiles(dir).OrderByDescending(f => f).Skip(20)) File.Delete(f);
            WriteWhole(file, data.ToJsonString(Pretty));
            Log($"{rel}: {why}");
        }

        // 1. The file is newer than this game can read: the game would drop win/loss. Keep it, hand over an older-format copy.
        if (fmt > game)
        {
            if (keep == null || fmt > keepFmt || fmt == keepFmt && curGames >= keepGames) SaveKeep(cur, "newer than this game");
            if (fmt == NewestKnown && game >= OldestKnown && game < fmt)
            {
                JsonObject down = (JsonObject)cur.DeepClone();
                Downgrade(down, game);
                Rewrite(down, $"format {fmt} -> {game} so this game version can read the records ({Games(down, game)} standard games)");
            }
            else Log($"{rel}: format {fmt} on a game that writes {game}: no known conversion, copy kept only");
            return;
        }
        if (keep == null) { if (curGames > 0) SaveKeep(cur, "first copy"); return; }

        // 2. Same save, and it has not gone back in time (an older cloud copy has less playtime: leave that alone).
        if (Num(cur["total_playtime"]) < Num(keep["total_playtime"])) { Log($"{rel}: older than the kept copy (less playtime); left alone"); return; }
        JsonObject merged = (JsonObject)cur.DeepClone();
        var notes = new List<string>();
        // a record that went DOWN was dropped by another game version, which then counted from zero: true record = copy + file
        foreach (string bucket in BucketNames(keep, keepFmt))
        {
            if (fmt < Split && bucket != "standard_stats") continue;                   // a flat file holds the standard record only
            long had = Games(keep, keepFmt, bucket), has = Games(merged, fmt, bucket);
            if (has >= had) continue;
            AddBucket(merged, fmt, keep, keepFmt, bucket);
            notes.Add($"{bucket} {has} -> {Games(merged, fmt, bucket)}");
        }
        // back on a version that can hold everything the copy has: put back what the older version could not write
        if (fmt < keepFmt && keepFmt <= game && Overlay(merged, fmt, keep)) notes.Add("fields of the newer format");
        if (notes.Count > 0) Rewrite(merged, "restored " + string.Join(", ", notes));

        // 3. Refresh the copy once the file is at least as rich as it.
        if (fmt >= keepFmt && Games(merged, fmt) >= keepGames && merged.ToJsonString() != keep.ToJsonString()) SaveKeep(merged, "latest good state");
    }

    // ---- format 27 -> 24..26 -------------------------------------------------------------------------------------
    static void Downgrade(JsonObject save, int target)
    {
        if (target < Split && save["character_stats"] is JsonArray chars)
            foreach (JsonNode? n in chars)
            {
                if (n is not JsonObject ch) continue;
                JsonObject? std = ch["standard_stats"] as JsonObject;
                foreach (string key in ch.Select(p => p.Key).ToList()) if (IsBucket(ch[key])) ch.Remove(key);
                foreach (string p in Flat) if (std?[p] != null) ch[p] = std[p]!.DeepClone();
                if (target < 26) ch.Remove("highest_ascension_won");
            }
        if (target < 25) ReplaceIds(save, Renames25.ToDictionary(p => p.Value, p => p.Key));
        save["schema_version"] = target;
    }

    // ---- put back what a file written by an older version lacks -----------------------------------------------------
    static JsonObject? Bucket(JsonObject ch, int fmt, string name, bool create = false)
    {
        if (fmt < Split) return name == "standard_stats" ? ch : null;
        if (ch[name] is JsonObject b) return b;
        if (!create) return null;
        b = new JsonObject(); ch[name] = b; return b;
    }

    static IEnumerable<string> BucketNames(JsonObject save, int fmt)
    {
        if (fmt < Split) return new[] { "standard_stats" };
        return (save["character_stats"] as JsonArray ?? new JsonArray()).OfType<JsonObject>().SelectMany(c => c.Where(p => IsBucket(p.Value)).Select(p => p.Key)).Distinct().ToList();
    }

    static void AddBucket(JsonObject cur, int fmt, JsonObject keep, int keepFmt, string name)
    {
        if (cur["character_stats"] is not JsonArray chars) cur["character_stats"] = chars = new JsonArray();
        var byId = chars.OfType<JsonObject>().Where(c => Str(c["id"]) != "").ToDictionary(c => Str(c["id"]));
        foreach (JsonObject kc in (keep["character_stats"] as JsonArray ?? new JsonArray()).OfType<JsonObject>())
        {
            JsonObject? older = Bucket(kc, keepFmt, name);
            if (older == null || Num(older["total_wins"]) + Num(older["total_losses"]) == 0) continue;
            if (!byId.TryGetValue(Str(kc["id"]), out JsonObject? ch))
            {
                ch = new JsonObject { ["id"] = Str(kc["id"]) };
                foreach (var p in kc) if (p.Key != "id" && !IsBucket(p.Value) && !(keepFmt < Split && Flat.Contains(p.Key))) ch[p.Key] = p.Value?.DeepClone();
                chars.Add(ch); byId[Str(kc["id"])] = ch;
            }
            AddStats(Bucket(ch, fmt, name, true)!, older);
        }
    }

    /// <summary>Copies keys the file lacks (the game leaves unknown keys alone while it upgrades a file). True if anything was added.</summary>
    static bool Overlay(JsonObject cur, int fmt, JsonObject keep)
    {
        bool changed = false;
        foreach (var p in keep) if (!cur.ContainsKey(p.Key)) { cur[p.Key] = p.Value?.DeepClone(); changed = true; }
        var byId = (cur["character_stats"] as JsonArray ?? new JsonArray()).OfType<JsonObject>().Where(c => Str(c["id"]) != "").ToDictionary(c => Str(c["id"]));
        foreach (JsonObject kc in (keep["character_stats"] as JsonArray ?? new JsonArray()).OfType<JsonObject>())
        {
            if (!byId.TryGetValue(Str(kc["id"]), out JsonObject? ch)) continue;
            foreach (var p in kc)
            {
                if (ch.ContainsKey(p.Key)) continue;
                if (p.Key == "standard_stats" && fmt < Split) continue;          // the flat fields are the standard record
                if (Flat.Contains(p.Key) && fmt >= Split) continue;
                ch[p.Key] = p.Value?.DeepClone(); changed = true;
            }
        }
        return changed;
    }

    /// <summary>target = records since the drop, older = records before it.</summary>
    static void AddStats(JsonObject target, JsonObject older)
    {
        long w = Num(target["total_wins"]), l = Num(target["total_losses"]);
        long streak = l > 0 ? Num(target["current_streak"]) : Num(older["current_streak"]) + Num(target["current_streak"]);
        target["total_wins"] = w + Num(older["total_wins"]);
        target["total_losses"] = l + Num(older["total_losses"]);
        target["current_streak"] = streak;
        target["best_win_streak"] = Math.Max(Math.Max(Num(target["best_win_streak"]), Num(older["best_win_streak"])), streak);
        long a = Num(target["fastest_win_time"], -1), b = Num(older["fastest_win_time"], -1);
        target["fastest_win_time"] = a > 0 && b > 0 ? Math.Min(a, b) : Math.Max(a, b);
        var badges = new JsonArray();
        var seen = new HashSet<string>();
        foreach (JsonNode? n in (older["badges"] as JsonArray ?? new JsonArray()).Concat(target["badges"] as JsonArray ?? new JsonArray()))
            if (n != null && seen.Add(n.ToJsonString())) badges.Add(n.DeepClone());
        target["badges"] = badges;
    }

    // ---- helpers ---------------------------------------------------------------------------------------------------
    static bool IsBucket(JsonNode? n) => n is JsonObject o && o.ContainsKey("total_wins");

    public static long Games(JsonObject save, int fmt, string? only = null)
    {
        long sum = 0;
        foreach (JsonObject ch in (save["character_stats"] as JsonArray ?? new JsonArray()).OfType<JsonObject>())
        {
            if (fmt < Split) { if (only is null or "standard_stats") sum += Num(ch["total_wins"]) + Num(ch["total_losses"]); }
            else foreach (var p in ch) if (p.Value is JsonObject b && IsBucket(b) && (only == null || p.Key == only)) sum += Num(b["total_wins"]) + Num(b["total_losses"]);
        }
        return sum;
    }

    static void ReplaceIds(JsonNode? node, Dictionary<string, string> map)
    {
        if (node is JsonObject o)
            foreach (string k in o.Select(p => p.Key).ToList())
            {
                if (o[k] is JsonValue v && v.TryGetValue(out string? s) && map.TryGetValue(s, out string? to)) o[k] = to; else ReplaceIds(o[k], map);
            }
        else if (node is JsonArray a)
            for (int i = 0; i < a.Count; i++)
            {
                if (a[i] is JsonValue v && v.TryGetValue(out string? s) && map.TryGetValue(s, out string? to)) a[i] = to; else ReplaceIds(a[i], map);
            }
    }

    static long Num(JsonNode? n, long fallback = 0)
    {
        if (n is not JsonValue v) return fallback;
        if (v.TryGetValue(out long l)) return l;
        if (v.TryGetValue(out double d)) return (long)d;
        return fallback;
    }
    static int Int(JsonNode? n) => (int)Num(n);
    static string Str(JsonNode? n) => n is JsonValue v && v.TryGetValue(out string? s) ? s ?? "" : "";

    static void WriteWhole(string path, string text)
    {
        string tmp = path + ".vsk-tmp";
        File.WriteAllText(tmp, text, new UTF8Encoding(false));
        File.Move(tmp, path, true);
    }
}
