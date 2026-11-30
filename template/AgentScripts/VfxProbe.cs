using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

// Measures a VFX prefab without Play Mode, for the vfx skill (.claude/skills/vfx/SKILL.md, step 5).
// Simulates every Particle System of the prefab in a preview scene, frame by frame, and reports how far particles
// reach from the root (half extents in root units), the peak live particle count and settings worth a look.
// Observations only: the skill judges them against the effect's spec.
//   unity --proxy-disable command run_script --file AgentScripts/VfxProbe.cs --entry VfxProbe.Check --args '["Assets/Vfx/Prefabs/vfx_hit.prefab"]' --timeout 120
//   VfxProbe.Measure with '["<prefab>", "3"]' measures at one root scale only.
// Not measured: Trails and Line renderers, stretched-billboard length, mesh particles' own bounds, sub-emitters
// that only fire on collision. The report names each one it finds as NOT MEASURED.
public static class VfxProbe
{
    private const float Step = 1f / 30f;
    private const float MaxWindow = 10f;

    /// <summary>Measures at root scale 1 and 3, so the report shows whether the effect scales linearly.</summary>
    public static string Check(string prefabPath)
    {
        var one = Run(prefabPath, 1f, out var error);
        if (one == null) return "FAIL: " + error;
        var three = Run(prefabPath, 3f, out error);
        if (three == null) return "FAIL: " + error;
        var sb = new StringBuilder();
        sb.AppendLine("VFX_PROBE " + prefabPath);
        AppendResult(sb, "scale 1", one);
        AppendResult(sb, "scale 3", three);
        var ratio = one.MaxHalf > 1e-4f ? three.MaxHalf / one.MaxHalf : 0f;
        // Both extents are already divided by their root scale, so an effect that scales with its root gives 1.00.
        sb.AppendLine("linearity: " + F(ratio) + " (scale-3 extent / 3, over the scale-1 extent; 1.00 means the effect scales with its root)");
        foreach (var note in one.Notes.Distinct()) sb.AppendLine("note: " + note);
        return sb.ToString();
    }

    /// <summary>Measures at one root scale (string, as run_script passes arguments).</summary>
    public static string Measure(string prefabPath, string scale)
    {
        var s = float.Parse(scale, CultureInfo.InvariantCulture);
        var r = Run(prefabPath, s, out var error);
        if (r == null) return "FAIL: " + error;
        var sb = new StringBuilder();
        sb.AppendLine("VFX_PROBE " + prefabPath);
        AppendResult(sb, "scale " + F(s), r);
        foreach (var note in r.Notes.Distinct()) sb.AppendLine("note: " + note);
        return sb.ToString();
    }

    private sealed class Result
    {
        public float HalfX, HalfY, MaxHalf, PeakAt, Window;
        public int PeakCount, Systems;
        public readonly List<string> Notes = new List<string>();
    }

    private static void AppendResult(StringBuilder sb, string label, Result r)
    {
        sb.AppendLine(label + ": halfX=" + F(r.HalfX) + " halfY=" + F(r.HalfY) + " (root units, divided by root scale)"
            + " peakParticles=" + r.PeakCount + " at t=" + F(r.PeakAt) + "s systems=" + r.Systems + " window=" + F(r.Window) + "s");
    }

    private static string F(float v) => v.ToString("0.000", CultureInfo.InvariantCulture);

    private static Result Run(string prefabPath, float rootScale, out string error)
    {
        error = null;
        var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(prefabPath);
        if (prefab == null) { error = "no prefab at " + prefabPath; return null; }

        var scene = EditorSceneManager.NewPreviewScene();
        var go = Object.Instantiate(prefab);
        SceneManager.MoveGameObjectToScene(go, scene);
        try
        {
            go.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
            go.transform.localScale = Vector3.one * rootScale;
            var systems = go.GetComponentsInChildren<ParticleSystem>(true);
            if (systems.Length == 0) { error = "no ParticleSystem in " + prefabPath; return null; }

            var r = new Result { Systems = systems.Length };
            Inspect(go, systems, r.Notes);

            var window = 0f;
            foreach (var ps in systems)
            {
                var m = ps.main;
                window = Mathf.Max(window, m.duration + m.startDelay.constantMax + m.startLifetime.constantMax);
            }
            r.Window = Mathf.Min(window, MaxWindow);
            if (window > MaxWindow) r.Notes.Add("window cut at " + MaxWindow + "s (duration + delay + lifetime is " + F(window) + "s)");

            // One fixed seed, so every restart below replays the same particles (the seed is set while stopped).
            foreach (var ps in systems)
            {
                ps.Stop(false, ParticleSystemStopBehavior.StopEmittingAndClear);
                ps.useAutoRandomSeed = false;
                ps.randomSeed = 12345;
            }
            var buffers = systems.ToDictionary(s => s, s => new ParticleSystem.Particle[Mathf.Max(1, s.main.maxParticles)]);
            for (var t = Step; t <= r.Window + 1e-4f; t += Step)
            {
                // Each system on its own, so systems outside the root's own hierarchy are simulated too.
                foreach (var ps in systems) ps.Simulate(t, false, true, true);
                var live = 0;
                foreach (var ps in systems)
                {
                    var n = ps.GetParticles(buffers[ps]);
                    live += n;
                    var m = ps.main;
                    var tr = ps.transform;
                    var scale = tr.lossyScale;
                    for (var i = 0; i < n; i++)
                    {
                        var p = buffers[ps][i];
                        Vector3 world;
                        switch (m.simulationSpace)
                        {
                            case ParticleSystemSimulationSpace.World: world = p.position; break;
                            case ParticleSystemSimulationSpace.Custom:
                                world = m.customSimulationSpace != null ? m.customSimulationSpace.TransformPoint(p.position) : p.position; break;
                            default: world = tr.TransformPoint(p.position); break;
                        }
                        var size = p.GetCurrentSize3D(ps);
                        var half = 0.5f * Mathf.Max(size.x * Mathf.Abs(scale.x), size.y * Mathf.Abs(scale.y));
                        r.HalfX = Mathf.Max(r.HalfX, (Mathf.Abs(world.x) + half) / rootScale);
                        r.HalfY = Mathf.Max(r.HalfY, (Mathf.Abs(world.y) + half) / rootScale);
                    }
                }
                if (live > r.PeakCount) { r.PeakCount = live; r.PeakAt = t; }
            }
            r.MaxHalf = Mathf.Max(r.HalfX, r.HalfY);
            if (r.PeakCount == 0) r.Notes.Add("no live particle in the window: nothing was measured (emission off, delay too long, or zero rate)");
            return r;
        }
        finally
        {
            Object.DestroyImmediate(go);
            EditorSceneManager.ClosePreviewScene(scene);
        }
    }

    // Settings that break the 1-unit contract, the pool or the web budget. Observations, not verdicts.
    private static void Inspect(GameObject go, ParticleSystem[] systems, List<string> notes)
    {
        var rootPs = go.GetComponent<ParticleSystem>();
        if (rootPs == null) notes.Add("root has no ParticleSystem: VfxEffect plays the first child system and its children only");
        else if (rootPs.main.stopAction != ParticleSystemStopAction.Callback && rootPs.main.stopAction != ParticleSystemStopAction.Disable)
            notes.Add("root stopAction is " + rootPs.main.stopAction + " (Callback lets VfxEffect return it to the pool)");
        if (go.transform.localScale != Vector3.one) notes.Add("prefab root scale is " + go.transform.localScale + " (author at scale 1)");

        var total = 0;
        foreach (var ps in systems)
        {
            var m = ps.main;
            var name = ps.gameObject.name;
            total += m.maxParticles;
            if (m.scalingMode != ParticleSystemScalingMode.Hierarchy) notes.Add(name + ": scalingMode " + m.scalingMode + " (Hierarchy scales with the root)");
            if (m.simulationSpace == ParticleSystemSimulationSpace.World) notes.Add(name + ": simulationSpace World (particles left behind when the root moves; check linearity)");
            if (m.prewarm) notes.Add(name + ": prewarm on (costs a simulation burst on Play)");
            var renderer = ps.GetComponent<ParticleSystemRenderer>();
            if (renderer == null || renderer.sharedMaterial == null) notes.Add(name + ": no material");
            else
            {
                if (renderer.sortingLayerName == "Default" && renderer.sortingOrder == 0) notes.Add(name + ": sorting layer Default, order 0");
                if (renderer.renderMode == ParticleSystemRenderMode.Stretch) notes.Add(name + ": NOT MEASURED stretched-billboard length");
                if (renderer.renderMode == ParticleSystemRenderMode.Mesh) notes.Add(name + ": NOT MEASURED mesh bounds");
            }
            if (ps.trails.enabled) notes.Add(name + ": NOT MEASURED trails");
            if (ps.collision.enabled) notes.Add(name + ": collision on (CPU cost on web)");
            if (ps.subEmitters.enabled) notes.Add(name + ": sub-emitters measured only when they fire on birth or death");
            if (ps.lights.enabled) notes.Add(name + ": lights module on (expensive on web)");
        }
        if (go.GetComponentsInChildren<TrailRenderer>(true).Length > 0) notes.Add("NOT MEASURED TrailRenderer");
        if (go.GetComponentsInChildren<LineRenderer>(true).Length > 0) notes.Add("NOT MEASURED LineRenderer");
        notes.Add("maxParticles sum " + total);
    }
}
