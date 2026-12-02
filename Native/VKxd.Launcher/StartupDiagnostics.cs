using System.IO;
using System.Text;
using System.Windows;

namespace VKxd.Launcher;

internal static class StartupDiagnostics
{
    private const long MaximumLogBytes = 1024 * 1024;
    private static readonly object Sync = new();

    public static string LogFilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "VKxd", "Launcher", "logs", "launcher.log");

    public static void Write(string message, Exception? exception = null)
    {
        try
        {
            lock (Sync)
            {
                var path = LogFilePath;
                var directory = Path.GetDirectoryName(path)!;
                Directory.CreateDirectory(directory);
                if (File.Exists(path) && new FileInfo(path).Length >= MaximumLogBytes)
                {
                    var previous = path + ".1";
                    if (File.Exists(previous)) File.Delete(previous);
                    File.Move(path, previous);
                }

                var entry = new StringBuilder()
                    .Append(DateTimeOffset.Now.ToString("O"))
                    .Append(" [").Append(Environment.CurrentManagedThreadId).Append("] ")
                    .AppendLine(message);
                if (exception is not null) entry.AppendLine(exception.ToString());
                File.AppendAllText(path, entry.ToString(), Encoding.UTF8);
            }
        }
        catch
        {
            // Diagnostics must never cause or mask an application failure.
        }
    }

    public static void ShowStartupFailure(Exception exception)
    {
        Write("Application startup failed.", exception);
        MessageBox.Show(
            $"O VKxd Launcher não conseguiu iniciar.\n\nDetalhes: {exception.Message}\n\nO diagnóstico foi gravado em:\n{LogFilePath}",
            "Falha ao iniciar VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Error);
    }

    public static void ShowUnhandledFailure(string message, Exception exception)
    {
        Write(message, exception);
        MessageBox.Show(
            $"Ocorreu um erro inesperado no VKxd Launcher.\n\nDetalhes: {exception.Message}\n\nO diagnóstico foi gravado em:\n{LogFilePath}",
            "Erro inesperado — VKxd Launcher", MessageBoxButton.OK, MessageBoxImage.Error);
    }
}
