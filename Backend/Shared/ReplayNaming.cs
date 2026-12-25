using System.Globalization;
using System.Text.RegularExpressions;

namespace Segra.Backend.Shared
{
    /// <summary>
    /// Replays are named "Game yyyy-MM-dd HH-mm-ss.mp4". Other apps' videos can sit in the same folder, so only names matching this exact pattern
    /// are ever treated as Segra replays.
    /// </summary>
    public static partial class ReplayNaming
    {
        private const string ObsDateFormat = "%CCYY-%MM-%DD %hh-%mm-%ss";
        private const string DateFormat = "yyyy-MM-dd HH-mm-ss";
        private const int MaxNameLength = 150;

        /// <summary>The style used unless the user picks another one. Matches what crash recovery looks for.</summary>
        public const string DefaultTemplate = "{game} {date} {time}";

        /// <summary>
        /// The file name (without extension) for a replay in the user's own style. Keep in step with
        /// Frontend/src/Utils/ReplayNames.ts, which draws the preview.
        /// </summary>
        public static string FormatName(string? template, string sanitizedGame, DateTime time)
        {
            if (string.IsNullOrWhiteSpace(template)) template = DefaultTemplate;

            var c = CultureInfo.InvariantCulture;
            // The game goes in last, so a game with braces in its name isn't read as a placeholder
            string name = Clean(template
                .Replace("{date}", time.ToString("yyyy-MM-dd", c), StringComparison.OrdinalIgnoreCase)
                .Replace("{time}", time.ToString("HH-mm-ss", c), StringComparison.OrdinalIgnoreCase)
                .Replace("{longdate}", time.ToString("MMM d yyyy", c), StringComparison.OrdinalIgnoreCase)
                .Replace("{time12}", time.ToString("h-mm tt", c), StringComparison.OrdinalIgnoreCase)
                .Replace("{game}", sanitizedGame, StringComparison.OrdinalIgnoreCase));

            return name.Length > 0 ? name : GetFileName(sanitizedGame, time);
        }

        /// <summary>The name with " (2)", " (3)" and so on added when the folder already has one, since OBS would overwrite it.</summary>
        public static string MakeUnique(string folder, string name)
        {
            string result = name;
            for (int i = 2; File.Exists(Path.Combine(folder, result + ".mp4")); i++)
                result = $"{name} ({i})";
            return result;
        }

        // '%' would be read by OBS as a date token, and Windows drops dots and spaces at the end
        private static string Clean(string name)
        {
            var chars = name.Select(ch => ch < ' ' || "\\/:*?\"<>|%".Contains(ch) ? '_' : ch).ToArray();
            string cleaned = string.Join(' ', new string(chars).Split(' ', StringSplitOptions.RemoveEmptyEntries));
            if (cleaned.Length > MaxNameLength) cleaned = cleaned[..MaxNameLength];
            return cleaned.Trim('.', ' ');
        }

        [GeneratedRegex(@"^(?<game>.+) (?<date>\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2})( \(\d+\))?\.mp4$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
        private static partial Regex ReplayFileRegex();

        /// <summary>
        /// The OBS filename format. The game must already be safe for file names; '%' is replaced
        /// because OBS would read it as a date token.
        /// </summary>
        public static string GetObsFormat(string sanitizedGame) => $"{sanitizedGame.Replace('%', '_')} {ObsDateFormat}";

        /// <summary>The file name (without extension) for a replay of a game at a given time.</summary>
        public static string GetFileName(string sanitizedGame, DateTime time) =>
            $"{sanitizedGame.Replace('%', '_')} {time.ToString(DateFormat, CultureInfo.InvariantCulture)}";

        /// <summary>The game part of a replay's file name, or null when it isn't named like a replay.</summary>
        public static string? GetGame(string fileName)
        {
            Match match = ReplayFileRegex().Match(fileName);
            return match.Success ? match.Groups["game"].Value : null;
        }

        /// <summary>The date in a replay's file name, or null when it isn't named like a replay.</summary>
        public static DateTime? GetDate(string fileName)
        {
            Match match = ReplayFileRegex().Match(fileName);
            return match.Success && DateTime.TryParseExact(match.Groups["date"].Value, DateFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime date)
                ? date
                : null;
        }

        /// <summary>True when the file sits directly in the folder, not in a subfolder.</summary>
        public static bool IsDirectlyIn(string folder, string? filePath)
        {
            if (string.IsNullOrWhiteSpace(folder) || string.IsNullOrWhiteSpace(filePath))
                return false;

            string normalized = PathUtils.Normalize(filePath);
            int slash = normalized.LastIndexOf('/');
            return slash > 0 && string.Equals(normalized[..slash], PathUtils.Normalize(folder).TrimEnd('/'), StringComparison.OrdinalIgnoreCase);
        }
    }
}
