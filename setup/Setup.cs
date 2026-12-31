// Setup.cs - the window of the setup, and of the program that starts The Cartographer. One window, one thing to do at a time.
//
//   The Cartographer Setup.exe [/silent] [/dir=<folder>] [/lang=fr]      installs
//   The Cartographer.exe [words for the map table]                       starts it
//   The Cartographer.exe /options, /uninstall [/silent]                  what Windows calls from its list of programs
//
// Written for the .NET Framework that comes with Windows 10 and 11: nothing to install before the installer.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Path = System.IO.Path;

[assembly: AssemblyTitle("The Cartographer")]
[assembly: AssemblyProduct("The Cartographer")]
[assembly: AssemblyCompany("LeyZee")]
[assembly: AssemblyCopyright("GPL-3.0, LeyZee and contributors")]

namespace Cartographer
{
    static class Program
    {
        public static Dictionary<string, string> Flags = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        [STAThread]
        static int Main(string[] args)
        {
            var words = new List<string>();
            foreach (var a in args)
                if (a.StartsWith("/") && a.Length > 1)
                {
                    int k = a.IndexOf('=');
                    Flags[k < 0 ? a.Substring(1) : a.Substring(1, k - 1)] = k < 0 ? "" : a.Substring(k + 1).Trim('"');
                }
                else words.Add(a);
            if (Flags.ContainsKey("lang")) Words.Language = Flags["lang"] == "fr" ? "fr" : "en";
            bool setup = Place.HasLuggage;
            if (Flags.ContainsKey("outlines")) return Panel.Outlines(Flags["outlines"]);
            if (Flags.ContainsKey("pictures")) return Panel.Pictures(Flags["pictures"], Flags.ContainsKey("scale") ? double.Parse(Flags["scale"], System.Globalization.CultureInfo.InvariantCulture) : 1);
            Place place = setup ? Place.Known() : Place.Here();
            if (setup && Flags.ContainsKey("dir")) place = new Place(Flags["dir"], Flags.ContainsKey("data") ? Flags["data"] : Place.UsualData) { Trial = Flags.ContainsKey("trial") };
            if (Flags.ContainsKey("silent")) return Silent(place, setup);
            var app = new Application();
            var window = new Panel(place);
            app.DispatcherUnhandledException += (s, e) => { e.Handled = true; window.Trouble(e.Exception, null); };
            if (setup) window.Welcome();
            else if (Flags.ContainsKey("uninstall")) window.AskRemove();
            else if (Flags.ContainsKey("options")) window.Options();
            else { window.Launch(words.ToArray()); return app.Run(); }
            return app.Run(window);
        }

        /// <summary>Without a window, for a script or an organisation: 0 when it is done, 1 and a word on the error line when it is not.</summary>
        static int Silent(Place place, bool setup)
        {
            try
            {
                if (setup)
                {
                    int waited = 0;
                    place.Install(s => { }, () => waited > 40, w => { if (w) waited++; });
                    if (Flags.ContainsKey("noupdates")) place.Updates = false;
                }
                else if (Flags.ContainsKey("uninstall")) { place.Uninstall(x => { }); place.RemoveSelf(); }
                else if (Flags.ContainsKey("look"))
                {
                    string v = null;
                    using (var one = new Mutex(false, "The Cartographer update " + place.Dir.ToLowerInvariant().Replace('\\', '/')))      // the window asks for it too: two of them would write the same file
                    {
                        bool mine;
                        try { mine = one.WaitOne(0); }
                        catch (AbandonedMutexException) { mine = true; }
                        if (mine) try { v = place.LookForUpdate(true); } finally { one.ReleaseMutex(); }
                    }
                    Console.Out.WriteLine(v ?? "none");
                }
                else return Starting(place);
                return 0;
            }
            catch (Exception e)
            {
                Console.Error.WriteLine(e is OperationCanceledException ? Words.In("en", "closeit") : e.Message);
                return 1;
            }
        }

        static int Starting(Place place)
        {
            place.Mend();
            string v = place.TakeUpdate();
            if (place.Start(new string[0], () => false)) { place.Keep(); Console.Out.WriteLine("started " + place.Get("version") + (v == null ? "" : ", new")); return 0; }
            if (!place.OnTrial) { Console.Error.WriteLine(File.ReadAllText(place.Journal)); return 1; }
            place.GoBack();
            Console.Out.WriteLine("went back to " + place.Get("version"));
            return place.Start(new string[0], () => false) ? 0 : 1;
        }
    }

    class Panel : Window
    {
        const double W = 800, H = 470;
        readonly Place place;
        readonly Map map = new Map();
        readonly Grid sheet = new Grid();
        readonly ContentControl page = new ContentControl();
        readonly Button cross;
        Place chosen;
        volatile bool stopped;
        bool busy;
        double target;
        Button first;
        static readonly bool Calm = !SystemParameters.ClientAreaAnimation;

        static readonly ResourceDictionary Look = (ResourceDictionary)XamlReader.Parse(@"
<ResourceDictionary xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml'>
  <Style x:Key='focus'><Setter Property='Control.Template'><Setter.Value><ControlTemplate><Rectangle Margin='-4' RadiusX='28' RadiusY='28' Stroke='#342114' StrokeThickness='1.6' StrokeDashArray='3 2'/></ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='line'><Setter Property='Control.Template'><Setter.Value><ControlTemplate><Rectangle Margin='-3' RadiusX='3' RadiusY='3' Stroke='#342114' StrokeThickness='1.4' StrokeDashArray='3 2'/></ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='big' TargetType='Button'>
    <Setter Property='FontSize' Value='19'/><Setter Property='FontWeight' Value='Bold'/><Setter Property='Foreground' Value='#fff3d6'/><Setter Property='Cursor' Value='Hand'/><Setter Property='FocusVisualStyle' Value='{StaticResource focus}'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' CornerRadius='25' BorderThickness='1' BorderBrush='#4d120d' MinHeight='50'>
        <Border.Background><LinearGradientBrush StartPoint='0,0' EndPoint='0,1'><GradientStop Color='#a83329'/><GradientStop Color='#7c1f18' Offset='1'/></LinearGradientBrush></Border.Background>
        <Border x:Name='i' CornerRadius='24' BorderThickness='1' BorderBrush='#59ffdcaa' Padding='28,10'><ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border></Border>
      <ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='i' Property='Background' Value='#24ffd9a0'/><Setter TargetName='i' Property='BorderBrush' Value='#b0ffdcaa'/></Trigger>
        <Trigger Property='IsPressed' Value='True'><Setter TargetName='i' Property='Background' Value='#30000000'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='small' TargetType='Button'>
    <Setter Property='FontSize' Value='17'/><Setter Property='Foreground' Value='#342114'/><Setter Property='Cursor' Value='Hand'/><Setter Property='FocusVisualStyle' Value='{StaticResource focus}'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' CornerRadius='22' BorderThickness='1' BorderBrush='#6a4c33' Background='#a6fffae8' Padding='21,9'><ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Background' Value='#fffdf4'/></Trigger><Trigger Property='IsPressed' Value='True'><Setter TargetName='b' Property='Background' Value='#ecdcb6'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='link' TargetType='Button'>
    <Setter Property='FontSize' Value='15.5'/><Setter Property='Foreground' Value='#6a4c33'/><Setter Property='Cursor' Value='Hand'/><Setter Property='FocusVisualStyle' Value='{StaticResource line}'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border Background='Transparent' Padding='0,4'><TextBlock x:Name='t' TextDecorations='Underline' Text='{TemplateBinding Content}'/></Border>
      <ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter Property='Foreground' Value='#8e2820'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='cross' TargetType='Button'>
    <Setter Property='Cursor' Value='Hand'/><Setter Property='FocusVisualStyle' Value='{StaticResource line}'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='Button'>
      <Border x:Name='b' Background='Transparent' Width='34' Height='34' CornerRadius='17'><Path x:Name='p' Data='M0 0 L11 11 M11 0 L0 11' Stroke='#6a4c33' StrokeThickness='1.7' StrokeStartLineCap='Round' StrokeEndLineCap='Round' HorizontalAlignment='Center' VerticalAlignment='Center'/></Border>
      <ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Background' Value='#8e2820'/><Setter TargetName='p' Property='Stroke' Value='#fff3d6'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter></Style>
  <Style x:Key='box' TargetType='CheckBox'>
    <Setter Property='Cursor' Value='Hand'/><Setter Property='FocusVisualStyle' Value='{StaticResource line}'/>
    <Setter Property='Template'><Setter.Value><ControlTemplate TargetType='CheckBox'>
      <DockPanel Background='Transparent'><Border x:Name='b' DockPanel.Dock='Left' VerticalAlignment='Top' Width='20' Height='20' Margin='1,2,10,0' BorderThickness='1.5' BorderBrush='#342114' Background='#fffaf0'><Path x:Name='v' Data='M3 8 L7 13 L14 3' Stroke='#8e2820' StrokeThickness='2.4' StrokeStartLineCap='Round' StrokeEndLineCap='Round' StrokeLineJoin='Round' Visibility='Hidden'/></Border><ContentPresenter/></DockPanel>
      <ControlTemplate.Triggers><Trigger Property='IsChecked' Value='True'><Setter TargetName='v' Property='Visibility' Value='Visible'/></Trigger><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Background' Value='#ffffff'/></Trigger></ControlTemplate.Triggers>
    </ControlTemplate></Setter.Value></Setter></Style>
</ResourceDictionary>");

        static Brush Ink(string c) { return (Brush)new BrushConverter().ConvertFromString(c); }

        static readonly Brush INK = Ink("#342114"), PALE = Ink("#6a4c33"), GREEN = Ink("#3f6b3a"), GOLD = Ink("#b28434");

        public Panel(Place p)
        {
            place = chosen = p;
            Title = Place.Name;
            Width = W;
            Height = H;
            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.CanMinimize;
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            if (Environment.GetEnvironmentVariable("CARTOGRAPHER_QUIET") == "1")      // for the tests: a real window, that disturbs nobody
            {
                ShowActivated = ShowInTaskbar = false;
                WindowStartupLocation = WindowStartupLocation.Manual;
                Left = Top = -4000;
            }
            UseLayoutRounding = true;
            FontFamily = new FontFamily("Palatino Linotype, Book Antiqua, Georgia");
            FontSize = 17;
            Foreground = INK;
            try { Icon = BitmapFrame.Create(Resource("icon.ico")); }
            catch (Exception) { }
            TextOptions.SetTextFormattingMode(this, TextFormattingMode.Ideal);

            var paper = new RadialGradientBrush((Color)ColorConverter.ConvertFromString("#f8eed3"), (Color)ColorConverter.ConvertFromString("#e8d6aa")) { Center = new Point(.7, .2), GradientOrigin = new Point(.7, .2), RadiusX = 1.1, RadiusY = 1.2 };
            sheet.Background = paper;
            sheet.Width = W;
            sheet.Height = H;
            sheet.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(374) });
            sheet.ColumnDefinitions.Add(new ColumnDefinition());
            sheet.Children.Add(new Border { BorderBrush = Ink("#1e130b"), BorderThickness = new Thickness(1), IsHitTestVisible = false });
            sheet.Children.Add(new Border { BorderBrush = GOLD, BorderThickness = new Thickness(1), Margin = new Thickness(6), IsHitTestVisible = false });
            foreach (UIElement e in sheet.Children) Grid.SetColumnSpan(e, 2);
            map.HorizontalAlignment = HorizontalAlignment.Left;
            map.VerticalAlignment = VerticalAlignment.Center;
            map.Margin = new Thickness(24, 0, 0, 0);
            sheet.Children.Add(map);
            page.Margin = new Thickness(12, 22, 34, 22);
            page.VerticalContentAlignment = VerticalAlignment.Stretch;
            page.HorizontalContentAlignment = HorizontalAlignment.Stretch;
            page.Focusable = false;
            Grid.SetColumn(page, 1);
            sheet.Children.Add(page);
            cross = new Button { Style = (Style)Look["cross"], HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 12, 12, 0) };
            cross.Click += (s, e) => Leave();
            Grid.SetColumn(cross, 1);
            sheet.Children.Add(cross);
            Content = sheet;
            sheet.MouseLeftButtonDown += (s, e) => { if (e.ButtonState == MouseButtonState.Pressed) try { DragMove(); } catch (InvalidOperationException) { } };
            KeyDown += (s, e) => { if (e.Key == Key.Escape) Leave(); };
            Closing += (s, e) => { if (busy) { e.Cancel = true; stopped = true; } };
            CompositionTarget.Rendering += Turn;
        }

        /// <summary>The compass goes to where the work is, never faster than a hand.</summary>
        TimeSpan last;
        void Turn(object s, EventArgs e)
        {
            var now = ((RenderingEventArgs)e).RenderingTime;
            double dt = Math.Min(.05, (now - last).TotalSeconds);
            if (dt <= 0) return;
            last = now;
            double gap = target - map.Progress;
            if (Math.Abs(gap) < 1e-4) return;
            map.Progress = Calm || gap < 0 ? target : Math.Min(target, map.Progress + Math.Max(.06, Math.Min(.42, gap * 1.6)) * dt);
        }

        void Leave()
        {
            if (busy) stopped = true;
            else Close();
        }

        // ------------------------------------------------------------ the pieces of a page
        static Stream Resource(string name) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(name); }

        static string[] outlines;

        static FrameworkElement Heading(string key, double size)
        {
            if (outlines == null)
                using (var s = Resource("titles.txt")) outlines = s == null ? new string[0] : new StreamReader(s, Encoding.UTF8).ReadToEnd().Split('\n');
            string words = Words.Of(key), start = Words.Language + " " + key + " ", line = outlines.FirstOrDefault(l => l.StartsWith(start));
            FrameworkElement e;
            if (line == null) e = new TextBlock { Text = words, FontSize = size, TextWrapping = TextWrapping.Wrap };
            else
            {
                var p = new System.Windows.Shapes.Path { Data = Geometry.Parse(line.Substring(start.Length)), Fill = INK, LayoutTransform = new ScaleTransform(size / 100, size / 100), HorizontalAlignment = HorizontalAlignment.Left };
                e = new Spoken { Child = p };
            }
            AutomationProperties.SetName(e, words.Replace("\n", " "));
            return e;
        }

        /// <summary>The titles, drawn with the pen of this computer. build.mjs calls it once, where the font is.</summary>
        public static int Outlines(string file)
        {
            var font = new Typeface(new FontFamily("Old English Text MT"), FontStyles.Normal, FontWeights.Normal, FontStretches.Normal);
            GlyphTypeface g;
            if (!font.TryGetGlyphTypeface(out g) || !g.FamilyNames.Values.Any(n => n.StartsWith("Old English"))) return 2;
            var o = new StringBuilder();
            foreach (var language in new[] { "en", "fr" })
                foreach (var key in Words.Titles)
                {
                    var t = new FormattedText(Words.In(language, key), System.Globalization.CultureInfo.InvariantCulture, FlowDirection.LeftToRight, font, 100, Brushes.Black) { LineHeight = 104 };
                    var all = new GeometryGroup { FillRule = FillRule.Nonzero };
                    all.Children.Add(t.BuildGeometry(new Point(0, 0)));
                    string d = PathGeometry.CreateFromGeometry(all).ToString(System.Globalization.CultureInfo.InvariantCulture);
                    d = System.Text.RegularExpressions.Regex.Replace(d, @"-?\d+\.\d+(E-?\d+)?", m => Math.Round(double.Parse(m.Value, System.Globalization.CultureInfo.InvariantCulture), 1).ToString(System.Globalization.CultureInfo.InvariantCulture));
                    o.Append(language).Append(' ').Append(key).Append(' ').Append(d).Append('\n');
                }
            File.WriteAllText(file, o.ToString());
            return 0;
        }

        static readonly BitmapSource Logo = LoadLogo();

        static BitmapSource LoadLogo()
        {
            var s = Resource("logo.png");
            return s == null ? null : BitmapFrame.Create(s, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
        }

        static Image Mark(double size)
        {
            var i = new Image { Source = Logo, Width = size, Height = size };
            RenderOptions.SetBitmapScalingMode(i, BitmapScalingMode.HighQuality);
            i.Effect = new DropShadowEffect { BlurRadius = 5, ShadowDepth = 2, Direction = 270, Opacity = .35, Color = (Color)ColorConverter.ConvertFromString("#342114") };
            return i;
        }

        static TextBlock Say(string text, bool small = false)
        {
            var t = new TextBlock { TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 10), Text = text };
            if (small) { t.FontSize = 15.5; t.Foreground = PALE; }
            t.LineHeight = small ? 21 : 24;
            return t;
        }

        static Button Knob(string style, string text, Action a)
        {
            var b = new Button { Style = (Style)Look[style], Content = text, Margin = new Thickness(0, 0, 14, 8), VerticalAlignment = VerticalAlignment.Center };
            b.Click += (s, e) => a();
            return b;
        }

        static UIElement Row(params UIElement[] l)
        {
            var r = new WrapPanel { Margin = new Thickness(0, 17, 0, 0) };
            foreach (var e in l) if (e != null) r.Children.Add(e);
            return r;
        }

        /// <summary>One line of a list: a tick, a dot or nothing in front.</summary>
        static Border Item(string mark, string text, string under = null, UIElement more = null)
        {
            var g = new Grid();
            g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(28) });
            g.ColumnDefinitions.Add(new ColumnDefinition());
            var m = new System.Windows.Shapes.Path { VerticalAlignment = VerticalAlignment.Top, HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(3, 8, 0, 0), StrokeThickness = 2.3, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeLineJoin = PenLineJoin.Round };
            Sign(m, mark);
            g.Children.Add(m);
            var s = new StackPanel();
            s.Children.Add(new TextBlock { Text = text, TextWrapping = TextWrapping.Wrap });
            if (under != null) { var u = Say(under, true); u.Margin = new Thickness(0, 1, 0, 0); u.FontSize = 15; u.LineHeight = 20; s.Children.Add(u); }
            if (more != null) s.Children.Add(more);
            Grid.SetColumn(s, 1);
            g.Children.Add(s);
            return new Border { Child = g, BorderBrush = Ink("#29342114"), BorderThickness = new Thickness(0, 0, 0, 1), Padding = new Thickness(0, 6, 0, 6), Tag = m };
        }

        static void Sign(System.Windows.Shapes.Path m, string mark)
        {
            m.Data = Geometry.Parse(mark == "done" ? "M0 5 L4 10 L11 0" : mark == "now" ? "M4 5 a2.6 2.6 0 1 0 0.1 0 z" : "M0 0");
            m.Stroke = mark == "done" ? GREEN : GOLD;
            m.Fill = mark == "now" ? GOLD : null;
        }

        void Show(double p, bool closable, string title, bool large, params UIElement[] body)
        {
            target = p;
            var s = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            if (large)
            {
                var l = Mark(116);
                l.HorizontalAlignment = HorizontalAlignment.Left;
                l.Margin = new Thickness(-5, 0, 0, 8);
                s.Children.Add(l);
                var h = Heading(title, 47);
                h.Margin = new Thickness(0, 0, 0, 14);
                s.Children.Add(h);
            }
            else
            {
                var d = new DockPanel { Margin = new Thickness(0, 0, 24, 14) };
                var l = Mark(72);
                l.Margin = new Thickness(0, 0, 16, 0);
                DockPanel.SetDock(l, Dock.Left);
                d.Children.Add(l);
                var h = Heading(title, Words.Of(title).Split('\n').Max(q => q.Length) > 15 ? 33 : 39);
                h.VerticalAlignment = VerticalAlignment.Center;
                d.Children.Add(h);
                s.Children.Add(d);
            }
            foreach (var e in body) if (e != null) s.Children.Add(e);
            cross.Visibility = closable ? Visibility.Visible : Visibility.Collapsed;
            AutomationProperties.SetName(cross, Words.Of("close"));
            page.Content = s;
            if (!Calm && IsLoaded) page.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(220)));
            Dispatcher.BeginInvoke(new Action(() => { if (first != null && first.IsVisible) first.Focus(); }), System.Windows.Threading.DispatcherPriority.Input);
        }

        Button First(Button b) { b.IsDefault = true; first = b; return b; }

        static void Go(string address)
        {
            try { Process.Start(new ProcessStartInfo(address) { UseShellExecute = true }); }
            catch (Exception) { }
        }

        // ------------------------------------------------------------ install
        public void Welcome()
        {
            string had = chosen.Installed ? chosen.Get("version") : "", now = Place.HasLuggage ? Place.Version : "0.0.0";
            bool usual = chosen.Dir == Place.UsualDir;
            var where = Say(had != "" ? string.Format(Words.Of("have"), had) : usual ? Words.Of("where") : string.Format(Words.Of("goes"), chosen.Dir), true);
            if (had == "")
            {
                where.Inlines.Add(new Run(" "));
                where.Inlines.Add(new InlineUIContainer(Change()) { BaselineAlignment = BaselineAlignment.Center });
            }
            string word = had == "" ? Words.Of("install") : had == now ? Words.Of("again") : string.Format(Words.Of("take"), now);
            Show(.035, true, "t_name", true, Say(Words.Of("what")), where, Row(First(Knob("big", word, () => Work())), Knob("link", Words.Of("other"), () =>
            {
                Words.Language = Words.Language == "fr" ? "en" : "fr";
                Welcome();
            }), Knob("link", Words.Of("licence"), Licence)));
        }

        Button Change()
        {
            var b = Knob("link", Words.Of("change"), () =>
            {
                string dir = Folder.Ask(this, Words.Of("pick"), Path.GetDirectoryName(chosen.Dir));
                if (dir == null) return;
                if (Path.GetFileName(dir) != Place.Name) dir = Path.Combine(dir, Place.Name);
                chosen = new Place(dir, chosen.Data) { Trial = chosen.Trial };
                try { chosen.Judge(0); Welcome(); }
                catch (Exception e) { Trouble(e, Welcome); }
            });
            b.Margin = new Thickness(0);
            return b;
        }

        void Licence()
        {
            string text = "";
            using (var s = Resource("licence.txt")) if (s != null) text = new StreamReader(s, Encoding.UTF8).ReadToEnd();
            var box = new TextBox { Text = text, IsReadOnly = true, Height = 262, FontFamily = new FontFamily("Consolas"), FontSize = 12, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Background = Ink("#66fffaf0"), Foreground = INK, BorderBrush = GOLD, Padding = new Thickness(6), TextWrapping = TextWrapping.Wrap };
            Show(.035, true, "t_licence", false, box, Row(First(Knob("small", Words.Of("back"), Welcome))));
        }

        void Work()
        {
            busy = true;
            stopped = false;
            var items = new[] { Item("now", Words.Of("s0")), Item("", Words.Of("s1")), Item("", Words.Of("s2")), Item("", Words.Of("s3")) };
            for (int i = 1; i < 4; i++) items[i].Opacity = .62;
            var note = Note("nothing");
            bool waiting = false;
            var stop = Knob("small", Words.Of("stop"), () => stopped = true);
            first = null;
            Show(.06, false, "t_draw", false, items[0], items[1], items[2], items[3], Row(stop), note);
            Action<Place.Step> tell = s => Dispatcher.BeginInvoke(new Action(() =>
            {
                for (int i = 0; i < 4; i++)
                {
                    bool done = i < s.Number || s.Number == 3;
                    Sign((System.Windows.Shapes.Path)items[i].Tag, done ? "done" : i == s.Number ? "now" : "");
                    items[i].Opacity = done || i == s.Number ? 1 : .62;
                }
                target = s.Number == 0 ? .06 + .24 * s.Share : s.Number == 1 ? .3 + .5 * s.Share : s.Number == 2 ? .82 + .1 * s.Share : .95;
            }));
            Action<bool> waits = w => Dispatcher.BeginInvoke(new Action(() =>
            {
                if (w == waiting) return;
                waiting = w;
                note.Text = Words.Of(w ? "closeit" : "nothing");
                note.Foreground = w ? Ink("#8e2820") : PALE;
            }));
            DateTime told = DateTime.MinValue;
            int step = -1;
            Action<Place.Step> sometimes = s =>      // a file of a few bytes is not worth a message to the window
            {
                if (s.Number == step && s.Share < 1 && (DateTime.UtcNow - told).TotalMilliseconds < 40) return;
                told = DateTime.UtcNow;
                step = s.Number;
                tell(s);
            };
            Task.Factory.StartNew(() =>
            {
                chosen.Install(sometimes, () => stopped, waits);
                bool kit, game = chosen.GameHere(out kit);
                return Tuple.Create(game, kit);
            }).ContinueWith(t => Dispatcher.BeginInvoke(new Action(() =>
            {
                busy = false;
                if (t.Exception == null) Ready(t.Result.Item1, t.Result.Item2);
                else if (t.Exception.InnerException is OperationCanceledException) Welcome();
                else Trouble(t.Exception.InnerException, Welcome);
            })));
        }

        static TextBlock Note(string key)
        {
            var t = Say(Words.Of(key), true);
            t.Margin = new Thickness(2, 6, 0, 0);
            return t;
        }

        CheckBox Box(string title, string under, bool on, Action<bool> set)
        {
            var s = new StackPanel();
            s.Children.Add(new TextBlock { Text = title });
            if (under != null) { var u = Say(under, true); u.Margin = new Thickness(0); u.FontSize = 15; u.LineHeight = 20; s.Children.Add(u); }
            var b = new CheckBox { Style = (Style)Look["box"], Content = s, IsChecked = on, Margin = new Thickness(0, 9, 0, 0) };
            AutomationProperties.SetName(b, title);
            b.Checked += (o, e) => set(true);      // not Click: a screen reader ticks without clicking
            b.Unchecked += (o, e) => set(false);
            return b;
        }

        void Ready(bool game, bool kit)
        {
            Border a = game ? Item("done", Words.Of("game")) : Item("now", Words.Of("nogame"), Words.Of("nogame2"));
            Border b = !game ? null : kit ? Item("done", Words.Of("kit")) : Item("now", Words.Of("nokit"), Words.Of("nokit2"));
            Show(1, true, "t_ready", false, a, b, Box(Words.Of("updates"), Words.Of("updates2"), chosen.Updates, v => chosen.Updates = v), Box(Words.Of("desktop"), null, File.Exists(Place.Desktop), v => chosen.Shortcut(Place.Desktop, v)),
                Row(First(Knob("big", Words.Of("openit"), () =>
                {
                    Process.Start(new ProcessStartInfo(chosen.Exe) { UseShellExecute = false, WorkingDirectory = chosen.Dir });
                    Close();
                }))));
        }

        public void Trouble(Exception e, Action again)
        {
            busy = false;
            var t = e as Trouble;
            string said = t != null ? t.Said : string.Format(Words.Of("strange"), e.Message);
            if (!IsVisible && !IsLoaded) base.Show();
            Show(map.Progress, true, "t_stop", false, Say(said), again == null ? null : Say(Words.Of("asbefore"), true),
                Row(First(again == null ? Knob("big", Words.Of("close"), Close) : Knob("big", Words.Of("retry"), again)), t != null && t.Key != "blocked" ? null : Knob("small", Words.Of("tell"), () => Go(Place.Site + "/issues"))));
        }

        // ------------------------------------------------------------ start
        /// <summary>The window only shows itself when the table takes more than a moment: most days, a click opens the maps and nothing else.</summary>
        public void Launch(string[] words)
        {
            Application.Current.ShutdownMode = ShutdownMode.OnExplicitShutdown;
            bool shown = false, over = false;
            string fresh = null;
            Action<Action> ui = a => Dispatcher.BeginInvoke(a);
            var soon = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromMilliseconds(900) };
            Action show = () =>
            {
                if (shown || over) return;
                shown = true;
                Opening(fresh);
                base.Show();
            };
            soon.Tick += (s, e) => { soon.Stop(); show(); };
            soon.Start();
            Closed += (s, e) => Application.Current.Shutdown();
            Task.Factory.StartNew(() =>
            {
                using (var one = new Mutex(false, "The Cartographer " + place.Dir.ToLowerInvariant().Replace('\\', '/')))
                {
                    bool mine = false;
                    try { mine = one.WaitOne(20000); }
                    catch (AbandonedMutexException) { mine = true; }
                    try
                    {
                        if (mine)
                        {
                            place.Mend();
                            fresh = place.TakeUpdate();
                            if (fresh != null) ui(show);
                        }
                        var t = Stopwatch.StartNew();
                        bool good = place.Start(words, () => false);
                        if (good && mine) place.Keep();
                        string tried = null;
                        if (!good && mine && place.OnTrial)
                        {
                            tried = place.Get("version");
                            place.GoBack();
                            good = place.Start(words, () => false);
                        }
                        if (good && fresh != null && tried == null) Thread.Sleep((int)Math.Max(0, 3200 - t.ElapsedMilliseconds));      // the time to read what is new
                        return Tuple.Create(good, tried);
                    }
                    finally { if (mine) one.ReleaseMutex(); }
                }
            }).ContinueWith(t => ui(() =>
            {
                over = true;
                soon.Stop();
                if (t.Exception != null) { Trouble(t.Exception.InnerException, null); return; }
                if (!t.Result.Item1) { Failed(); return; }
                if (t.Result.Item2 != null) { if (!shown) base.Show(); WentBack(t.Result.Item2); return; }
                Hide();
                Task.Factory.StartNew(() =>
                {
                    using (var one = new Mutex(false, "The Cartographer update " + place.Dir.ToLowerInvariant().Replace('\\', '/')))
                    {
                        bool mine;
                        try { mine = one.WaitOne(0); }
                        catch (AbandonedMutexException) { mine = true; }
                        if (mine) try { place.LookForUpdate(); } finally { one.ReleaseMutex(); }
                    }
                }).ContinueWith(u => ui(() => Application.Current.Shutdown()));
            }));
        }

        void Opening(string fresh)
        {
            first = null;
            if (fresh == null) { Show(.96, false, "t_start", false, Say(Words.Of("wait"), true)); return; }
            map.Progress = 1;
            var l = new List<UIElement>();
            foreach (var n in place.News(fresh, Words.Language)) l.Add(Item("done", n));
            var end = Say(string.Format(Words.Of("fresh"), fresh), true);
            end.Margin = new Thickness(0, 12, 0, 0);
            l.Add(end);
            Show(2, false, "t_update", false, l.ToArray());
        }

        void WentBack(string tried)
        {
            Show(1, true, "t_back", false, Say(string.Format(Words.Of("went"), tried)), Row(First(Knob("big", Words.Of("close"), Close)), Knob("small", Words.Of("tell"), () => Go(Place.Site + "/issues"))));
        }

        void Failed()
        {
            string said = "";
            try { said = File.ReadAllText(place.Journal); }
            catch (Exception) { }
            var box = new TextBox { Text = said.Trim(), IsReadOnly = true, MaxHeight = 168, FontFamily = new FontFamily("Consolas"), FontSize = 12, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Background = Ink("#66fffaf0"), Foreground = INK, BorderBrush = GOLD, Padding = new Thickness(6), TextWrapping = TextWrapping.Wrap };
            Button copy = null;
            copy = Knob("small", Words.Of("copy"), () =>
            {
                try { Clipboard.SetText(said); copy.Content = Words.Of("copied"); }
                catch (Exception) { }
            });
            if (!IsVisible) base.Show();
            Show(map.Progress, true, "t_stop", false, Say(Words.Of("nostart")), box, Row(First(copy), Knob("small", Words.Of("tell"), () => Go(Place.Site + "/issues"))));
        }

        // ------------------------------------------------------------ options, remove
        public void Options()
        {
            map.Progress = 1;
            Show(1, true, "t_options", false, Say(string.Format(Words.Of("version"), place.Get("version")), true), Box(Words.Of("updates"), Words.Of("updates2"), place.Updates, v => place.Updates = v),
                Box(Words.Of("desktop"), null, File.Exists(Place.Desktop), v => place.Shortcut(Place.Desktop, v)), Row(First(Knob("big", Words.Of("close"), Close)), Knob("small", Words.Of("removeit"), AskRemove)));
        }

        public void AskRemove()
        {
            map.Progress = 1;
            string[] left = place.MapsLeft();
            Show(1, true, "t_remove", false, Say(Words.Of("stays")), Say(left.Length == 0 ? Words.Of("leaves") : string.Format(Words.Of("leaves2"), left.Length, place.Maps), true),
                Row(Knob("big", Words.Of("remove"), Removing), First(Knob("small", Words.Of("keep"), Close))));
        }

        void Removing()
        {
            busy = true;
            page.IsEnabled = false;
            Action<double> tell = x => Dispatcher.BeginInvoke(new Action(() => Roll(x)));
            Task.Factory.StartNew(() => place.Uninstall(tell)).ContinueWith(t => Dispatcher.BeginInvoke(new Action(() =>
            {
                busy = false;
                page.IsEnabled = true;
                if (t.Exception != null) { Roll(0); Trouble(t.Exception.InnerException, null); return; }
                Closed += (s, e) => place.RemoveSelf();
                Show(1, true, "t_gone", false, Say(Words.Of("bye")), Row(First(Knob("big", Words.Of("close"), Close))));
            })));
        }

        void Roll(double x)
        {
            if (Calm) { map.Rolled = x; return; }
            var from = map.Rolled;
            var t0 = Stopwatch.StartNew();
            EventHandler turn = null;
            turn = (s, e) =>
            {
                double k = Math.Min(1, t0.ElapsedMilliseconds / 350.0);
                map.Rolled = from + (x - from) * k * (2 - k);
                if (k >= 1) CompositionTarget.Rendering -= turn;
            };
            CompositionTarget.Rendering += turn;
        }

        // ------------------------------------------------------------ pictures of every page, without a window: for the documentation and for the tests
        public static int Pictures(string folder, double scale)
        {
            Directory.CreateDirectory(folder);
            string trial = Path.Combine(Path.GetTempPath(), "cartographer-pictures");
            var p = new Panel(new Place(Place.UsualDir, trial) { Trial = true });
            CompositionTarget.Rendering -= p.Turn;
            Action<string, double> shot = (name, at) =>
            {
                p.map.Progress = at;
                p.Content = null;
                var root = new Border { Child = p.sheet, Width = W, Height = H };
                TextElement.SetFontFamily(root, p.FontFamily);
                TextElement.SetFontSize(root, p.FontSize);
                TextElement.SetForeground(root, INK);
                root.Measure(new Size(W, H));
                root.Arrange(new Rect(0, 0, W, H));
                root.UpdateLayout();
                var r = new RenderTargetBitmap((int)Math.Round(W * scale), (int)Math.Round(H * scale), 96 * scale, 96 * scale, PixelFormats.Pbgra32);
                r.Render(root);
                var png = new PngBitmapEncoder();
                png.Frames.Add(BitmapFrame.Create(r));
                using (var f = File.Create(Path.Combine(folder, Words.Language + "-" + name + ".png"))) png.Save(f);
                var s = p.page.Content as FrameworkElement;
                if (s != null && s.DesiredSize.Height > H - 44 + .5) Console.Out.WriteLine("TOO TALL " + Words.Language + " " + name + " " + s.DesiredSize.Height);
                root.Child = null;
            };
            foreach (var language in new[] { "en", "fr" })
            {
                Words.Language = language;
                p.Welcome(); shot("1-welcome", .035);
                p.Licence(); shot("1b-licence", .035);
                var items = new[] { Item("done", Words.Of("s0")), Item("now", Words.Of("s1")), Item("", Words.Of("s2")), Item("", Words.Of("s3")) };
                items[2].Opacity = items[3].Opacity = .62;
                p.Show(.5, false, "t_draw", false, items[0], items[1], items[2], items[3], Row(Knob("small", Words.Of("stop"), () => { })), Note("nothing"));
                foreach (var at in new[] { .15, .33, .5, .7, .9 }) shot("2-drawing-" + (int)(at * 100), at);
                p.Show(.5, false, "t_draw", false, Item("done", Words.Of("s0")), Item("done", Words.Of("s1")), Item("now", Words.Of("s2")), Item("", Words.Of("s3")), Row(Knob("small", Words.Of("stop"), () => { })), Note("closeit"));
                shot("2b-waits", .86);
                p.Ready(true, false); shot("3-ready", 1);
                p.Ready(false, false); shot("3b-no-game", 1);
                p.Opening(null); shot("4-start", .5);
                var l = new List<UIElement>();
                foreach (var n in language == "fr" ? new[] { "Les ensembles li\u00e9s : change une ferme, toutes suivent", "Un seul fichier \u00e0 installer" } : new[] { "Linked sets: change one farm, all of them follow", "One file to install" }) l.Add(Item("done", n));
                l.Add(new Border { Child = Say(string.Format(Words.Of("fresh"), "0.3.0"), true), Margin = new Thickness(0, 12, 0, 0) });
                p.Show(1.6, false, "t_update", false, l.ToArray()); shot("4b-updated", 1.6);
                p.WentBack("0.3.0"); shot("4c-went-back", 1);
                foreach (var e in new[] { new Trouble("full", "C:", 412, 120), new Trouble("held", "The process cannot access the file 'node.exe'."), new Trouble("blocked", "node.exe") }) { p.Trouble1(e); shot("5-" + e.Key, .4); }
                p.Options(); shot("6-options", 1);
                p.AskRemove(); shot("7-remove", 1);
                p.map.Rolled = 1;
                p.Show(1, true, "t_gone", false, Say(Words.Of("bye")), Row(Knob("big", Words.Of("close"), () => { }))); shot("7b-gone", 1);
                p.map.Rolled = 0;
            }
            return 0;
        }

        void Trouble1(Trouble t) { Show(.4, true, "t_stop", false, Say(t.Said), Say(Words.Of("asbefore"), true), Row(Knob("big", Words.Of("retry"), () => { }), t.Key != "blocked" ? null : Knob("small", Words.Of("tell"), () => { }))); }
    }

    /// <summary>A drawing that a screen reader reads as a line of text.</summary>
    class Spoken : Decorator
    {
        protected override System.Windows.Automation.Peers.AutomationPeer OnCreateAutomationPeer() { return new Voice(this); }

        class Voice : System.Windows.Automation.Peers.FrameworkElementAutomationPeer
        {
            public Voice(FrameworkElement e) : base(e) { }
            protected override System.Windows.Automation.Peers.AutomationControlType GetAutomationControlTypeCore() { return System.Windows.Automation.Peers.AutomationControlType.Text; }
            protected override string GetClassNameCore() { return "Title"; }
        }
    }

    /// <summary>The folder window of Windows itself, the modern one, that the .NET Framework does not offer.</summary>
    static class Folder
    {
        public static string Ask(Window owner, string title, string start)
        {
            var d = new Microsoft.Win32.OpenFileDialog();      // borrowed only for its assembly: the folder window is made below
            GC.KeepAlive(d);
            var dialog = (IFileOpenDialog)new FileOpenDialog();
            dialog.SetOptions(0x20 | 0x40 | 0x800);      // folders, on a disk, that exist
            dialog.SetTitle(title);
            IShellItem item;
            var id = typeof(IShellItem).GUID;
            if (Directory.Exists(start) && SHCreateItemFromParsingName(start, IntPtr.Zero, ref id, out item) == 0) dialog.SetFolder(item);
            if (dialog.Show(new System.Windows.Interop.WindowInteropHelper(owner).Handle) != 0) return null;
            dialog.GetResult(out item);
            string path;
            item.GetDisplayName(0x80058000, out path);
            return path;
        }

        [System.Runtime.InteropServices.DllImport("shell32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
        static extern int SHCreateItemFromParsingName(string path, IntPtr context, ref Guid id, out IShellItem item);

        [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")]
        class FileOpenDialog { }

        [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
        interface IShellItem
        {
            void BindToHandler(IntPtr a, ref Guid b, ref Guid c, out IntPtr d);
            void GetParent(out IShellItem a);
            void GetDisplayName(uint a, [System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] out string b);
        }

        [System.Runtime.InteropServices.ComImport, System.Runtime.InteropServices.Guid("D57C7288-D4AD-4768-BE02-9D969532D960"), System.Runtime.InteropServices.InterfaceType(System.Runtime.InteropServices.ComInterfaceType.InterfaceIsIUnknown)]
        interface IFileOpenDialog
        {
            [System.Runtime.InteropServices.PreserveSig] int Show(IntPtr owner);
            void SetFileTypes(uint a, IntPtr b);
            void SetFileTypeIndex(uint a);
            void GetFileTypeIndex(out uint a);
            void Advise(IntPtr a, out uint b);
            void Unadvise(uint a);
            void SetOptions(uint a);
            void GetOptions(out uint a);
            void SetDefaultFolder(IShellItem a);
            void SetFolder(IShellItem a);
            void GetFolder(out IShellItem a);
            void GetCurrentSelection(out IShellItem a);
            void SetFileName([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] string a);
            void GetFileName([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] out string a);
            void SetTitle([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] string a);
            void SetOkButtonLabel([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] string a);
            void SetFileNameLabel([System.Runtime.InteropServices.MarshalAs(System.Runtime.InteropServices.UnmanagedType.LPWStr)] string a);
            void GetResult(out IShellItem a);
        }
    }
}
