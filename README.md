# UnShadow Play

Saves the last 30 seconds of your game when you press F10.

## [Download for Windows](https://github.com/xChaleur/unshadow-play/releases/latest/download/UnShadowPlay-win-Setup.exe)

1. Open the file you downloaded. It installs by itself, no questions.
2. Windows may say it protected your PC, because the app isn't signed. If you trust who sent you here, choose **More info**, then **Run anyway**.
3. The first start downloads the recorder. Wait until the bottom left says **Ready**.
4. Play something and press **F10** after a good moment. A popup at the top right says when it's saved.

It starts with Windows and tells you when there is a new version. You can change both in Settings, or let it install updates by itself.

## Good to know

- Replays go to `Videos\UnShadow Play`, with a folder for each game.
- It records your main screen and keeps the last 30 seconds in memory. Nothing is saved until you press the hotkey.
- Closing the window leaves it running by the clock. To quit, right-click its icon there.
- No popup in your game? Set the game to borderless windowed.
- F10 does nothing in one game? That game probably runs as admin. A Stream Deck button still works: add **System > Open** and pick `%LocalAppData%\UnShadowPlay\current\Save Replay.exe`.
- Already use Segra? Quit it first. Both apps share the same settings and library.

## About

UnShadow Play is a modified version of [Segra](https://github.com/Segergren/Segra), changed in December 2026. It is free software under the [GPLv2 license](LICENSE.GPL2). It isn't made by or connected to NVIDIA or the makers of Segra.
