// Hooks the moment right before the game reads progress (after its Steam Cloud download), on any game version.
// Game types are found by name at run time, so one build loads on the stable and beta branches alike.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using HarmonyLib;

namespace VersionSaveKeeper;

[HarmonyPatch]
public static class BeforeProgressLoad
{
    static DateTime _last = DateTime.MinValue;

    static IEnumerable<MethodBase> TargetMethods()
    {
        var found = new List<MethodBase>();
        foreach (var (type, method) in new[] { ("MegaCrit.Sts2.Core.Saves.SaveManager", "InitProgressData"),
                                               ("MegaCrit.Sts2.Core.Saves.Managers.ProgressSaveManager", "LoadProgress") })
        {
            MethodInfo? m = AccessTools.TypeByName(type)?.GetMethods(AccessTools.all).FirstOrDefault(x => x.Name == method && !x.IsAbstract && !x.IsGenericMethodDefinition);
            if (m != null) found.Add(m);
        }
        if (found.Count == 0) { Console.WriteLine("[VersionSaveKeeper] no progress-load method found in this game version; doing nothing"); found.Add(AccessTools.Method(typeof(BeforeProgressLoad), nameof(Nothing))); }
        return found;
    }

    static void Nothing() { }

    static void Prefix()
    {
        try
        {
            if ((DateTime.UtcNow - _last).TotalSeconds < 2) return;      // both hooks fire for one load
            _last = DateTime.UtcNow;
            int format = GameProgressFormat();
            if (format <= 0) { Console.WriteLine("[VersionSaveKeeper] could not tell this game's progress format; doing nothing"); return; }
            Keeper.Log = s => Console.WriteLine("[VersionSaveKeeper] " + s);
            Keeper.RunAll(Keeper.DefaultRoot(), format);
        }
        catch (Exception e) { Console.WriteLine("[VersionSaveKeeper] " + e); }
    }

    /// <summary>The highest "to" among the game's own progress migrations = the format this game writes.</summary>
    static int GameProgressFormat()
    {
        Assembly? game = AccessTools.TypeByName("MegaCrit.Sts2.Core.Saves.SaveManager")?.Assembly;
        if (game == null) return 0;
        Type[] types;
        try { types = game.GetTypes(); } catch (ReflectionTypeLoadException e) { types = e.Types.Where(t => t != null).ToArray()!; }
        int max = 0;
        foreach (Type t in types)
            foreach (CustomAttributeData a in t.GetCustomAttributesData())
            {
                if (a.AttributeType.Name != "MigrationAttribute" || a.ConstructorArguments.Count < 3) continue;
                if ((a.ConstructorArguments[0].Value as Type)?.Name != "SerializableProgress") continue;
                if (a.ConstructorArguments[2].Value is int to && to > max) max = to;
            }
        return max;
    }
}
