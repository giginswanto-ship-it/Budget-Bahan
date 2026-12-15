using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace PrintBudgetDesktop
{
    internal static class Program
    {
        private const string AppTitle = "Print Material Budget Info";
        private const string MutexName = "Global\\PrintMaterialBudgetInfo_DesktopApp_v1";

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool createdNew;
            using (var mutex = new Mutex(true, MutexName, out createdNew))
            {
                if (!createdNew)
                {
                    MessageBox.Show(
                        "Aplikasi Print Material Budget Info sudah berjalan.\nPeriksa jendela aplikasi di Taskbar Windows.",
                        AppTitle,
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                    return;
                }

                RunApplication();
            }
        }

        private static void RunApplication()
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            string publicDir = Path.Combine(baseDir, "public");
            string routerScript = Path.Combine(baseDir, "desktop", "router.php");
            string artisanPath = Path.Combine(baseDir, "artisan");

            if (!Directory.Exists(publicDir) || !File.Exists(artisanPath))
            {
                MessageBox.Show(
                    "Folder aplikasi Laravel tidak ditemukan di lokasi:\n" + baseDir +
                    "\n\nPastikan PrintBudgetApp.exe berada di folder utama proyek BAHAN.",
                    AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string phpExe = FindPhpExecutable(baseDir);
            if (string.IsNullOrEmpty(phpExe))
            {
                MessageBox.Show(
                    "PHP tidak ditemukan di komputer ini.\nPastikan PHP 8.2+ terpasang (misalnya C:\\Users\\...\\php\\php.exe, XAMPP, atau Laragon).",
                    AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string browserExe = FindAppBrowser();
            if (string.IsNullOrEmpty(browserExe))
            {
                MessageBox.Show(
                    "Microsoft Edge atau Google Chrome tidak ditemukan untuk menampilkan jendela aplikasi.",
                    AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            SplashForm splash = new SplashForm();
            splash.Show();
            Application.DoEvents();

            Process phpProc = null;
            try
            {
                // 1. Ensure SQLite database exists & migrated if using SQLite
                string sqliteFile = Path.Combine(baseDir, "database", "database.sqlite");
                if (!File.Exists(sqliteFile))
                {
                    splash.SetStatus("Menyiapkan database SQL lokal...");
                    Directory.CreateDirectory(Path.GetDirectoryName(sqliteFile));
                    File.WriteAllBytes(sqliteFile, new byte[0]);
                    RunHiddenCommand(phpExe, "\"" + artisanPath + "\" migrate --seed --force", baseDir);
                }

                // 2. Find an available local TCP port
                int port = FindFreePort(8123);
                string appUrl = "http://127.0.0.1:" + port;

                // 3. Start PHP/Laravel HTTP server cleanly in background (single process, zero console window)
                splash.SetStatus("Menjalankan server Laravel & SQL...");
                string routerArg = File.Exists(routerScript)
                    ? "\"" + routerScript + "\""
                    : "\"" + Path.Combine(baseDir, "vendor", "laravel", "framework", "src", "Illuminate", "Foundation", "resources", "server.php") + "\"";

                var phpInfo = new ProcessStartInfo
                {
                    FileName = phpExe,
                    Arguments = "-S 127.0.0.1:" + port + " -t \"" + publicDir + "\" " + routerArg,
                    WorkingDirectory = baseDir,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };

                phpProc = Process.Start(phpInfo);
                if (phpProc == null)
                {
                    throw new Exception("Gagal menjalankan proses PHP server.");
                }

                // 4. Wait until Laravel HTTP server responds 200 OK
                if (!WaitForServerReady(appUrl, phpProc, 15000))
                {
                    throw new Exception("Server Laravel tidak merespons tepat waktu di " + appUrl);
                }

                splash.SetStatus("Membuka jendela aplikasi...");
                Application.DoEvents();

                // 5. Launch dedicated frameless standalone app window (isolated profile for clean WaitForExit)
                string profileDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "PrintMaterialBudgetInfo",
                    "AppProfile"
                );
                Directory.CreateDirectory(profileDir);

                string browserArgs =
                    "--app=" + appUrl + " " +
                    "--user-data-dir=\"" + profileDir + "\" " +
                    "--window-size=1320,860 " +
                    "--no-first-run " +
                    "--no-default-browser-check " +
                    "--disable-features=msEdgeSidebarV2";

                var browserInfo = new ProcessStartInfo
                {
                    FileName = browserExe,
                    Arguments = browserArgs,
                    WorkingDirectory = baseDir,
                    UseShellExecute = false
                };

                Process browserProc = Process.Start(browserInfo);
                Thread.Sleep(600);
                splash.Close();
                splash.Dispose();
                splash = null;

                // 6. Keep PHP server alive while app window is open; terminate cleanly when closed
                if (browserProc != null)
                {
                    browserProc.WaitForExit();
                }
            }
            catch (Exception ex)
            {
                if (splash != null)
                {
                    splash.Close();
                    splash.Dispose();
                    splash = null;
                }
                MessageBox.Show(
                    "Terjadi kesalahan saat menjalankan aplikasi:\n\n" + ex.Message,
                    AppTitle,
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
            finally
            {
                if (splash != null)
                {
                    try { splash.Close(); splash.Dispose(); } catch { }
                }
                if (phpProc != null)
                {
                    try
                    {
                        if (!phpProc.HasExited)
                        {
                            phpProc.Kill();
                            phpProc.WaitForExit(2000);
                        }
                    }
                    catch { }
                    finally
                    {
                        phpProc.Dispose();
                    }
                }
            }
        }

        private static string FindPhpExecutable(string baseDir)
        {
            string userHome = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            string[] candidates = new[]
            {
                Path.Combine(baseDir, "php", "php.exe"),
                Path.Combine(userHome, "php", "php.exe"),
                @"C:\php\php.exe",
                @"C:\xampp\php\php.exe"
            };

            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }

            // Search PATH for php.exe or php.bat wrapper
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string rawDir in pathEnv.Split(';'))
            {
                string dir = rawDir.Trim().Trim('"');
                if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) continue;

                string exePath = Path.Combine(dir, "php.exe");
                if (File.Exists(exePath)) return exePath;

                string batPath = Path.Combine(dir, "php.bat");
                if (File.Exists(batPath))
                {
                    try
                    {
                        string content = File.ReadAllText(batPath);
                        Match m = Regex.Match(content, "\"([^\"]+php\\.exe)\"", RegexOptions.IgnoreCase);
                        if (m.Success && File.Exists(m.Groups[1].Value))
                        {
                            return m.Groups[1].Value;
                        }
                    }
                    catch { }
                }
            }

            // Check Laragon php folders
            string laragonPhp = @"C:\laragon\bin\php";
            if (Directory.Exists(laragonPhp))
            {
                foreach (string sub in Directory.GetDirectories(laragonPhp))
                {
                    string exePath = Path.Combine(sub, "php.exe");
                    if (File.Exists(exePath)) return exePath;
                }
            }

            return null;
        }

        private static string FindAppBrowser()
        {
            string[] candidates = new[]
            {
                @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                @"C:\Program Files\Google\Chrome\Application\chrome.exe",
                @"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
            };

            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private static int FindFreePort(int preferred)
        {
            if (IsPortFree(preferred)) return preferred;
            TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            int port = ((IPEndPoint)listener.LocalEndpoint).Port;
            listener.Stop();
            return port;
        }

        private static bool IsPortFree(int port)
        {
            try
            {
                TcpListener listener = new TcpListener(IPAddress.Loopback, port);
                listener.Start();
                listener.Stop();
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static bool WaitForServerReady(string url, Process phpProc, int timeoutMs)
        {
            Stopwatch sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < timeoutMs)
            {
                if (phpProc.HasExited) return false;
                try
                {
                    HttpWebRequest req = (HttpWebRequest)WebRequest.Create(url);
                    req.Timeout = 1000;
                    req.Method = "GET";
                    using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                    {
                        if ((int)resp.StatusCode >= 200 && (int)resp.StatusCode < 500)
                        {
                            return true;
                        }
                    }
                }
                catch (WebException wex)
                {
                    if (wex.Response != null)
                    {
                        wex.Response.Dispose();
                        return true;
                    }
                }
                catch { }
                Application.DoEvents();
                Thread.Sleep(150);
            }
            return false;
        }

        private static void RunHiddenCommand(string exe, string args, string workDir)
        {
            var psi = new ProcessStartInfo
            {
                FileName = exe,
                Arguments = args,
                WorkingDirectory = workDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            using (Process p = Process.Start(psi))
            {
                if (p != null) p.WaitForExit(30000);
            }
        }
    }

    internal sealed class SplashForm : Form
    {
        private readonly Label _statusLabel;

        public SplashForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            Size = new Size(410, 155);
            BackColor = Color.White;
            ShowInTaskbar = false;
            TopMost = true;

            Panel border = new Panel
            {
                Dock = DockStyle.Fill,
                Padding = new Padding(1),
                BackColor = Color.FromArgb(203, 213, 225)
            };

            Panel inner = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Color.White
            };

            Panel badge = new Panel
            {
                Size = new Size(56, 56),
                Location = new Point(24, 48),
                BackColor = Color.FromArgb(210, 22, 34)
            };

            Label badgeText = new Label
            {
                Text = "PB",
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 18F, FontStyle.Bold),
                Dock = DockStyle.Fill,
                TextAlign = ContentAlignment.MiddleCenter
            };
            badge.Controls.Add(badgeText);

            Label title = new Label
            {
                Text = "Print Material Budget Info",
                Font = new Font("Segoe UI", 13F, FontStyle.Bold),
                ForeColor = Color.FromArgb(17, 24, 39),
                Location = new Point(94, 46),
                AutoSize = true
            };

            _statusLabel = new Label
            {
                Text = "Memulai aplikasi desktop...",
                Font = new Font("Segoe UI", 9.5F, FontStyle.Regular),
                ForeColor = Color.FromArgb(82, 96, 113),
                Location = new Point(95, 76),
                AutoSize = true
            };

            ProgressBar bar = new ProgressBar
            {
                Style = ProgressBarStyle.Marquee,
                MarqueeAnimationSpeed = 26,
                Location = new Point(95, 102),
                Size = new Size(280, 10)
            };

            inner.Controls.Add(badge);
            inner.Controls.Add(title);
            inner.Controls.Add(_statusLabel);
            inner.Controls.Add(bar);
            border.Controls.Add(inner);
            Controls.Add(border);
        }

        public void SetStatus(string text)
        {
            _statusLabel.Text = text;
            Application.DoEvents();
        }
    }
}
