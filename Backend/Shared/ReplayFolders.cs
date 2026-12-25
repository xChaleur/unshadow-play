namespace Segra.Backend.Shared
{
    /// <summary>
    /// Picks the game folder a replay is saved in. Folders already in the recording folder (such as
    /// the ones NVIDIA made) are reused even when they are spelled a little differently.
    /// </summary>
    public static class ReplayFolders
    {
        // Segra's name for a game -> the folder to use. Add a line here when a game ends up in the wrong folder.
        private static readonly Dictionary<string, string> Aliases = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Overwatch"] = "Overwatch 2",
            ["Manual Recording"] = "Desktop",
        };

        private static readonly string[] TypeFolders =
            [FolderNames.Sessions, FolderNames.Buffers, FolderNames.Clips, FolderNames.Highlights, FolderNames.Webcam];

        /// <summary>The full path of the folder for a game. It may not exist yet.</summary>
        public static string GetFolder(string contentFolder, string gameName, string sanitizedGame)
        {
            var existing = GetGameFolders(contentFolder).Select(f => Path.GetFileName(f)!).ToList();
            return PathUtils.Combine(contentFolder, PickFolder(existing, gameName, sanitizedGame));
        }

        public static string PickFolder(IReadOnlyCollection<string> existing, string gameName, string sanitizedGame)
        {
            if (Aliases.TryGetValue(gameName, out string? alias))
            {
                string? aliasFolder = existing.FirstOrDefault(f => string.Equals(f, alias, StringComparison.OrdinalIgnoreCase));
                if (aliasFolder != null) return aliasFolder;
                if (gameName == "Manual Recording") return alias;
            }

            string? match = existing.FirstOrDefault(f => string.Equals(f, sanitizedGame, StringComparison.OrdinalIgnoreCase));
            if (match != null) return match;

            // "Batman: Arkham Knight" and "Batman  Arkham Knight"
            string key = Simplify(gameName);
            match = key.Length == 0 ? null : existing.FirstOrDefault(f => Simplify(f) == key);
            if (match != null) return match;

            // "The Witcher 3: Wild Hunt" and "The Witcher 3". Only when the part before the colon ends in a
            // number, so "Dying Light: The Beast" never lands in the folder of plain "Dying Light".
            int colon = gameName.IndexOf(':');
            if (colon > 0 && char.IsDigit(gameName[..colon].TrimEnd().LastOrDefault()))
            {
                string shortKey = Simplify(gameName[..colon]);
                match = existing.FirstOrDefault(f => Simplify(f) == shortKey);
                if (match != null) return match;
            }

            // A type folder's name would mix replays into Segra's own folders
            return TypeFolders.Contains(sanitizedGame, StringComparer.OrdinalIgnoreCase) ? sanitizedGame + " (game)" : sanitizedGame;
        }

        /// <summary>The folders directly in the recording folder, without the ones Segra keeps other videos in.</summary>
        public static List<string> GetGameFolders(string contentFolder)
        {
            if (string.IsNullOrWhiteSpace(contentFolder) || !Directory.Exists(contentFolder))
                return [];

            return Directory.GetDirectories(contentFolder, "*", new EnumerationOptions { IgnoreInaccessible = true })
                .Where(f => !TypeFolders.Contains(Path.GetFileName(f), StringComparer.OrdinalIgnoreCase))
                .ToList();
        }

        /// <summary>True for a path directly in the recording folder or in one of its game folders.</summary>
        public static bool IsReplayLocation(string contentFolder, string? filePath)
        {
            if (string.IsNullOrWhiteSpace(filePath)) return false;
            if (ReplayNaming.IsDirectlyIn(contentFolder, filePath)) return true;

            string normalized = PathUtils.Normalize(filePath);
            int slash = normalized.LastIndexOf('/');
            if (slash <= 0) return false;

            string folder = normalized[..slash];
            return ReplayNaming.IsDirectlyIn(contentFolder, folder)
                && !TypeFolders.Contains(folder[(folder.LastIndexOf('/') + 1)..], StringComparer.OrdinalIgnoreCase);
        }

        // Replays from before this date can't be ours, since Segra didn't save into game folders yet
        private static readonly DateTime FirstReplayDate = new(2026, 12, 25);

        /// <summary>
        /// True when a replay-named file is one Segra saved: recent enough, and in the folder Segra picks for that game.
        /// </summary>
        public static bool IsSegraReplay(string contentFolder, string filePath, string game)
        {
            if (ReplayNaming.GetDate(Path.GetFileName(filePath)) is not { } date || date < FirstReplayDate)
                return false;

            string folder = PathUtils.Normalize(Path.GetDirectoryName(filePath) ?? string.Empty);
            return string.Equals(folder, GetFolder(contentFolder, game, game), StringComparison.OrdinalIgnoreCase);
        }

        private static string Simplify(string name) =>
            new(name.Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());
    }
}
