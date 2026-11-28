# SFX runtime: cues.json -> 11_sfx/stem_sfx.wav. Cues are data (generator id, params, seeds, level/pan/send);
# the seeded generators are the same code as the reference, so the stem is sample-identical.
import json, os, sys
import numpy as np

LIB = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "audio", "lib")
sys.path.insert(0, LIB)
from dsp import SR, ns, dbg, pan, lp, hp, place, read_wav, write_wav, momentary_max, integrated, st, make_ir, convolve_st
import sfx_gen as G
import sys as _sys
_sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sfx_gens import cue

SFX_DB = -6.0

def render(project):
    clock = json.load(open(os.path.join(project, "04_timing", "clock.json"), encoding="utf-8"))
    fps = float(clock["fps"]); DUR = float(clock["total"]) / fps
    N = ns(DUR)
    doc = json.load(open(os.path.join(project, "11_sfx", "cues.json"), encoding="utf-8"))
    vpath = os.path.join(project, "03_voice", "voice.wav")
    has_voice = os.path.exists(vpath) and doc.get("voice", True) is not False
    if has_voice:
        x, sr = read_wav(vpath); assert sr == SR, sr
        vm = x[0] if x.shape[0] == 1 else x.mean(0)
        v = np.zeros(N); v[:min(N, len(vm))] = vm[:N]; v = st(v)
        v_ref = integrated(v)
    else:
        v_ref = 0.0
    out, send = np.zeros((2, N)), np.zeros(N)
    rows = list(doc.get("beds", [])) + list(doc.get("events", []))
    if doc.get("expand_derive"):
        import numpy as _np
        from dsp import rng as _rng
        ev = json.load(open(os.path.join(project, "07_cast", "events.json"), encoding="utf-8"))
        rr = _rng(int(doc.get("derive_seed", 2026)))
        for rule in doc.get("derive", []):
            src = rule["from"]
            for e in ev["events"]:
                ok = (src == e["kind"]) if ":" not in src else (src.startswith("fx:") and e["kind"] == "fx" and e.get("type") == src.split(":", 1)[1])
                if src.startswith("shake:"):
                    ok = e["kind"] == "shake" and e.get("name") == src.split(":", 1)[1]
                if not ok: continue
                sel = rule.get("select", {})
                if sel.get("onScreen") is True and not e.get("onScreen"): continue
                if sel.get("countMin") and (e.get("count") or 0) < sel["countMin"]: continue
                rows.append({"at": e["frame"] / fps, "name": src, "desc": f"derived {src}",
                             "kind": "event", "level": rule.get("level_rel_voice", -18), "pan": 0.0, "send": rule.get("send", 0.12),
                             "gen": rule["gen"], "params": rule.get("params", {}),
                             "seeds": [int(rr.integers(1 << 30))]})
    for c in rows:
        xx, anchor = cue(c["gen"], c.get("params", {}), c.get("seeds", []))
        xx = np.asarray(xx, float)
        if xx.ndim == 1:
            xx = pan(xx, c.get("pan", 0.0))
        tgt = (v_ref + c["level"] if has_voice else c["level"]) + (SFX_DB if c.get("kind") == "event" else 0.0)
        cur = momentary_max(xx) if c.get("kind") == "event" else integrated(xx)
        if np.isfinite(cur):
            xx = xx * dbg(tgt - cur)
        if c.get("lpf"):
            xx = lp(xx, c["lpf"], 1)
        t = c["at"] - anchor
        place(out, xx, t)
        if c.get("send", 0) > 0:
            G._place_mono(send, c["send"] * xx.mean(0), t)
    out += 0.55 * convolve_st(send, make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6)]))[:, :N]
    out = hp(out, 25, 2)
    e = ns(DUR - 0.12)
    out[:, e:] *= np.linspace(1, 0, N - e)[None, :] ** 2
    path = os.path.join(project, "11_sfx", "stem_sfx.wav")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    write_wav(path, out)
    lines = [f"# SFX cues", f"- {N / SR:.3f} s ({int(round(DUR * fps))} frames), {len(rows)} cues", ""]
    for c in sorted(rows, key=lambda c: c["at"]):
        lines.append(f"- {c['at']:6.2f} s (f{c['at'] * fps:5.0f})  {c.get('kind','event'):5s} {c['name']}: {c.get('desc','')}")
    open(os.path.join(project, "11_sfx", "cues.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    return {"stage": "sfx", "output": path, "cues": len(rows), "seconds": round(N / SR, 3)}
