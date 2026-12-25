namespace Segra.Backend.Games
{
    /// <summary>Remembers which programs had focus recently and when they lost it.</summary>
    public sealed class RecentFocus
    {
        private const int MaxEntries = 20;
        private readonly object _lock = new();
        private readonly List<(string ExePath, DateTime LeftAt)> _left = [];
        private string? _current;

        public void OnFocus(string exePath, DateTime now)
        {
            if (string.IsNullOrEmpty(exePath)) return;

            lock (_lock)
            {
                if (_current != null && !string.Equals(_current, exePath, StringComparison.OrdinalIgnoreCase))
                {
                    _left.Add((_current, now));
                    if (_left.Count > MaxEntries) _left.RemoveAt(0);
                }
                _current = exePath;
            }
        }

        /// <summary>The focused program, then the ones that lost focus within the given time, newest first.</summary>
        public List<string> Candidates(string? focused, TimeSpan within, DateTime now)
        {
            lock (_lock)
            {
                var result = new List<string>();
                if (!string.IsNullOrEmpty(focused)) result.Add(focused);
                // The focus event for the switch may not have arrived yet
                if (!string.IsNullOrEmpty(_current)) result.Add(_current);
                for (int i = _left.Count - 1; i >= 0; i--)
                {
                    if (now - _left[i].LeftAt <= within) result.Add(_left[i].ExePath);
                }
                return result.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            }
        }
    }
}
