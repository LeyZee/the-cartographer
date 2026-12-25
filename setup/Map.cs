// Map.cs - the map that the compass draws while the files arrive. Everything is drawn by hand here: no picture, sharp at any size of screen.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Windows;
using System.Windows.Media;

namespace Cartographer
{
    /// <summary>330 x 430. Progress goes from 0 (blank) to 1 (finished), then to 2 (a new road).</summary>
    class Map : FrameworkElement
    {
        const double W = 330, H = 430, ROLLED = 196;
        static readonly CultureInfo C = CultureInfo.InvariantCulture;
        double progress, rolled;

        public double Progress
        {
            get { return progress; }
            set { progress = value; InvalidateVisual(); }
        }

        /// <summary>0: the whole sheet. 1: rolled up.</summary>
        public double Rolled
        {
            get { return rolled; }
            set { rolled = value; InvalidateVisual(); }
        }

        public Map()
        {
            Width = W;
            Height = H;
            IsHitTestVisible = false;
        }

        // ------------------------------------------------------------ inks
        static Brush Ink(string c, double opacity = 1)
        {
            var b = new SolidColorBrush((Color)ColorConverter.ConvertFromString(c));
            b.Opacity = opacity;
            b.Freeze();
            return b;
        }

        static Pen Line(string c, double w, double opacity = 1)
        {
            var p = new Pen(Ink(c, opacity), w);
            p.StartLineCap = p.EndLineCap = PenLineCap.Round;
            p.LineJoin = PenLineJoin.Round;
            p.Freeze();
            return p;
        }

        static Geometry Shape(string d)
        {
            var g = Geometry.Parse(d);
            g.Freeze();
            return g;
        }

        static double Chance(double n)
        {
            double h = Math.Sin(n * 127.1 + 11.7) * 43758.5453;
            return h - Math.Floor(h);
        }

        // ------------------------------------------------------------ a line that is drawn little by little
        class Stroke
        {
            readonly List<Point> points = new List<Point>();
            readonly List<double> far = new List<double>();
            public readonly double From, To;

            public Stroke(string d, double from, double to)
            {
                From = from;
                To = to;
                var flat = Geometry.Parse(d).GetFlattenedPathGeometry(0.05, ToleranceType.Absolute);
                foreach (var f in flat.Figures)
                {
                    Add(f.StartPoint);
                    foreach (var s in f.Segments)
                    {
                        var many = s as PolyLineSegment;
                        if (many != null) foreach (var p in many.Points) Add(p);
                        var one = s as LineSegment;
                        if (one != null) Add(one.Point);
                    }
                }
            }

            void Add(Point p)
            {
                far.Add(points.Count == 0 ? 0 : far[far.Count - 1] + (p - points[points.Count - 1]).Length);
                points.Add(p);
            }

            public double Share(double p) { return Between(p, From, To); }

            public Point At(double share)
            {
                double d = share * far[far.Count - 1];
                int i = 1;
                while (i < far.Count - 1 && far[i] < d) i++;
                double part = (d - far[i - 1]) / Math.Max(1e-9, far[i] - far[i - 1]);
                return points[i - 1] + (points[i] - points[i - 1]) * Math.Max(0, Math.Min(1, part));
            }

            public void Draw(DrawingContext dc, double p, params Pen[] pens)
            {
                double share = Share(p);
                if (share <= 0) return;
                double d = share * far[far.Count - 1];
                var g = new StreamGeometry();
                using (var c = g.Open())
                {
                    c.BeginFigure(points[0], false, false);
                    for (int i = 1; i < points.Count && far[i] < d; i++) c.LineTo(points[i], true, true);
                    c.LineTo(At(share), true, true);
                }
                g.Freeze();
                foreach (var pen in pens) dc.DrawGeometry(null, pen, g);
            }

            /// <summary>Where this line passes closest to another one, and the way it goes there.</summary>
            public Point Meets(Stroke other, out Vector way)
            {
                double best = 1e9;
                int k = 1;
                for (int i = 1; i < points.Count; i++)
                    foreach (var q in other.points)
                    {
                        double d = (points[i] - q).LengthSquared;
                        if (d < best) { best = d; k = i; }
                    }
                way = points[Math.Min(points.Count - 1, k + 3)] - points[Math.Max(0, k - 3)];
                way.Normalize();
                return points[k];
            }

            /// <summary>The share of the line that lies before this point.</summary>
            public double ShareAt(Point p)
            {
                int k = 0;
                for (int i = 1; i < points.Count; i++) if ((points[i] - p).LengthSquared < (points[k] - p).LengthSquared) k = i;
                return far[k] / far[far.Count - 1];
            }
        }

        static double Between(double p, double a, double b) { return Math.Max(0, Math.Min(1, (p - a) / (b - a))); }

        // ------------------------------------------------------------ what stands on the map
        class Thing
        {
            public double At, Y;
            public Action<DrawingContext> Draw;
        }

        static readonly Pen EDGE = Line("#4a3120", 1.3), TREE = Line("#3e4a2a", .9), TRUNK = Line("#4a3120", 1.4), WALL = Line("#342114", 1.2);
        static readonly Brush LIGHT = Ink("#e6d2a4"), SHADE = Ink("#a4815a"), SNOW = Ink("#fffaf0"), SHADOW = Ink("#5c4632", .25);
        static readonly Brush LEAF1 = Ink("#7d8d55"), LEAF2 = Ink("#6b7d49");

        static Action<DrawingContext> Mountain(double x, double y, double s, double n)
        {
            double w = s * (.92 + Chance(n) * .16), h = s * (1.05 + Chance(n + 5) * .3), c = (Chance(n + 9) - .5) * .22;
            Func<bool, double[], Geometry> poly = (closed, l) =>
            {
                var g = new StreamGeometry();
                using (var k = g.Open())
                    for (int i = 0; i < l.Length; i += 2)
                    {
                        var p = new Point(x + l[i] * w, y - l[i + 1] * h);
                        if (i == 0) k.BeginFigure(p, closed, closed);
                        else k.LineTo(p, true, true);
                    }
                g.Freeze();
                return g;
            };
            var body = poly(true, new[] { -1, 0, -.62, .42, -.4, .5, -.14 + c, .92, c, 1, .2 + c, .8, .45, .55, .6, .3, 1, 0 });
            var dark = poly(true, new[] { c, 1, .2 + c, .8, .45, .55, .6, .3, 1, 0, .22, 0, .3, .28, .05, .5, .12, .72 });
            var white = poly(true, new[] { -.14 + c, .92, c, 1, .2 + c, .8, .08, .74, 0, .82, -.12, .7, -.27, .72 });
            var lines = new[] {
                poly(false, new[] { -1, 0, -.62, .42, -.4, .5, -.14 + c, .92, c, 1, .2 + c, .8, .45, .55, .6, .3, 1, 0 }),
                poly(false, new[] { .3, .28, .05, .5 }), poly(false, new[] { -.5, .2, -.32, .34 }), poly(false, new[] { .55, .12, .45, .28 })
            };
            return dc =>
            {
                dc.DrawGeometry(LIGHT, null, body);
                dc.DrawGeometry(SHADE, null, dark);
                if (s > 25) dc.DrawGeometry(SNOW, null, white);
                foreach (var l in lines) dc.DrawGeometry(null, EDGE, l);
            };
        }

        static Action<DrawingContext> Tree(double x, double y, double n)
        {
            double s = 5.2 + Chance(n) * 2;
            string d = string.Format(C, "M{0} {1} c{2} 1 {2} {3} {4} {5} c0.4 {6} {7} {6} {8} 0 c{9} 0 {10} {11} {12} {13} z",
                x, y - 2, -s, -s, -s * .45, -s * 1.05, -s * .7, s * .9, s * .95, s * .7, s * .5, s * 1.1, -s * .5, s * 1.05);
            var crown = Shape(d);
            var leaf = Chance(n + 3) > .5 ? LEAF1 : LEAF2;
            return dc =>
            {
                dc.DrawEllipse(SHADOW, null, new Point(x + 1.5, y + .6), s * .9, 1.7);
                dc.DrawLine(TRUNK, new Point(x, y), new Point(x, y - 3));
                dc.DrawGeometry(leaf, TREE, crown);
            };
        }

        static readonly Geometry T1 = Shape("M-13 0 v-9 h4 v3 h5 v-3 h8 v3 h5 v-3 h4 V0 z"), T2 = Shape("M-5 -9 v-9 H4 v9 z"), T3 = Shape("M-7 -18 L-0.5 -27 L6 -18 z"),
            T4 = Shape("M-2 0 v-4 a2 2 0 0 1 4 0 v4 z"), T5 = Shape("M-0.5 -27 v-7 l8 2.5 l-8 2.5");

        static Action<DrawingContext> Town(double x, double y, double size)
        {
            return dc =>
            {
                dc.PushTransform(new MatrixTransform(size, 0, 0, size, x, y));
                dc.DrawGeometry(Ink("#f4e6c2"), WALL, T1);
                dc.DrawGeometry(Ink("#e9d5a6"), WALL, T2);
                dc.DrawGeometry(Ink("#a83329"), WALL, T3);
                dc.DrawGeometry(Ink("#342114"), WALL, T4);
                dc.DrawGeometry(Ink("#d9a441"), WALL, T5);
                dc.Pop();
            };
        }

        // ------------------------------------------------------------ the map itself, and the moment of each thing
        // Hautepierre comes first: the road leaves from its gate, crosses the pass, then the river by a bridge, down to Aubercourt.
        const double TOWN2 = .64;
        static readonly string ROAD = "M178 63 C172 84 186 100 173 126 S152 178 166 214 S176 270 161 312";
        static readonly Stroke River = new Stroke("M226 214 C198 214 186 236 158 240 S118 258 102 284 S58 318 8 328", .26, .4);
        static readonly Stroke Whole = new Stroke(ROAD, 0, 1);
        static readonly Point Bridge;
        static readonly Vector Way;
        static readonly double BridgeShare;
        static readonly Stroke South = new Stroke("M161 312 C176 344 160 372 168 424", .64, .74);
        static readonly Stroke Mill = new Stroke("M161 312 C140 330 122 326 98 344", .75, .82);
        static readonly Stroke New = new Stroke("M174 313 C204 326 236 326 266 316 S300 330 312 352", 1, 1.9);
        static readonly Geometry Lake = Shape("M238 196 c14 -13 47 -14 58 2 s-3 33 -24 35 s-47 -3 -48 -17 c0 -8 6 -13 14 -20 z");
        static readonly Geometry Ripples = Shape("M246 206 q8 -4 16 0 M260 218 q8 -4 16 0");
        static readonly List<Thing> Things = new List<Thing>();
        static readonly object[][] Names = {
            new object[] { .1, 194.0, 44.0, "Hautepierre" }, new object[] { .7, 187.0, 288.0, "Aubercourt" }, new object[] { .84, 20.0, 352.0, "Vieux-Moulin" }
        };

        static void Put(double at, double y, Action<DrawingContext> draw) { Things.Add(new Thing { At = at, Y = y, Draw = draw }); }

        static void Wood(double cx, double cy, double rx, double ry, int n, double at)
        {
            for (int i = 0; i < n; i++)
            {
                double a = Chance(i + cx) * 6.283, r = Math.Sqrt(Chance(i * 3 + cy));
                double x = cx + Math.Cos(a) * rx * r, y = cy + Math.Sin(a) * ry * r;
                Put(at + i / (double)n * .16, y, Tree(x, y, i + cx));
            }
        }

        static Map()
        {
            Bridge = Whole.Meets(River, out Way);
            BridgeShare = Whole.ShareAt(Bridge);
            Put(0, 62, Town(178, 62, .8));
            // a high range in the west, lower hills in the east, and a real pass between them
            double[][] M = {
                new[] { 84.0, 104, 43 }, new[] { 34.0, 112, 33 }, new[] { 122.0, 122, 27 }, new[] { 58.0, 138, 36 }, new[] { 16.0, 148, 24 }, new[] { 100.0, 152, 30 }, new[] { 62.0, 166, 20 }, new[] { 134.0, 160, 15 },
                new[] { 272.0, 110, 30 }, new[] { 308.0, 118, 22 }, new[] { 232.0, 114, 20 }, new[] { 284.0, 134, 28 }, new[] { 244.0, 140, 22 }, new[] { 316.0, 148, 18 }, new[] { 212.0, 146, 13 }
            };
            for (int i = 0; i < M.Length; i++) Put(.05 + i * .012, M[i][1], Mountain(M[i][0], M[i][1], M[i][2], i + 1));
            Put(TOWN2, 312, Town(161, 312, 1.05));
            Put(.82, 344, Town(90, 346, .7));
            Wood(60, 212, 42, 17, 23, .5);
            Wood(262, 268, 42, 18, 22, .56);
            Wood(66, 402, 48, 12, 22, .7);
            Wood(250, 394, 46, 20, 24, .74);
            Things.Sort((a, b) => a.Y.CompareTo(b.Y));
        }

        const double R0 = .04, R1 = .26, B0 = .42, B1 = .46, R2 = .64;

        /// <summary>How much of the great road is drawn: it waits at the river until its bridge stands.</summary>
        static double Road(double p)
        {
            double bank = BridgeShare - .035;
            return p < B1 ? bank * Between(p, R0, R1) : bank + (1 - bank) * Between(p, B1, R2);
        }

        /// <summary>Where the compass is, and how high it is lifted from the sheet.</summary>
        static bool Compass(double p, out Point at, out double lift)
        {
            lift = 0;
            at = new Point();
            if (p >= .97 && p <= 1) return false;
            if (p > 1) { at = New.At(New.Share(p)); return p < 1.95; }
            // each stroke, then a hop to the start of the next one
            var steps = new List<Tuple<double, double, Func<double, Point>>>();
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(R0, R1, s => Whole.At(Road(p))));
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(River.From + .02, River.To, s => River.At(River.Share(p))));
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(B0, R2, s => Whole.At(Road(p))));
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(South.From + .01, South.To, s => South.At(South.Share(p))));
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(Mill.From + .01, Mill.To, s => Mill.At(Mill.Share(p))));
            steps.Add(Tuple.Create<double, double, Func<double, Point>>(.86, .97, s => new Point(232 + s * 30, 372)));
            Point last = Whole.At(0);
            double end = 0;
            foreach (var s in steps)
            {
                if (p < s.Item1)
                {
                    double t = Between(p, end, s.Item1);
                    double keep = p;
                    p = s.Item1;
                    Point next = s.Item3(0);
                    p = keep;
                    t = t * t * (3 - 2 * t);
                    at = last + (next - last) * t;
                    lift = Math.Sin(t * Math.PI) * 9;
                    return true;
                }
                if (p <= s.Item2) { at = s.Item3(Between(p, s.Item1, s.Item2)); return true; }
                double now = p;
                p = s.Item2;
                last = s.Item3(1);
                p = now;
                end = s.Item2;
            }
            at = last;
            return true;
        }

        static readonly Pen BANK = Line("#3f5c60", 8.5), WATER = Line("#8fb0ad", 5.8), SHORE = Line("#3f5c60", 1.4), FOAM = Line("#e8f0e4", 1.2), RUT = Line("#5a3a20", 5), DUST = Line("#c0935c", 2.6), RED = Line("#8e2820", 3.4), GRID = Line("#6a4c33", 1, .13), ROD = Line("#2a170b", 1);
        static readonly Brush PAPER = Ink("#efdfb8"), BLUE = Ink("#8fb0ad"), DROP = Ink("#342114", .18), GOLD = Ink("#d9b464"), GOLD2 = Ink("#b28434"), STEEL = Ink("#e9e4d6"), RUBY = Ink("#8e2820"), INK = Ink("#342114"), HALO = Ink("#efdfb8"), STONE = Ink("#d8c49a");
        static readonly Brush WOOD = Wooden(), AGE = Aged();
        static readonly Typeface HAND = new Typeface(new FontFamily("Palatino Linotype, Georgia"), FontStyles.Italic, FontWeights.Normal, FontStretches.Normal);

        static Brush Wooden()
        {
            var b = new LinearGradientBrush();
            b.StartPoint = new Point(0, 0);
            b.EndPoint = new Point(0, 1);
            b.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#8a5a34"), 0));
            b.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#6b4022"), .45));
            b.GradientStops.Add(new GradientStop((Color)ColorConverter.ConvertFromString("#3f2413"), 1));
            b.Freeze();
            return b;
        }

        static Brush Aged()
        {
            var b = new RadialGradientBrush();
            b.RadiusX = b.RadiusY = .75;
            b.GradientStops.Add(new GradientStop(Color.FromArgb(0, 0x7a, 0x52, 0x27), .6));
            b.GradientStops.Add(new GradientStop(Color.FromArgb(76, 0x7a, 0x52, 0x27), 1));
            b.Freeze();
            return b;
        }

        protected override void OnRender(DrawingContext dc)
        {
            double p = progress, h = H + (ROLLED - H) * rolled, top = (H - h) / 2, rod = 13 + 10 * rolled;
            dc.PushTransform(new TranslateTransform(0, top));
            dc.DrawRectangle(DROP, null, new Rect(3, 10, W, h - 12));
            dc.PushClip(new RectangleGeometry(new Rect(0, 8, W, Math.Max(1, h - 16))));
            dc.DrawRectangle(PAPER, null, new Rect(0, 0, W, H));
            for (double y = 72; y < H; y += 71) dc.DrawLine(GRID, new Point(0, y), new Point(W, y));
            for (double x = 66; x < W; x += 66) dc.DrawLine(GRID, new Point(x, 0), new Point(x, H));
            double lake = Between(p, .24, .3);
            if (lake > 0)
            {
                dc.PushOpacity(lake);
                dc.DrawGeometry(BLUE, SHORE, Lake);
                dc.DrawGeometry(null, FOAM, Ripples);
                dc.Pop();
            }
            River.Draw(dc, p, BANK, WATER);
            if (p >= R0) new Stroke(ROAD, 0, 1).Draw(dc, Road(p), RUT, DUST);
            South.Draw(dc, p, RUT, DUST);
            Mill.Draw(dc, p, RUT, DUST);
            DrawBridge(dc, Between(p, B0, B1));
            if (p > 1) New.Draw(dc, p, RED);
            foreach (var t in Things)
            {
                double v = Between(p, t.At, t.At + .035);
                if (t.At <= 0) v = 1;
                if (v <= 0) continue;
                if (v < 1) { dc.PushOpacity(v); dc.PushTransform(new TranslateTransform(0, (1 - v) * 5)); }
                t.Draw(dc);
                if (v < 1) { dc.Pop(); dc.Pop(); }
            }
            foreach (var n in Names) Label(dc, (string)n[3], (double)n[1], (double)n[2], Between(p, (double)n[0], (double)n[0] + .05));
            dc.DrawRectangle(AGE, null, new Rect(0, 0, W, H));
            dc.Pop();
            dc.DrawRoundedRectangle(WOOD, ROD, new Rect(-7, 0, W + 14, 13), 6.5, 6.5);
            dc.DrawRoundedRectangle(WOOD, ROD, new Rect(-7, h - 13, W + 14, rod), rod / 2, rod / 2);
            dc.Pop();
            Point at;
            double lift;
            if (rolled < .01 && Compass(p, out at, out lift)) DrawCompass(dc, at, lift);
        }

        /// <summary>Two stone walls and the way between them, square to the river.</summary>
        static void DrawBridge(DrawingContext dc, double v)
        {
            if (v <= 0) return;
            dc.PushOpacity(v);
            dc.PushTransform(new MatrixTransform(Way.X, Way.Y, -Way.Y, Way.X, Bridge.X, Bridge.Y));
            dc.DrawRectangle(STONE, WALL, new Rect(-8, -5.2, 16, 10.4));
            dc.DrawRectangle(Ink("#c0935c"), null, new Rect(-9, -1.9, 18, 3.8));
            for (int i = -1; i <= 1; i++) foreach (int s in new[] { -1, 1 }) dc.DrawLine(Line("#342114", .8, .6), new Point(i * 4, s * 5), new Point(i * 4, s * 2.6));
            dc.Pop();
            dc.Pop();
        }

        static void Label(DrawingContext dc, string name, double x, double y, double v)
        {
            if (v <= 0) return;
            var t = new FormattedText(name, CultureInfo.InvariantCulture, FlowDirection.LeftToRight, HAND, 16, INK);
            var g = t.BuildGeometry(new Point(x, y - t.Baseline + 16));
            dc.PushOpacity(v);
            dc.DrawGeometry(null, new Pen(HALO, 4) { LineJoin = PenLineJoin.Round }, g);
            dc.DrawGeometry(INK, null, g);
            dc.Pop();
        }

        static readonly Geometry C1 = Shape("M4 3 L46 6 l-3 -6 z"), C2 = Shape("M0 0 L17 -66 l7 2 z"), C3 = Shape("M42 -3 L20 -66 l7 -1 z"), C4 = Shape("M0 0 l4 -15 l3 1 z M42 -3 l-6 -14 l4 -1 z"),
            C5 = Shape("M9 -37 q10 -7 21 -2"), C6 = Shape("M20 -73 l1 -9 h4 l0 9 z");

        static void DrawCompass(DrawingContext dc, Point at, double lift)
        {
            dc.PushTransform(new TranslateTransform(at.X, at.Y));
            dc.PushTransform(new RotateTransform(10 + 24 * Math.Max(0, Math.Min(1, (96 - at.Y) / 34))));      // it leans near the top, so as to stay on the sheet
            dc.PushTransform(new TranslateTransform(lift, lift * .6));
            dc.DrawGeometry(Ink("#342114", .16), null, C1);
            dc.Pop();
            dc.PushTransform(new TranslateTransform(0, -lift));
            dc.DrawGeometry(GOLD, ROD, C2);
            dc.DrawGeometry(GOLD2, ROD, C3);
            dc.DrawGeometry(STEEL, ROD, C4);
            dc.DrawGeometry(null, Line("#2a170b", 2.2), C5);
            dc.DrawGeometry(GOLD2, ROD, C6);
            dc.DrawEllipse(GOLD, ROD, new Point(22, -67), 6.5, 6.5);
            dc.DrawEllipse(RUBY, ROD, new Point(22, -67), 2.2, 2.2);
            dc.Pop();
            dc.Pop();
            dc.Pop();
        }
    }
}
