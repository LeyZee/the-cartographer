// Place.cs - what the setup does on the computer, without any window: install, start, update, go back, remove.
//
//   <folder>\The Cartographer.exe   this same program, without its luggage: it starts the map table, and removes everything when asked
//   <folder>\app\                   The Cartographer. An update replaces it whole, and keeps the former one until the new one has started
//   <folder>\runtime\               Node.js and Python, as their authors publish them
//   <folder>\installed.json         where the maps and the settings are
//   <data>\                         the table and the settings. Updates never touch it. The maps themselves are in Documents
//
// It writes in the folders of this person only, so Windows never asks for an administrator, and never in the folders of the game.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace Cartographer
{
    /// <summary>A trouble said in plain words: its key in Words, and what fills it.</summary>
    class Trouble : Exception
    {
        public readonly string Key;
        public readonly object[] Fill;

        public Trouble(string key, params object[] fill) : base(string.Format(Words.In("en", key), fill))
        {
            Key = key;
            Fill = fill;
        }

        public string Said { get { return string.Format(Words.Of(Key), Fill); } }
    }

    class Place
    {
        public const string Name = "The Cartographer", Site = "https://github.com/LeyZee/the-cartographer";
        const string Feed = "https://github.com/LeyZee/the-cartographer/releases/latest/download/";
        public readonly string Dir, Data;
        /// <summary>A trial never writes in the registry nor in the Start menu.</summary>
        public bool Trial;

        public Place(string dir, string data)
        {
            Dir = Path.GetFullPath(dir).TrimEnd('\\');
            Data = Path.GetFullPath(data).TrimEnd('\\');
        }

        static string Local { get { return Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData); } }
        public static string UsualDir { get { return Path.Combine(Local, "Programs", Name); } }
        public static string UsualData { get { return Path.Combine(Local, Name); } }

        public string App { get { return In("app"); } }
        public string Exe { get { return In(Name + ".exe"); } }
        public string Node { get { return In(@"runtime\node\node.exe"); } }
        public string Python { get { return In(@"runtime\python\python.exe"); } }
        /// <summary>Where the maps were from the first day: installing again elsewhere never leaves them behind.</summary>
        public string Maps { get { string m = Text(Read(Sheet), "maps"); return m == "" ? Path.Combine(Data, "maps") : m; } }
        string Sheet { get { return In("installed.json"); } }

        public string In(string what) { return Path.Combine(Dir, what); }

        // ------------------------------------------------------------ small papers
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

        static Dictionary<string, object> Read(string file)
        {
            try { return Json.Deserialize<Dictionary<string, object>>(File.ReadAllText(file, Encoding.UTF8)); }
            catch (Exception) { return new Dictionary<string, object>(); }
        }

        static string Text(Dictionary<string, object> d, string key)
        {
            object v;
            return d.TryGetValue(key, out v) && v != null ? v.ToString() : "";
        }

        /// <summary>Written beside, then put in place: a power cut never leaves half a file.</summary>
        static void Write(string file, string text)
        {
            string beside = file + ".new";
            File.WriteAllText(beside, text, new UTF8Encoding(false));
            if (File.Exists(file)) File.Replace(beside, file, null);
            else File.Move(beside, file);
        }

        public string Get(string key) { return Text(Read(Sheet), key); }

        public void Set(string key, object value)
        {
            var d = Read(Sheet);
            d[key] = value;
            Write(Sheet, Json.Serialize(d));
        }

        public bool Updates { get { return Get("updates") != "False"; } set { Set("updates", value); } }

        public bool Installed { get { return File.Exists(Sheet) && File.Exists(Exe); } }

        // ------------------------------------------------------------ the luggage of the setup
        public static bool HasLuggage { get { return Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("luggage.json"); } }

        static Stream Luggage(string name)
        {
            var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
            if (s == null) throw new Trouble("broken");
            return s;
        }

        public static Dictionary<string, object> Label()
        {
            using (var r = new StreamReader(Luggage("luggage.json"), Encoding.UTF8)) return Json.Deserialize<Dictionary<string, object>>(r.ReadToEnd());
        }

        public static string Version
        {
            get
            {
                var v = Assembly.GetExecutingAssembly().GetName().Version;
                return v.Major + "." + v.Minor + "." + v.Build;
            }
        }

        static string Sum(Stream s)
        {
            using (var h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(s)).Replace("-", "").ToLowerInvariant();
        }

        // ------------------------------------------------------------ files
        static readonly Random Dice = new Random();

        /// <summary>An antivirus often holds a new file for a moment: ask again before giving up.</summary>
        static void Again(Action a, int times = 12)
        {
            for (int i = 1; ; i++)
                try { a(); return; }
                catch (IOException) { if (i >= times) throw; Thread.Sleep(150 * i); }
                catch (UnauthorizedAccessException) { if (i >= times) throw; Thread.Sleep(150 * i); }
        }

        /// <summary>Removes a folder of ours. A link inside it is cut, never followed: what it leads to belongs to someone.</summary>
        public static void Remove(string dir)
        {
            if (!Directory.Exists(dir)) return;
            if ((File.GetAttributes(dir) & FileAttributes.ReparsePoint) != 0) { Again(() => Directory.Delete(dir, false)); return; }
            foreach (var d in Directory.GetDirectories(dir)) Remove(d);
            foreach (var f in Directory.GetFiles(dir))
            {
                string file = f;
                Again(() => { File.SetAttributes(file, FileAttributes.Normal); File.Delete(file); });
            }
            Again(() => Directory.Delete(dir, false));
        }

        static void Unpack(Stream zip, string to, Action<double> tell, Func<bool> stop)
        {
            Remove(to);
            Directory.CreateDirectory(to);
            string root = Path.GetFullPath(to) + "\\";
            using (var z = new ZipArchive(zip, ZipArchiveMode.Read))
            {
                long all = Math.Max(1, z.Entries.Sum(e => e.Length)), done = 0;
                var buffer = new byte[1 << 17];
                foreach (var e in z.Entries)
                {
                    if (stop()) throw new OperationCanceledException();
                    string path = Path.GetFullPath(Path.Combine(root, e.FullName));
                    if (!path.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new Trouble("broken");
                    if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(path); continue; }
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    using (var a = e.Open())
                    using (var b = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 17))
                    {
                        int n;
                        while ((n = a.Read(buffer, 0, buffer.Length)) > 0)
                        {
                            b.Write(buffer, 0, n);
                            done += n;
                            if (stop()) throw new OperationCanceledException();
                            tell(done / (double)all);
                        }
                    }
                }
            }
        }

        // ------------------------------------------------------------ is it running ?
        static int Ask(string url, bool post, int wait, out string body)
        {
            body = "";
            var q = (HttpWebRequest)WebRequest.Create(url);
            q.Proxy = null;
            q.Timeout = q.ReadWriteTimeout = wait;
            q.Method = post ? "POST" : "GET";
            q.Headers["x-cartographe"] = "1";
            if (post) { q.ContentType = "application/json"; q.ContentLength = 2; }
            try
            {
                if (post) using (var s = q.GetRequestStream()) s.Write(new byte[] { 123, 125 }, 0, 2);
                using (var r = (HttpWebResponse)q.GetResponse())
                using (var t = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) { body = t.ReadToEnd(); return (int)r.StatusCode; }
            }
            catch (WebException e)
            {
                using (var r = e.Response as HttpWebResponse) return r == null ? 0 : (int)r.StatusCode;
            }
            catch (Exception) { return 0; }      // the table left while it was answering: the line closes under the reader
        }

        /// <summary>The address of our map table, when it answers.</summary>
        public string Address()
        {
            string port = Text(Read(Path.Combine(Maps, ".open.json")), "port"), body;
            if (port == "") return null;
            string u = "http://127.0.0.1:" + port;
            return Ask(u + "/api/ping", false, 2500, out body) == 200 && body.Contains("\"cartographe\"") ? u : null;
        }

        /// <summary>The programs that run from our folder, this one aside.</summary>
        List<Process> Ours()
        {
            var l = new List<Process>();
            int me = Process.GetCurrentProcess().Id;
            foreach (var n in new[] { "node", "python", Name })
                foreach (var p in Process.GetProcessesByName(n))
                    try
                    {
                        if (p.Id != me && p.MainModule.FileName.StartsWith(Dir + "\\", StringComparison.OrdinalIgnoreCase)) l.Add(p);
                    }
                    catch (Exception) { }
            return l;
        }

        /// <summary>Asks a resting table to go, and says whether the way is free. A table with its window open refuses, and nothing is forced.</summary>
        public bool Free()
        {
            if (Ours().Count == 0) return true;
            string u = Address(), body;
            if (u == null) return false;
            int said = Ask(u + "/api/arret", true, 5000, out body);
            if (said != 200 && said != 0) return false;      // 0: it may have gone before its answer came. Only its leaving counts
            for (int i = 0; i < 40 && Ours().Count > 0; i++) Thread.Sleep(150);
            return Ours().Count == 0;
        }

        // ------------------------------------------------------------ install
        public class Step
        {
            public int Number;
            public double Share;
        }

        bool Mine(string dir) { return File.Exists(Path.Combine(dir, "installed.json")); }

        /// <summary>Can it go there ? Throws the reason why not.</summary>
        public void Judge(long bytes)
        {
            string root = Path.GetPathRoot(Dir);
            if (Dir.Length <= root.Length || Dir.StartsWith("\\\\")) throw new Trouble("nofolder");
            if (Dir.Length > 120) throw new Trouble("toolong");
            foreach (var s in new[] { Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.Windows })
            {
                string p = Environment.GetFolderPath(s);
                if (p != "" && (Dir + "\\").StartsWith(p + "\\", StringComparison.OrdinalIgnoreCase)) throw new Trouble("kept");
            }
            if (Directory.Exists(Dir) && !Mine(Dir) && Directory.EnumerateFileSystemEntries(Dir).Any(e => !Leftover(e))) throw new Trouble("notempty");
            long free;
            try { free = new DriveInfo(root).AvailableFreeSpace; }
            catch (Exception) { throw new Trouble("nodisk", root); }
            string pretend = Environment.GetEnvironmentVariable("CARTOGRAPHER_FREE_BYTES");      // for the tests: a full disk, without filling one
            if (!string.IsNullOrEmpty(pretend)) free = long.Parse(pretend);
            if (free < bytes) throw new Trouble("full", root.Substring(0, 2), bytes / 1000000 + 1, free / 1000000);
        }

        static bool Leftover(string path)
        {
            string n = Path.GetFileName(path);
            return n == "app.new" || n == "runtime.new";
        }

        /// <summary>Everything is unpacked and tried beside, then put in place at once: stopped or cut anywhere, the computer is as it was before.</summary>
        public void Install(Action<Step> tell, Func<bool> stop, Action<bool> waits)
        {
            var label = Label();
            Judge(long.Parse(Text(label, "bytes")) * 11 / 10);
            bool there = Directory.Exists(Dir), swapped = false;
            try
            {
                Directory.CreateDirectory(Dir);
                bool same = Get("runtime") == Text(label, "runtime") && File.Exists(Node) && File.Exists(Python);
                foreach (var part in new[] { "app", "runtime" })
                {
                    if (part == "runtime" && same) { Remove(In("runtime.new")); continue; }
                    int number = part == "app" ? 0 : 1;
                    using (var s = Luggage(part + ".zip")) if (Sum(s) != Text(label, part + "_sha256")) throw new Trouble("broken");
                    if (stop()) throw new OperationCanceledException();
                    using (var s = Luggage(part + ".zip")) Unpack(s, In(part + ".new"), x => tell(new Step { Number = number, Share = x }), stop);
                }
                tell(new Step { Number = 2, Share = 0 });
                string rt = Directory.Exists(In("runtime.new")) ? In("runtime.new") : In("runtime");
                Try(Path.Combine(rt, @"node\node.exe"), "-e \"process.exit(0)\"");
                Try(Path.Combine(rt, @"python\python.exe"), "-I -c \"import numpy, PIL.Image, zstandard\"");
                if (stop()) throw new OperationCanceledException();
                while (!Free())
                {
                    waits(true);
                    Thread.Sleep(700);
                    if (stop()) throw new OperationCanceledException();
                }
                waits(false);
                Swap();
                swapped = true;
                Forget();
                CopySelf();
                Settle(label);
                tell(new Step { Number = 2, Share = 1 });
                if (!Trial) { Shortcut(StartMenu, true); Register(label); }
                tell(new Step { Number = 3, Share = 1 });
            }
            catch (Exception e)
            {
                if (!swapped)
                    try
                    {
                        Remove(In("app.new"));
                        Remove(In("runtime.new"));
                        if (!there && Directory.Exists(Dir) && !Directory.EnumerateFileSystemEntries(Dir).Any()) Directory.Delete(Dir);
                    }
                    catch (Exception) { }
                if (e is Trouble || e is OperationCanceledException) throw;
                if (e is IOException && ((e.HResult & 0xffff) == 112 || (e.HResult & 0xffff) == 39)) throw new Trouble("fullnow", Dir.Substring(0, 2));
                if (e is IOException || e is UnauthorizedAccessException) throw new Trouble("held", e.Message);
                throw;
            }
        }

        static void Try(string exe, string words)
        {
            try
            {
                var i = new ProcessStartInfo(exe, words) { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = Path.GetDirectoryName(exe) };
                using (var p = Process.Start(i))
                    if (p.WaitForExit(60000) && p.ExitCode == 0) return;
            }
            catch (System.ComponentModel.Win32Exception) { }
            throw new Trouble("blocked", Path.GetFileName(exe));
        }

        void Swap()
        {
            var moved = new List<string>();
            try
            {
                foreach (var n in new[] { "runtime", "app" })
                {
                    if (!Directory.Exists(In(n + ".new"))) continue;
                    string name = n;
                    Remove(In(name + ".old"));
                    if (Directory.Exists(In(name))) Again(() => Directory.Move(In(name), In(name + ".old")));
                    moved.Add(name);
                    Again(() => Directory.Move(In(name + ".new"), In(name)));
                }
            }
            catch (Exception)
            {
                foreach (var n in moved) Back(n);
                throw;
            }
        }

        void Back(string n)
        {
            if (!Directory.Exists(In(n + ".old"))) return;
            string bad = In(n + ".bad");
            Remove(bad);
            if (Directory.Exists(In(n))) Again(() => Directory.Move(In(n), bad));
            Again(() => Directory.Move(In(n + ".old"), In(n)));
            Remove(bad);
        }

        /// <summary>The new version has started: the former one can go.</summary>
        void Forget()
        {
            foreach (var n in new[] { "app.old", "runtime.old", "app.bad", "runtime.bad" })
                try { Remove(In(n)); }
                catch (Exception) { }
            foreach (var n in new[] { "ready.json", "trial.json" }) if (File.Exists(In(n))) Again(() => File.Delete(In(n)));
        }

        /// <summary>This program stays in the folder. A running one is not overwritten: Windows lets it be renamed, and the new one takes its name.</summary>
        void CopySelf()
        {
            string me = Assembly.GetExecutingAssembly().Location, from = Path.Combine(App, "setup", Name + ".exe");
            if (File.Exists(Exe))
            {
                string old = Exe + ".old";
                try { if (File.Exists(old)) File.Delete(old); }
                catch (Exception) { old = Exe + "." + Dice.Next(100000) + ".old"; }
                Again(() => File.Move(Exe, old));
            }
            File.Copy(File.Exists(from) ? from : me, Exe, true);
            foreach (var f in Directory.GetFiles(Dir, "*.old")) try { File.Delete(f); } catch (Exception) { }      // the one that runs goes at the next start
        }

        void Settle(Dictionary<string, object> label)
        {
            Directory.CreateDirectory(Maps);
            var d = Read(Sheet);
            string maps = Text(d, "maps");
            d["version"] = Text(label, "version");
            d["runtime"] = Text(label, "runtime");
            d["maps"] = maps == "" ? Maps : maps;
            d["settings"] = Path.Combine(Data, "settings.json");
            d["python"] = Python;
            d["data"] = Data;
            d["trial"] = Trial;
            if (!d.ContainsKey("updates")) d["updates"] = true;
            Write(Sheet, Json.Serialize(d));
        }

        /// <summary>The place written in installed.json, beside this program.</summary>
        public static Place Here()
        {
            string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
            var d = Read(Path.Combine(dir, "installed.json"));
            string data = Text(d, "data");
            return new Place(dir, data == "" ? UsualData : data) { Trial = Text(d, "trial") == "True" };
        }

        /// <summary>Where a former setup put it, or the usual folder.</summary>
        public static Place Known()
        {
            using (var k = Registry.CurrentUser.OpenSubKey(KEY))
            {
                string dir = k == null ? null : k.GetValue("InstallLocation") as string;
                if (!string.IsNullOrEmpty(dir) && File.Exists(Path.Combine(dir, "installed.json")))
                {
                    string data = Text(Read(Path.Combine(dir, "installed.json")), "data");
                    return new Place(dir, data == "" ? UsualData : data);
                }
            }
            return new Place(UsualDir, UsualData);
        }

        // ------------------------------------------------------------ what Windows knows of it
        const string KEY = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\The Cartographer";
        public static string StartMenu { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk"); } }
        public static string Desktop { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk"); } }

        public void Shortcut(string file, bool wanted)
        {
            if (Trial) return;
            if (!wanted) { if (File.Exists(file)) File.Delete(file); return; }
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link = shell.CreateShortcut(file);
            link.TargetPath = Exe;
            link.WorkingDirectory = Dir;
            link.Description = "Draw campaign maps for Total War: WARHAMMER III";
            link.Save();
        }

        void Register(Dictionary<string, object> label)
        {
            using (var k = Registry.CurrentUser.CreateSubKey(KEY))
            {
                k.SetValue("DisplayName", Name);
                k.SetValue("DisplayVersion", Text(label, "version"));
                k.SetValue("DisplayIcon", Exe);
                k.SetValue("Publisher", "LeyZee");
                k.SetValue("InstallLocation", Dir);
                k.SetValue("URLInfoAbout", Site);
                k.SetValue("UninstallString", "\"" + Exe + "\" /uninstall");
                k.SetValue("QuietUninstallString", "\"" + Exe + "\" /uninstall /silent");
                k.SetValue("ModifyPath", "\"" + Exe + "\" /options");
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                k.SetValue("EstimatedSize", (int)(long.Parse(Text(label, "bytes")) / 1024), RegistryValueKind.DWord);
            }
        }

        // ------------------------------------------------------------ start
        /// <summary>After a power cut in the middle of a change of version: whatever is whole is used.</summary>
        public void Mend()
        {
            foreach (var n in new[] { "runtime", "app" }) if (!Directory.Exists(In(n)) && Directory.Exists(In(n + ".old"))) Directory.Move(In(n + ".old"), In(n));
            foreach (var f in Directory.GetFiles(Dir, "*.old")) try { File.Delete(f); } catch (Exception) { }
        }

        /// <summary>A version that waits, unpacked and whole: puts it in place, and gives its number. Null when there is none, or when the program is in use.</summary>
        public string TakeUpdate()
        {
            if (!File.Exists(In("ready.json"))) return null;
            var d = Read(In("ready.json"));
            if (!Directory.Exists(In("app.new"))) { File.Delete(In("ready.json")); return null; }
            if (!Free()) return null;
            var before = Read(Sheet);
            Write(In("trial.json"), Json.Serialize(new Dictionary<string, object> { { "version", Text(before, "version") }, { "runtime", Text(before, "runtime") }, { "tried", Text(d, "version") } }));
            try { Swap(); }
            catch (Exception) { File.Delete(In("trial.json")); return null; }
            File.Delete(In("ready.json"));
            before["version"] = Text(d, "version");
            before["runtime"] = Text(d, "runtime");
            Write(Sheet, Json.Serialize(before));
            return Text(d, "version");
        }

        public bool OnTrial { get { return File.Exists(In("trial.json")); } }

        /// <summary>The new version answers: it is kept.</summary>
        public void Keep()
        {
            if (!OnTrial) return;
            Forget();
            try { CopySelf(); }
            catch (Exception) { }
            if (!Trial) using (var k = Registry.CurrentUser.OpenSubKey(KEY, true)) if (k != null) k.SetValue("DisplayVersion", Get("version"));
        }

        /// <summary>The new version did not start: the former one comes back, and this one is never taken again.</summary>
        public void GoBack()
        {
            var d = Read(In("trial.json"));
            foreach (var n in new[] { "app", "runtime" }) Back(n);
            Set("version", Text(d, "version"));
            Set("runtime", Text(d, "runtime"));
            Set("refused", Text(d, "tried"));
            File.Delete(In("trial.json"));
        }

        public string Journal { get { return Path.Combine(Data, "last-start.txt"); } }

        /// <summary>Starts the map table and waits for its answer. False: it did not start, and its words are in the journal.</summary>
        public bool Start(string[] words, Func<bool> stop)
        {
            Directory.CreateDirectory(Maps);
            string more = string.Concat(words.Select(w => " \"" + w.Replace("\"", "") + "\""));
            var i = new ProcessStartInfo(Node, "serveur.mjs --repos" + (Environment.GetEnvironmentVariable("CARTOGRAPHER_NO_WINDOW") == "1" ? "" : " --ouvrir") + more) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true, WorkingDirectory = App, StandardErrorEncoding = Encoding.UTF8 };
            var said = new StringBuilder();
            Process p;
            try { p = Process.Start(i); }
            catch (System.ComponentModel.Win32Exception e) { Write(Journal, e.Message); return false; }
            p.ErrorDataReceived += (s, e) =>
            {
                if (e.Data == null) return;
                lock (said) { if (said.Length < 20000) said.AppendLine(e.Data); }
            };
            p.BeginErrorReadLine();
            var t = Stopwatch.StartNew();
            while (t.Elapsed.TotalSeconds < 90)
            {
                if (p.HasExited)
                {
                    p.WaitForExit();
                    if (p.ExitCode == 0) return true;      // the table was already open: it showed its window, and this one left
                    lock (said) Write(Journal, said.Length > 0 ? said.ToString() : "node left with the code " + p.ExitCode);
                    return false;
                }
                if (Address() != null) return true;
                if (stop()) return true;
                Thread.Sleep(120);
            }
            lock (said) Write(Journal, "No answer after 90 seconds.\r\n" + said);
            return false;
        }

        // ------------------------------------------------------------ updates
        static bool Newer(string a, string b)
        {
            Version x, y;
            return System.Version.TryParse(a, out x) && System.Version.TryParse(b, out y) && x > y;
        }

        static string Source
        {
            get
            {
                string s = Environment.GetEnvironmentVariable("CARTOGRAPHER_FEED");      // for the tests, on this computer only
                return !string.IsNullOrEmpty(s) && s.StartsWith("http://127.0.0.1:") ? s : Feed;
            }
        }

        static HttpWebRequest Get1(string name)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            var q = (HttpWebRequest)WebRequest.Create(Source + name);
            q.UserAgent = "The-Cartographer";
            q.Timeout = q.ReadWriteTimeout = 20000;
            return q;
        }

        void Fetch(string name, string sum, string to)
        {
            using (var r = Get1(name).GetResponse())
            using (var a = r.GetResponseStream())
            using (var b = File.Create(to)) a.CopyTo(b);
            using (var s = File.OpenRead(to)) if (Sum(s) != sum) throw new Trouble("broken");
        }

        /// <summary>Every four hours at most, one question to GitHub: what is the last version ? A new one is brought and unpacked beside, for the next start. Any trouble is for tomorrow.</summary>
        public string LookForUpdate(bool now = false)
        {
            try
            {
                if (!Updates || File.Exists(In("ready.json"))) return null;
                DateTime last;
                if (!now && DateTime.TryParse(Get("asked"), null, System.Globalization.DateTimeStyles.RoundtripKind, out last) && (DateTime.UtcNow - last).TotalHours < 4 && last <= DateTime.UtcNow) return null;
                string paper;
                using (var r = Get1("update.json").GetResponse())
                using (var t = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) paper = t.ReadToEnd();
                Set("asked", DateTime.UtcNow.ToString("o"));
                var d = Json.Deserialize<Dictionary<string, object>>(paper);
                string v = Text(d, "version");
                if (!Newer(v, Get("version")) || v == Get("refused")) return null;
                bool runtime = Text(d, "runtime") != Get("runtime");
                if (new DriveInfo(Path.GetPathRoot(Dir)).AvailableFreeSpace < long.Parse(Text(d, "bytes")) * 2) return null;
                string zip = In("coming.zip");
                try
                {
                    Remove(In("app.new"));
                    Remove(In("runtime.new"));
                    foreach (var part in runtime ? new[] { "runtime", "app" } : new[] { "app" })
                    {
                        Fetch(Text(d, part + "_file"), Text(d, part + "_sha256"), zip);
                        using (var s = File.OpenRead(zip)) Unpack(s, In(part + ".new"), x => { }, () => false);
                    }
                }
                finally { if (File.Exists(zip)) File.Delete(zip); }
                Write(In("ready.json"), paper);      // last: without this paper, what is beside is only a leftover
                return v;
            }
            catch (Exception e)
            {
                try { Write(Path.Combine(Data, "last-update.txt"), DateTime.Now + " " + e.Message); }
                catch (Exception) { }
                return null;
            }
        }

        /// <summary>What the new version brings, in the language of this person.</summary>
        public string[] News(string version, string language)
        {
            var all = Read(Path.Combine(App, "setup", "news.json"));
            object one, list;
            if (!all.TryGetValue(version, out one) || !((Dictionary<string, object>)one).TryGetValue(language, out list)) return new string[0];
            return ((System.Collections.ArrayList)list).Cast<object>().Select(o => o.ToString()).Take(4).ToArray();
        }

        // ------------------------------------------------------------ remove
        /// <summary>The maps kept in the data folder itself: they stay. The example goes, unless somebody drew on it.</summary>
        public string[] MapsLeft()
        {
            if (!Directory.Exists(Maps)) return new string[0];
            return Directory.GetFiles(Maps).Concat(Directory.GetDirectories(Maps)).Where(d =>!Path.GetFileName(d).StartsWith(".") && (File.GetAttributes(d) & FileAttributes.ReparsePoint) == 0
                && (Path.GetFileName(d) != "example" || Directory.EnumerateFileSystemEntries(d).Any(e => Path.GetFileName(e) != "base"))).ToArray();
        }

        public void Uninstall(Action<double> tell)
        {
            if (!Mine(Dir)) throw new Trouble("notours");
            if (!Free()) throw new Trouble("open");
            string[] left = MapsLeft();
            int done = 0;
            var ours = new[] { "app", "app.new", "app.old", "app.bad", "runtime", "runtime.new", "runtime.old", "runtime.bad" };
            try
            {
                foreach (var n in ours) { Remove(In(n)); tell(++done / (double)(ours.Length + 1)); }
                if (left.Length == 0)
                {
                    Remove(Path.Combine(Maps, "example"));
                    Remove(Maps);
                    foreach (var f in new[] { "settings.json", "last-start.txt", "last-update.txt" }) File.Delete(Path.Combine(Data, f));
                    if (Directory.Exists(Data) && !Directory.EnumerateFileSystemEntries(Data).Any()) Directory.Delete(Data);
                }
            }
            catch (IOException e) { throw new Trouble("held", e.Message); }
            catch (UnauthorizedAccessException e) { throw new Trouble("held", e.Message); }
            foreach (var n in new[] { "ready.json", "trial.json", "coming.zip", "installed.json" }) File.Delete(In(n));
            foreach (var f in Directory.GetFiles(Dir, "*.old")) try { File.Delete(f); } catch (Exception) { }
            if (!Trial)
            {
                foreach (var f in new[] { StartMenu, Desktop }) if (File.Exists(f)) File.Delete(f);
                Registry.CurrentUser.DeleteSubKeyTree(KEY, false);
            }
            tell(1);
        }

        /// <summary>A program cannot erase its own file while it runs, but Windows lets it move away: it goes to the folder of temporary files, which Windows empties. Then its own folder goes, if nothing is left in it. On another disk it cannot move: a copy of it, in the same folder of temporary files, erases it once it has closed.</summary>
        public void RemoveSelf()
        {
            if (!string.Equals(Assembly.GetExecutingAssembly().Location, Exe, StringComparison.OrdinalIgnoreCase)) return;
            string temp = Path.GetTempPath(), away = Path.Combine(temp, "The-Cartographer-removed-" + DateTime.Now.ToString("yyyyMMddHHmmss"));
            try
            {
                Directory.SetCurrentDirectory(temp);
                if (string.Equals(Path.GetPathRoot(Path.GetFullPath(temp)), Path.GetPathRoot(Exe), StringComparison.OrdinalIgnoreCase))
                {
                    File.Move(Exe, away + ".tmp");
                    if (!Directory.EnumerateFileSystemEntries(Dir).Any()) Directory.Delete(Dir);
                    return;
                }
                File.Copy(Exe, away + ".exe");
                Process.Start(new ProcessStartInfo(away + ".exe", "/gone=\"" + Exe + "\"") { UseShellExecute = false, WorkingDirectory = temp });
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        /// <summary>The copy that waits: it erases the program it was copied from, and nothing else.</summary>
        public static int Gone(string exe)
        {
            var me = new FileInfo(Assembly.GetExecutingAssembly().Location);
            string dir = Path.GetDirectoryName(Path.GetFullPath(exe));
            if (Path.GetFileName(exe) != Name + ".exe" || File.Exists(Path.Combine(dir, "installed.json"))) return 1;
            for (int i = 0; i < 100; i++)
            {
                try
                {
                    var it = new FileInfo(exe);
                    if (it.Exists) { if (it.Length != me.Length) return 1; it.Delete(); }
                    if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) Directory.Delete(dir);
                    return 0;
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
                Thread.Sleep(100);
            }
            return 1;
        }

        // ------------------------------------------------------------ the game, only to say it
        public bool GameHere(out bool kit)
        {
            kit = false;
            try
            {
                var i = new ProcessStartInfo(Node, "--input-type=module -e \"import { machine } from './server/reglages.mjs'; const m = machine(); console.log((m.game.path ? 1 : 0) + ' ' + (m.kit.path ? 1 : 0))\"") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, WorkingDirectory = App };
                using (var p = Process.Start(i))
                {
                    string s = p.StandardOutput.ReadToEnd().Trim();
                    p.WaitForExit(8000);
                    kit = s.EndsWith("1");
                    return s.StartsWith("1");
                }
            }
            catch (Exception) { return false; }
        }
    }
}
