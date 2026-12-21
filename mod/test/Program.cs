// usage: test <root> <gameFormat>   runs the keeper on a copy of a save folder
VersionSaveKeeper.Keeper.Log = System.Console.WriteLine;
VersionSaveKeeper.Keeper.RunAll(args[0], int.Parse(args[1]));
