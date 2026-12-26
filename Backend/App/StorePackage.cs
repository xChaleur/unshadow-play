#if WINDOWS
using System.Runtime.InteropServices;
using Serilog;
using global::Windows.ApplicationModel;
using global::Windows.ApplicationModel.Activation;
#endif

namespace Segra.Backend.App
{
    /// <summary>
    /// The Microsoft Store copy. It is installed as a package, so its folder is read-only, the Store
    /// updates it, and starting with Windows goes through a startup task instead of a shortcut.
    /// </summary>
    internal static class StorePackage
    {
#if WINDOWS
        // Same as TaskId in store/AppxManifest.xml
        private const string StartupTaskId = "UnShadowPlayStartup";
        private const int AppModelErrorNoPackage = 15700;

        public static readonly bool IsPackaged = DetectPackage();

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
        private static extern int GetCurrentPackageFullName(ref int length, char[]? name);

        private static bool DetectPackage()
        {
            int length = 0;
            return GetCurrentPackageFullName(ref length, null) != AppModelErrorNoPackage;
        }

        public static void SetStartupStatus(bool enable)
        {
            try
            {
                Task.Run(async () =>
                {
                    StartupTask task = await StartupTask.GetAsync(StartupTaskId);
                    if (!enable)
                    {
                        task.Disable();
                        Log.Information("Turned off the startup task");
                        return;
                    }

                    // Stays off when the user turned it off in Task Manager or Windows Settings
                    StartupTaskState state = await task.RequestEnableAsync();
                    Log.Information($"Startup task: {state}");
                }).Wait(TimeSpan.FromSeconds(5));
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Could not change the startup task");
            }
        }

        public static bool GetStartupStatus()
        {
            try
            {
                Task<StartupTaskState> state = Task.Run(async () => (await StartupTask.GetAsync(StartupTaskId)).State);
                return state.Wait(TimeSpan.FromSeconds(5))
                    && state.Result is StartupTaskState.Enabled or StartupTaskState.EnabledByPolicy;
            }
            catch (Exception ex)
            {
                Log.Error(ex, "Could not read the startup task");
                return false;
            }
        }

        // A startup task passes no arguments, so Windows has to be asked how the app was opened
        public static bool WasOpenedByStartupTask()
        {
            try
            {
                return IsPackaged && AppInstance.GetActivatedEventArgs()?.Kind == ActivationKind.StartupTask;
            }
            catch (Exception ex)
            {
                Log.Warning($"Could not tell how the app was opened: {ex.Message}");
                return false;
            }
        }
#else
        public static readonly bool IsPackaged = false;
#endif
    }
}
