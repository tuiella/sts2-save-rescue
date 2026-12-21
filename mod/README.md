# Version Save Keeper
Keeps your win/loss records when you switch between the public beta and the stable version.

Steam Workshop: https://steamcommunity.com/sharedfiles/filedetails/?id=3860541919 · [简体中文](#版本存档守护) · [한국어](#버전-지킴이)

## What goes wrong without it
The v0.115 beta stores wins and losses in a new place in the save file. An older game version does not know that place. If you open your save with it once, it writes your wins, losses and streaks back as 0. Playtime, unlocks and the compendium survive, so it looks like only the record was wiped.

## What this mod does
Right before the game reads your progress, on every launch:
- **Keeps a copy** of your progress while it is healthy.
- **Going down to an older version:** keeps the new-format file aside and hands the game a copy in the format it can read, so your record shows up there too.
- **Coming back up:** puts back everything the older version could not hold, plus the runs you played there.
- **If the record was already dropped** because the other version ran without mods, it adds the kept copy back the next time the mod runs.
It covers every profile, modded and unmodded. Before it changes a file it stores the original (the last 20 are kept).

## Good to know
- It only works while mods are loaded. Subscribe **before** you switch versions. A record lost before the mod ever ran cannot be brought back by it.
- On an older version you see your standard single-player record only. Multiplayer and newer-mode records have no place there; they return when you go back to the beta.
- A run in progress (Continue) is not protected. Finish or abandon it before switching.
- No other mods required. Does not change gameplay, so multiplayer partners do not need it.
- Tested going v0.115.0 → v0.111.1 → v0.115.0.

## Where it keeps things
Copies, originals and a log are in the game's user data folder under **VersionSaveKeeper** (Windows: %APPDATA%\SlayTheSpire2\VersionSaveKeeper). Nothing is sent anywhere.

## Already lost your record?
The free recovery tool rebuilds it from the save files left on your PC: https://sts2-save-rescue.pages.dev/fix

---
# 版本存档守护
在测试版和正式版之间切换时，保住你的胜负记录。

## 不装会怎样
从 v0.115 测试版开始，胜负记录在存档里换了位置。旧版本不认识这个位置，只要用旧版本打开一次存档，胜场、败场和连胜就会被写回 0。游玩时长、解锁和图鉴都还在，所以看起来只有战绩被清空了。

## 这个模组做什么
每次启动游戏、读取进度之前：
- 进度正常时**留一份副本**。
- **切到旧版本时：**把新格式的存档另存起来，再交给游戏一份旧版本能读的格式，所以在旧版本里也能看到战绩。
- **切回新版本时：**把旧版本存不下的内容和你在旧版本打的对局一起还原。
- 如果另一个版本是在没开模组的情况下运行、**战绩已经被清空**，下次模组运行时会把副本里的记录加回来。
原版存档和模组存档的所有档位都会检查。修改文件之前会先保存原文件（保留最近 20 份）。

## 注意事项
- 只有在加载模组时才生效。请在切换版本**之前**订阅。模组从未运行过之前丢失的记录无法找回。
- 在旧版本里只能看到单人标准模式的战绩。多人和新模式的记录在旧版本没有位置，回到测试版后会恢复。
- 不保护进行中的对局（继续游戏）。请先打完或放弃再切换版本。
- 不需要其他前置模组。不影响游戏内容，联机队友不必安装。
- 已测试 v0.115.0 → v0.111.1 → v0.115.0 往返。

## 文件保存位置
副本、原文件和日志都在游戏用户数据目录下的 **VersionSaveKeeper** 文件夹（Windows：%APPDATA%\SlayTheSpire2\VersionSaveKeeper）。不会上传任何数据。

## 战绩已经丢了？
可以用免费的恢复工具，根据电脑里剩下的存档文件重建战绩：https://sts2-save-rescue.pages.dev/fix

---
# 버전 지킴이
베타와 정식 버전을 오갈 때 승패 기록을 지켜 줍니다.

## 왜 날아가나
v0.115 베타부터 승패를 저장하는 자리가 바뀌었습니다. 옛 버전은 그 자리를 몰라서, 한 번만 켜도 승리, 패배, 연승을 0으로 다시 써 버립니다. 플레이 시간과 해금, 도감은 남아서 기록만 지워진 것처럼 보입니다.

## 이 모드가 하는 일
게임을 켤 때마다, 진행도를 읽기 직전에:
- 기록이 멀쩡할 때 **사본을 챙겨 둡니다.**
- **옛 버전으로 내려가면** 새 형식 파일은 따로 보관하고, 옛 버전이 읽을 수 있는 형식으로 바꿔서 넘깁니다. 옛 버전에서도 기록이 보입니다.
- **다시 올라오면** 옛 버전이 담지 못한 것과 거기서 한 판을 합쳐 되돌립니다.
- 모드 없이 다른 버전을 켜서 **이미 날아갔다면**, 다음에 모드가 실행될 때 사본의 기록을 더해 되돌립니다.
모드 켠 쪽과 끈 쪽, 모든 프로필을 살핍니다. 파일을 고치기 전에는 원본을 남깁니다(최근 20개).

## 알아 둘 점
- 모드가 켜져 있을 때만 동작합니다. 버전을 바꾸기 **전에** 구독하세요. 모드가 한 번도 실행되기 전에 날아간 기록은 되살리지 못합니다.
- 옛 버전에서는 혼자 한 일반 모드 기록만 보입니다. 멀티플레이와 새 모드 기록은 베타로 돌아오면 다시 붙습니다.
- 진행 중인 판(이어하기)은 지키지 않습니다. 끝내거나 포기한 뒤 버전을 바꾸세요.
- 다른 모드가 필요 없습니다. 게임 내용을 바꾸지 않아 멀티플레이 상대는 깔지 않아도 됩니다.
- v0.115.0 → v0.111.1 → v0.115.0 왕복으로 시험했습니다.

## 보관 위치
사본과 원본, 기록은 게임 사용자 폴더의 **VersionSaveKeeper**에 있습니다(윈도우: %APPDATA%\SlayTheSpire2\VersionSaveKeeper). 어디로도 보내지 않습니다.

## 이미 날아갔다면
컴퓨터에 남은 저장 파일로 기록을 되살리는 무료 복구 도구가 있습니다: https://sts2-save-rescue.pages.dev/fix

문의: 301studio.games@gmail.com

---
# Building

Needs the .NET SDK (9 or newer) and the game installed. The only reference is the game's own `0Harmony.dll`.

```
dotnet build VersionSaveKeeper.csproj -c Release -o out -p:Sts2Data="<game folder>\data_sts2_windows_x86_64"
```

Put `out/VersionSaveKeeper.dll` and `VersionSaveKeeper.json` in `<game folder>\mods\VersionSaveKeeper\`.

| File | What it is |
|---|---|
| `Keeper.cs` | Everything the mod does to files. Uses no game types, so it also runs outside the game. |
| `Patch.cs` | Runs the keeper right before the game reads its progress, and finds out which save format this game version writes. |
| `test/` | `dotnet run --project test -- <copy of a SlayTheSpire2 folder> <format>` runs the keeper on a copy, as a game of that format (24 = v0.111, 27 = v0.115) would. Use a copy, never the real folder. |
