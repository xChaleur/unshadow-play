#if WINDOWS
using Serilog;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Segra.Backend.Windows.Display
{
    /// <summary>
    /// A small card at the top right of the screen being played on. It never takes focus, lets clicks
    /// through and is hidden from screen capture, so it doesn't end up in the next replay.
    /// </summary>
    internal static class ReplayPopup
    {
        private static readonly object _lock = new();
        private static PopupForm? _form;

        public static void Saved(string game) => Show("Replay saved", game, true);

        public static void Failed(string reason) => Show("Replay not saved", reason, false);

        private static void Show(string title, string text, bool success)
        {
            try
            {
                // Read here, since the window in front can change before the popup thread gets to it
                IntPtr target = GetForegroundWindow();
                PopupForm form = GetForm();
                form.BeginInvoke(new Action(() => form.Display(title, text, success, target)));
            }
            catch (Exception ex)
            {
                // A popup must never get in the way of saving a replay
                Log.Warning($"Could not show the replay popup: {ex.Message}");
            }
        }

        // The popup has its own thread, so a busy main window can't delay it
        private static PopupForm GetForm()
        {
            lock (_lock)
            {
                if (_form is { IsDisposed: false }) return _form;

                using var ready = new ManualResetEventSlim();
                PopupForm? created = null;
                var thread = new Thread(() =>
                {
                    try
                    {
                        created = new PopupForm();
                        _ = created.Handle; // creates the window without showing it
                    }
                    catch (Exception ex)
                    {
                        created = null;
                        Log.Warning($"Could not create the replay popup: {ex.Message}");
                    }
                    finally
                    {
                        ready.Set();
                    }

                    if (created != null) Application.Run();
                })
                {
                    IsBackground = true,
                    Name = "ReplayPopup"
                };
                thread.SetApartmentState(ApartmentState.STA);
                thread.Start();
                ready.Wait();

                _form = created ?? throw new InvalidOperationException("The popup window could not be created");
                return _form;
            }
        }

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        internal sealed class PopupForm : Form
        {
            private const int CardWidth = 300;
            private const int CardHeight = 72;
            private const int EdgeMargin = 24;
            private const double FadeStep = 0.12;
            private const int SuccessMs = 2500;
            private const int FailureMs = 6000;

            private readonly System.Windows.Forms.Timer _timer = new() { Interval = 15 };
            private string _title = "";
            private string _text = "";
            private bool _success = true;
            private float _scale = 1f;
            private long _hideAt;

            public PopupForm()
            {
                FormBorderStyle = FormBorderStyle.None;
                StartPosition = FormStartPosition.Manual;
                ShowInTaskbar = false;
                AutoScaleMode = AutoScaleMode.None;
                DoubleBuffered = true;
                BackColor = PopupCard.Background;
                Opacity = 0;
                _timer.Tick += (_, _) => Animate();
            }

            protected override bool ShowWithoutActivation => true;

            protected override CreateParams CreateParams
            {
                get
                {
                    var cp = base.CreateParams;
                    // TOPMOST, TRANSPARENT (clicks go through), TOOLWINDOW (not in Alt+Tab), LAYERED (fading), NOACTIVATE
                    cp.ExStyle |= 0x8 | 0x20 | 0x80 | 0x80000 | 0x08000000;
                    return cp;
                }
            }

            protected override void OnHandleCreated(EventArgs e)
            {
                base.OnHandleCreated(e);

                // WDA_EXCLUDEFROMCAPTURE keeps it out of recordings
                if (!SetWindowDisplayAffinity(Handle, 0x11))
                    Log.Warning("The replay popup could not be hidden from recordings");

                // Rounded corners on Windows 11, ignored on Windows 10
                int round = 2;
                _ = DwmSetWindowAttribute(Handle, 33, ref round, sizeof(int));
            }

            protected override void WndProc(ref Message m)
            {
                // Size and position are worked out per screen in Display, so skip the automatic resize (WM_DPICHANGED)
                if (m.Msg == 0x02E0) return;
                base.WndProc(ref m);
            }

            public void Display(string title, string text, bool success, IntPtr target)
            {
                _title = title;
                _text = text;
                _success = success;

                Rectangle screen = (target == IntPtr.Zero ? Screen.PrimaryScreen! : Screen.FromHandle(target)).Bounds;
                _scale = GetScale(screen);
                int width = (int)(CardWidth * _scale);
                int height = (int)(CardHeight * _scale);
                int margin = (int)(EdgeMargin * _scale);
                var bounds = new Rectangle(screen.Right - width - margin, screen.Top + margin, width, height);

                Bounds = bounds;
                if (!Visible) Show();
                // Again on top, since a game can have been placed above it. NOACTIVATE.
                SetWindowPos(Handle, new IntPtr(-1), bounds.X, bounds.Y, bounds.Width, bounds.Height, 0x10);
                Invalidate();

                _hideAt = Environment.TickCount64 + (success ? SuccessMs : FailureMs);
                _timer.Start();
            }

            private void Animate()
            {
                if (Environment.TickCount64 < _hideAt)
                {
                    if (Opacity < 1) Opacity = Math.Min(1, Opacity + FadeStep);
                    return;
                }

                Opacity = Math.Max(0, Opacity - FadeStep);
                if (Opacity <= 0)
                {
                    _timer.Stop();
                    Hide();
                }
            }

            protected override void OnPaint(PaintEventArgs e) =>
                PopupCard.Draw(e.Graphics, ClientSize, _scale, _title, _text, _success);

            private static float GetScale(Rectangle screen)
            {
                var center = new Point { X = screen.X + screen.Width / 2, Y = screen.Y + screen.Height / 2 };
                IntPtr monitor = MonitorFromPoint(center, 2);
                return GetDpiForMonitor(monitor, 0, out uint dpi, out _) == 0 && dpi > 0 ? dpi / 96f : 1f;
            }

            [DllImport("user32.dll")]
            private static extern bool SetWindowDisplayAffinity(IntPtr hWnd, uint affinity);

            [DllImport("user32.dll")]
            private static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

            [DllImport("user32.dll")]
            private static extern IntPtr MonitorFromPoint(Point point, uint flags);

            [DllImport("shcore.dll")]
            private static extern int GetDpiForMonitor(IntPtr monitor, int type, out uint dpiX, out uint dpiY);

            [DllImport("dwmapi.dll")]
            private static extern int DwmSetWindowAttribute(IntPtr hWnd, int attribute, ref int value, int size);
        }
    }

    /// <summary>Draws the popup's contents. Change the look here.</summary>
    internal static class PopupCard
    {
        public static readonly Color Background = Color.FromArgb(24, 24, 27);
        private static readonly Color TitleColor = Color.FromArgb(250, 250, 250);
        private static readonly Color TextColor = Color.FromArgb(170, 170, 180);
        private static readonly Color SuccessColor = Color.FromArgb(74, 222, 128);
        private static readonly Color FailureColor = Color.FromArgb(248, 113, 113);

        public static void Draw(Graphics g, Size size, float scale, string title, string text, bool success)
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.Clear(Background);

            Color accent = success ? SuccessColor : FailureColor;
            float circle = 32 * scale;
            float left = 18 * scale;
            float top = (size.Height - circle) / 2;

            using (var fill = new SolidBrush(Color.FromArgb(45, accent)))
                g.FillEllipse(fill, left, top, circle, circle);

            using (var pen = new Pen(accent, 2.6f * scale) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
            {
                PointF At(float x, float y) => new(left + x * scale, top + y * scale);
                if (success)
                {
                    g.DrawLines(pen, new[] { At(10, 16.5f), At(14.5f, 21), At(22.5f, 12) });
                }
                else
                {
                    g.DrawLine(pen, At(11, 11), At(21, 21));
                    g.DrawLine(pen, At(21, 11), At(11, 21));
                }
            }

            float textLeft = left + circle + 14 * scale;
            float textWidth = size.Width - textLeft - 14 * scale;
            using var titleFont = new Font("Segoe UI", 15 * scale, FontStyle.Bold, GraphicsUnit.Pixel);
            using var textFont = new Font("Segoe UI", 13 * scale, FontStyle.Regular, GraphicsUnit.Pixel);
            using var titleBrush = new SolidBrush(TitleColor);
            using var textBrush = new SolidBrush(TextColor);
            using var format = new StringFormat(StringFormatFlags.NoWrap) { Trimming = StringTrimming.EllipsisCharacter };
            g.DrawString(title, titleFont, titleBrush, new RectangleF(textLeft, 15 * scale, textWidth, 22 * scale), format);
            g.DrawString(text, textFont, textBrush, new RectangleF(textLeft, 37 * scale, textWidth, 20 * scale), format);
        }
    }
}
#endif
