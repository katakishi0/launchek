using System.Windows;
using System.Windows.Threading;

namespace VKxd.Launcher;

public partial class App : Application
{
    private void Application_Startup(object sender, StartupEventArgs e)
    {
        AppDomain.CurrentDomain.UnhandledException += CurrentDomain_UnhandledException;
        TaskScheduler.UnobservedTaskException += TaskScheduler_UnobservedTaskException;
        StartupDiagnostics.Write($"Startup requested. OS={Environment.OSVersion}; Runtime={Environment.Version}; Process={Environment.ProcessPath ?? "unknown"}");

        try
        {
            var window = new MainWindow();
            MainWindow = window;
            window.Show();
            StartupDiagnostics.Write("Main window shown.");
        }
        catch (Exception ex)
        {
            StartupDiagnostics.ShowStartupFailure(ex);
            Shutdown(-1);
        }
    }

    private void Application_DispatcherUnhandledException(object sender, DispatcherUnhandledExceptionEventArgs e)
    {
        StartupDiagnostics.ShowUnhandledFailure("Unhandled WPF dispatcher exception.", e.Exception);
        e.Handled = true;
    }

    private void Application_Exit(object sender, ExitEventArgs e) =>
        StartupDiagnostics.Write($"Application exited with code {e.ApplicationExitCode}.");

    private static void CurrentDomain_UnhandledException(object sender, UnhandledExceptionEventArgs e)
    {
        var exception = e.ExceptionObject as Exception;
        StartupDiagnostics.Write($"Unhandled AppDomain exception; terminating={e.IsTerminating}.", exception);
    }

    private static void TaskScheduler_UnobservedTaskException(object? sender, UnobservedTaskExceptionEventArgs e)
    {
        StartupDiagnostics.Write("Unobserved task exception.", e.Exception);
        e.SetObserved();
    }
}
