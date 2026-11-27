using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using Object = UnityEngine.Object;

namespace GameStudio.Editor
{
    /// <summary>
    /// UI check in Edit Mode, without starting the game: draws one popup prefab, or the screen canvases of one scene, on a
    /// fixed screen (1280x720 by default) in a preview scene, saves a PNG and runs <see cref="UiAudit"/> on it. Nothing
    /// is saved: the prefab and the scene are only read, the copies live in the preview scene and are closed.
    ///
    /// Run it with <c>node Tools/ui-check.mjs "Popup Shop" "Assets/Scenes/Main UI.unity"</c> (the open Editor, or Unity
    /// in batch mode when no Editor has the project open). The canvas is scaled as the game's Canvas Scaler would at that
    /// screen size (reference resolution and match from the first build scene, or <c>referenceResolution</c> and
    /// <c>screenMatch</c> in <c>ProjectSettings/UiAudit.json</c>). What only runs in Play Mode is not drawn: Awake and
    /// Start, a popup's open animation and its runtime fit to the safe area, text filled in by code.
    /// </summary>
    public static class UiPrefabCheck
    {
        /// <summary>Checks one target: a prefab path or name, or a scene path or name. <paramref name="show"/> and
        /// <paramref name="hide"/> are comma-separated object names set active or inactive on the copy first. Writes
        /// dir/name.png and dir/name.txt; returns "OK ..." / "N fault(s) ..." / "NOT ASSESSED ..." / "FAIL ...".</summary>
        public static string Run(string target, int w, int h, string dir, string name, string show = "", string hide = "")
        {
            if (w < 16 || h < 16) return "FAIL size " + w + "x" + h;
            string path = Resolve(target);
            if (path == null) return "FAIL no prefab or scene named '" + target + "' (give its path, or see UiPrefabCheck.List())";
            Directory.CreateDirectory(dir);

            var preview = EditorSceneManager.NewPreviewScene();
            var rt = new RenderTexture(w, h, 24, RenderTextureFormat.ARGB32);
            Scene opened = default;
            try
            {
                var cam = new GameObject("UiCheck Camera").AddComponent<Camera>();
                SceneManager.MoveGameObjectToScene(cam.gameObject, preview);
                cam.scene = preview;
                cam.orthographic = true;
                cam.orthographicSize = h / 2f;
                cam.transform.position = new Vector3(0, 0, -100);
                cam.nearClipPlane = 0.1f;
                cam.farClipPlane = 1000f;
                cam.clearFlags = CameraClearFlags.SolidColor;
                cam.backgroundColor = new Color(0.16f, 0.16f, 0.16f, 1);
                cam.targetTexture = rt;

                float scale = ScaleFactor(w, h, out string scaleNote);
                var roots = new List<Transform>();
                if (path.EndsWith(".prefab", StringComparison.OrdinalIgnoreCase))
                {
                    var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(path);
                    var canvas = MakeCanvas(preview, cam, w, h, scale, "UiCheck Canvas");
                    var inst = (GameObject)PrefabUtility.InstantiatePrefab(prefab, preview);
                    inst.transform.SetParent(canvas.transform, false);
                    inst.SetActive(true);
                    roots.Add(inst.transform);
                }
                else
                {
                    var scene = SceneManager.GetSceneByPath(path);
                    if (!scene.isLoaded) { scene = opened = EditorSceneManager.OpenScene(path, OpenSceneMode.Additive); }
                    foreach (var go in scene.GetRootGameObjects())
                        foreach (var c in go.GetComponentsInChildren<Canvas>(true).Where(c => c.isRootCanvas || c.transform.parent == null))
                        {
                            if (c.renderMode == RenderMode.WorldSpace || !c.gameObject.activeSelf) continue;
                            var copy = Object.Instantiate(c.gameObject);
                            copy.name = c.gameObject.name;
                            SceneManager.MoveGameObjectToScene(copy, preview);
                            Fit(copy.GetComponent<Canvas>(), cam, w, h, scale);
                            roots.Add(copy.transform);
                        }
                    if (roots.Count == 0) return "NOT ASSESSED: " + path + " has no screen canvas";
                }
                string toggled = Toggle(roots, show, true) + Toggle(roots, hide, false);

                Canvas.ForceUpdateCanvases();
                cam.Render();
                var prev = RenderTexture.active;
                RenderTexture.active = rt;
                var tex = new Texture2D(w, h, TextureFormat.RGB24, false);
                tex.ReadPixels(new Rect(0, 0, w, h), 0, 0);
                tex.Apply();
                RenderTexture.active = prev;
                File.WriteAllBytes(Path.Combine(dir, name + ".png"), tex.EncodeToPNG());
                Object.DestroyImmediate(tex);

                var parts = roots.Select(r => (r, UiAudit.Run(r, new Rect(0, 0, w, h)))).ToList();
                string report = Merge(parts);
                string head = path + " at " + w + "x" + h + ", " + scaleNote + toggled;
                File.WriteAllText(Path.Combine(dir, name + ".txt"), report + "\n" + head + "\n");
                return report;
            }
            catch (Exception e)
            {
                return "FAIL " + e.GetType().Name + ": " + e.Message;
            }
            finally
            {
                ReleaseTexture(rt);
                EditorSceneManager.ClosePreviewScene(preview);
                if (opened.IsValid()) EditorSceneManager.CloseScene(opened, true);
            }
        }

        static void ReleaseTexture(RenderTexture rt)
        {
            rt.Release();
            Object.DestroyImmediate(rt);
        }

        /// <summary>The default targets: every prefab whose name starts with the popup prefix, then the enabled build
        /// scenes. One path per line.</summary>
        public static string List()
        {
            var prefix = UiAudit.LoadedSettings().popupPrefix;
            var prefabs = AssetDatabase.FindAssets("t:Prefab", new[] { "Assets" }).Select(AssetDatabase.GUIDToAssetPath)
                .Where(p => p.StartsWith("Assets/") && Path.GetFileName(p).StartsWith(prefix))
                .Where(p => !p.Contains("/Plugins/") && !p.Contains("/Samples/")).OrderBy(p => p);
            var scenes = EditorBuildSettings.scenes.Where(s => s.enabled).Select(s => s.path);
            return string.Join("\n", prefabs.Concat(scenes));
        }

        /// <summary>A prefab or scene path for a path or a file name (without extension).</summary>
        public static string Resolve(string target)
        {
            target = (target ?? "").Trim().Replace('\\', '/');
            if (target.Length == 0) return null;
            if ((target.EndsWith(".prefab") || target.EndsWith(".unity")) && File.Exists(target)) return target;
            string bare = Path.GetFileNameWithoutExtension(target);
            foreach (var kind in new[] { "t:Prefab", "t:Scene" })
            {
                var hits = AssetDatabase.FindAssets(kind + " " + bare, new[] { "Assets" }).Select(AssetDatabase.GUIDToAssetPath)
                    .Where(p => Path.GetFileNameWithoutExtension(p).Equals(bare, StringComparison.OrdinalIgnoreCase)).ToList();
                if (hits.Count > 0) return hits.OrderBy(p => p.Contains("/Plugins/") ? 1 : 0).First();
            }
            return null;
        }

        /// <summary>A file name for a target: "Popup Shop" -> "popup-shop".</summary>
        public static string NameOf(string target) =>
            Regex.Replace(Path.GetFileNameWithoutExtension(target.Replace('\\', '/')).ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');

        static Canvas MakeCanvas(Scene scene, Camera cam, int w, int h, float scale, string name)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Canvas));
            SceneManager.MoveGameObjectToScene(go, scene);
            var canvas = go.GetComponent<Canvas>();
            Fit(canvas, cam, w, h, scale);
            return canvas;
        }

        // A world-space canvas the camera sees as exactly w x h pixels, at the size the Canvas Scaler would give it.
        static void Fit(Canvas canvas, Camera cam, int w, int h, float scale)
        {
            canvas.renderMode = RenderMode.WorldSpace;
            canvas.worldCamera = cam;
            var rt = (RectTransform)canvas.transform;
            rt.anchorMin = rt.anchorMax = rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(w / scale, h / scale);
            rt.localScale = Vector3.one * scale;
            rt.localRotation = Quaternion.identity;
            rt.position = Vector3.zero;
        }

        // Canvas Scaler math (Scale With Screen Size) for a w x h screen.
        static float ScaleFactor(int w, int h, out string note)
        {
            var cfg = UiAudit.LoadedSettings();
            Vector2 reference = new Vector2(900, 1600);
            string match = cfg.screenMatch;
            string from = "ProjectSettings/UiAudit.json";
            var m = Regex.Match(cfg.referenceResolution ?? "", @"^(\d+)x(\d+)$");
            if (m.Success) reference = new Vector2(float.Parse(m.Groups[1].Value), float.Parse(m.Groups[2].Value));
            if (!m.Success || string.IsNullOrEmpty(match))
            {
                var scene = EditorBuildSettings.scenes.FirstOrDefault(s => s.enabled && File.Exists(s.path));
                string yaml = scene != null ? File.ReadAllText(scene.path) : "";
                var r = Regex.Match(yaml, @"m_ReferenceResolution: \{x: ([\d.]+), y: ([\d.]+)\}");
                var mode = Regex.Match(yaml, @"m_ScreenMatchMode: (\d)");
                var mw = Regex.Match(yaml, @"m_MatchWidthOrHeight: ([\d.]+)");
                from = scene != null && r.Success ? scene.path : "defaults (no Canvas Scaler found)";
                if (!m.Success && r.Success) reference = new Vector2(float.Parse(r.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture), float.Parse(r.Groups[2].Value, System.Globalization.CultureInfo.InvariantCulture));
                if (string.IsNullOrEmpty(match))
                    match = !mode.Success ? "expand" : mode.Groups[1].Value == "1" ? "expand" : mode.Groups[1].Value == "2" ? "shrink" : (mw.Success ? mw.Groups[1].Value : "0");
            }
            float sx = w / reference.x, sy = h / reference.y, s;
            if (match == "expand") s = Mathf.Min(sx, sy);
            else if (match == "shrink") s = Mathf.Max(sx, sy);
            else
            {
                float t = float.TryParse(match, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var v) ? Mathf.Clamp01(v) : 0;
                s = Mathf.Pow(2, Mathf.Lerp(Mathf.Log(sx, 2), Mathf.Log(sy, 2), t));
            }
            note = "reference " + reference.x + "x" + reference.y + " " + match + " (" + from + "), scale " + s.ToString("0.###");
            return s;
        }

        static string Toggle(List<Transform> roots, string names, bool on)
        {
            if (string.IsNullOrWhiteSpace(names)) return "";
            var done = new List<string>();
            foreach (var n in names.Split(',').Select(x => x.Trim()).Where(x => x.Length > 0))
            {
                var hits = roots.SelectMany(r => r.GetComponentsInChildren<Transform>(true)).Where(t => t.name == n).ToList();
                foreach (var t in hits)
                {
                    t.gameObject.SetActive(on);
                    if (on) for (var p = t.parent; p != null; p = p.parent) p.gameObject.SetActive(true);
                }
                done.Add((on ? "shown " : "hidden ") + n + (hits.Count == 0 ? " (not found)" : ""));
            }
            return "; " + string.Join(", ", done);
        }

        static string Merge(List<(Transform root, string report)> parts)
        {
            if (parts.Count == 1) return parts[0].report;
            var faults = new List<string>();
            int graphics = 0, assessed = 0;
            foreach (var (root, report) in parts)
            {
                var lines = report.Split('\n');
                if (lines[0].StartsWith("NOT ASSESSED")) continue;
                assessed++;
                var g = Regex.Match(lines[0], @"\((\d+) graphics");
                if (g.Success) graphics += int.Parse(g.Groups[1].Value);
                faults.AddRange(lines.Skip(1).Where(l => l.Length > 0).Select(l => root.name + ": " + l));
            }
            if (assessed == 0) return parts[0].report;
            int count = faults.Count(l => !l.Contains(": NOTE") && !Regex.IsMatch(l, @": \d+ note\(s\)$"));
            return (count == 0 ? "OK (" + assessed + " canvases, no layout faults)" : count + " fault(s)") + (faults.Count > 0 ? "\n" + string.Join("\n", faults) : "");
        }

        /// <summary>Batch mode entry: <c>Unity -batchmode -projectPath . -executeMethod GameStudio.Editor.UiPrefabCheck.Batch
        /// -uiCheck "Popup Shop|Assets/Scenes/Main UI.unity" (or -uiCheckAll) -uiSize 1280x720 -uiOut Logs/ui-check
        /// [-uiShow a,b] [-uiHide c]</c>. Prints one line per target and exits 1 when any target has a fault or fails.</summary>
        public static void Batch()
        {
            var a = Environment.GetCommandLineArgs();
            string Arg(string k) { int i = Array.IndexOf(a, k); return i >= 0 && i + 1 < a.Length ? a[i + 1] : null; }
            var size = Regex.Match(Arg("-uiSize") ?? "1280x720", @"^(\d+)x(\d+)$");
            int w = size.Success ? int.Parse(size.Groups[1].Value) : 1280, h = size.Success ? int.Parse(size.Groups[2].Value) : 720;
            string dir = Arg("-uiOut") ?? "Logs/ui-check";
            var targets = a.Contains("-uiCheckAll") ? List().Split('\n').Where(t => t.Length > 0).ToArray()
                : (Arg("-uiCheck") ?? "").Split('|').Where(t => t.Trim().Length > 0).ToArray();
            int bad = 0;
            var summary = new List<string>();
            foreach (var t in targets)
            {
                string r = Run(t, w, h, dir, NameOf(t), Arg("-uiShow") ?? "", Arg("-uiHide") ?? "");
                bool ok = r.StartsWith("OK");
                if (!ok && !r.StartsWith("NOT ASSESSED")) bad++;
                summary.Add((ok ? "ok   " : r.StartsWith("NOT") ? "skip " : "FAIL ") + t + ": " + r.Split('\n')[0] + " -> " + dir + "/" + NameOf(t) + ".png");
                summary.AddRange(r.Split('\n').Skip(1).Take(30).Select(l => "     " + l));
            }
            Directory.CreateDirectory(dir);
            File.WriteAllText(Path.Combine(dir, "summary.txt"), string.Join("\n", summary) + "\n");
            Debug.Log("UI-CHECK\n" + string.Join("\n", summary));
            EditorApplication.Exit(bad > 0 || targets.Length == 0 ? 1 : 0);
        }
    }
}
