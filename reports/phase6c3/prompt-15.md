=== FABLION V3 · PROMPT 15 (Phase 6c-3: apply Claude's verified oracle, finish it, render, user rating) ===

Context (HEAD c6be064). Your oracle stills showed geometry problems, not taste problems:
- Procuratie Nuove at z 8..16 left 1 m between it and the campanile plinth (±7), and every actor stood at
  z 7–10, i.e. inside that building;
- wide cameras were ~50 m from a 98 m tower;
- shot 10's camera was inside the basilica.
Claude set up the engine in its container, re-laid the set and authored all 15 shots, checking stills until
every shot read. Result: `engine/scripts/validate.mjs` passes, and `probe.mts` reports 0 issues (no camera
inside or near a piece). The script below writes the oracle's shots/scene/tracks/cast/fx.
Your job: apply it, add the few missing engine features, sound, render, and get the user's rating.

HARD RULES
- Do O1→O6 in order without stopping to ask. Stop only for the user rating (O6), or a blocker you cannot
  fix after 2 honest attempts (then report what you tried).
- No LLM director. LLM spend ≤ $0.10 (optional advisory eyes only).
- One feature = one commit, pushed right away. Commit review images ≤ 1 MB under reports/phase6c3/
  (downscale sheets if needed).
- Unchanged: Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live
  calls; Pisa + plaza golden unchanged; never delete run artifacts. Do NOT tag phase6-done.

O1 Variant + script.
   - `git mv projects/engineering-failure@deepseek-flash-1017 projects/engineering-failure@oracle`. Fix the id
     and variant in project.json. Move its old 08_look stills to reports/phase6c3/before/ as evidence. A
     fresh @deepseek-flash-1017 variant is made later for the director test.
   - Create tools/oracle/venice_oracle.py with EXACTLY the content between the BEGIN/END FILE lines.
   - Run `python3 tools/oracle/venice_oracle.py projects/engineering-failure@oracle`, then assemble_film.mjs,
     validate.mjs (must pass) and probe.mts (must report 0 issues).
   - Render 3 stills per shot (frames a+4, mid, b-3). Commit reports/phase6c3/oracle_contact_v1.jpg.
     It should match Claude's sheet; small colour differences come from Metal vs the Linux software
     renderer.
O2 Engine fixes, each with a unit test:
   a. campanile.ts pose(): crack segment i is visible only when crack > i/n (today `>=` shows the first
      segment at crack = 0). Check: no crack line on the rebuilt tower in shot 14 or the intact tower in
      shots 1/4.
   b. Bounded hop: pose.hop.until (frame or beat ref) in staging.ts + the cast schema/catalog. After `until`,
      no hop. Then rerun the script with HOP_UNTIL=1 (reaction hops in shots 2, 5, 7, 8, 12).
   c. New toon fx (toon.ts drawer + library/fx.ts + catalog + CANVAS size):
      - `halo`: a gold ring seen slightly from above, ink outline, soft glow; progress const/pop.
      - `fallingBrick`: a tall card. Progress 0→1 drops one ink-outlined brick from the top to the bottom
        (accelerating). At ~0.85 it hits, with a small bounce and dust puff; it then rests. Progress linear.
      Then rerun the script with HOP_UNTIL=1 NEW_FX=1. Tune ONLY the fallingBrick `at` with stills at
      393/399/405, so the brick visibly lands behind and between the official and the caretaker in shot 7.
   d. (optional, ≤ 1 h) a `tint` param for the dust fx, so dust reads on pale paving.
O3 (optional, ≤ 2 h) campanile `detach` state: the north wall face (plus its crack) rotates 0–4° about its
   bottom edge, outward (−z), showing a dark gap. Add it to tracks.ts FIELDS. Then add to the script:
   tracks["11"]["detach"] = [{"from": 0, "kind": "const", "a": 0},
                             {"from": 664, "to": 678, "kind": "easeOutOvershoot", "a": 0, "b": 1,
                              "params": {"k": 0.08}}]
   plus "detach" const 1 on shots 12 and 13. Stills at 660/670/690.
O4 Sound (10_score, 11_sfx, 12_mix) from these hits (frame → event). Use the catalog generators and
   instruments; where none fits, use the nearest and say so.
   - S1 0–54: amb (piazza: birds 0.6, chatter 0.8); a low bell dong @33 (vibes/glock low + pad); light theme
     starts.
   - S2 55–95: topple_creak @57, topple_air @60, crash @66, quake rumble 57–95, tourist_gasp @59.
   - S3 96–144: dust settling (topple_air soft); pop @116; glock twinkles 118–140; soft "aww" pad chord @129
     with the halo pop.
   - S4 145–214: flash @145 + whoosh_cam; brass stab @146; theme continues.
   - S5 215–285: amb (birds, chatter); glock rise @263 on पहचान.
   - S6 286–352: dry_crack zip 312–330; drip @320, @330, @341.
   - S7 353–412: tok @396 + boing @399 (brick); short brass blip @401.
   - S8 413–470: stone_creak @430; tuba-like brass "uh-oh" @444; whoa @446.
   - S9 471–540: whistle instrument @471 and @481; boots/footsteps 474–515; pigeons flutter (nearest gen);
     music thins out to the lone cat @515.
   - S10 541–613: wind-only amb; stone_creak @565 and @592.
   - S11 614–693: topple_creak groan @664; settle @670.
   - S12 694–759: near-silence (low pad); clock bell @727 (low vibes); a soft gulp (tok, low level) @732.
   - S13 760–827: stack/crash per step @762, @778, @794; big crash @808; quake 806–827; timpani roll 795–827.
   - S14 828–882: flash @828; brass fanfare; crowd cheer (chatter amb high + whoa); bell peal 858–882.
   - S15 883–996: musicbox melody; final chord @988 (pad + glock).
   Mix: voice on top (QA's voice-clarity check), music ducked under the voice.
O5 Render + QA. Full render on the M1 (angle), mux with the voice, short_qa clean.
   Commit:
   - reports/phase6c3/oracle_contact_final.jpg;
   - reports/phase6c3/oracle_vs_pisa.jpg (5 matching moments side by side: hook wide, collapse,
     reaction close-up, aerial, golden ending);
   - final.mp4 path in the report (mp4 stays untracked).
O6 Show the user final.mp4. Ask for a rating 1–5 and notes (`fablion rate`). Record them verbatim.

ACCEPTANCE: validate + probe clean; O2a–c done with tests; QA-clean final.mp4; sheets committed; user rating
recorded; `bash tools/check.sh full` + `swift test` pass.

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 15 (oracle) ===
1. User rating (verbatim notes); final.mp4 path; duration
2. Commits: `git log --oneline c6be064..HEAD` + pushed HEAD SHA
3. O1: validate/probe output; contact sheet path; differences from Claude's sheet
4. O2/O3: what was built, tests, the tuned brick `at`
5. O4: the cue list as implemented (+ substitutions)
6. O5: QA output, render time on the M1, sheet paths
7. Deviations from the script (each with a reason)
8. What still separates the oracle from Pisa (be candid)
=== END REPORT 15 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 16" to
"=== END PROMPT 16 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

----- BEGIN FILE tools/oracle/venice_oracle.py -----
#!/usr/bin/env python3
"""Venice ORACLE film, authored by Claude and verified with stills on the repo engine (HEAD c6be064).
Writes 05_shots/shots.json, 06_scene/{scene,tracks}.json, 07_cast/{cast,fx}.json into a project dir.
usage: [HOP_UNTIL=1] [NEW_FX=1] python3 tools/oracle/venice_oracle.py projects/engineering-failure@oracle
World: x = east, z = south, y = up, metres. Campanile at the origin: plinth +-7 (top y 1.2), shaft +-6,
north wall (crack) at z = -6, cornice top / belfry floor y = 64.2. Shots cut on the voice (30 fps).
NEVER give this file or its output to a director under test.
"""
import json, os, sys

P = sys.argv[1]

# ---------------------------------------------------------------- scene (set v2)
SCENE = {"version": 1, "pieces": [
    {"id": "sea", "type": "waterPlane", "params": {"size": [1400, 1400], "at": [0, 0], "y": -0.4, "tile": 14}},
    {"id": "piazza", "type": "pavedSquare", "params": {"size": [350, 190], "tile": 12}},
    {"id": "cityLand", "type": "pathStrip", "params": {"texture": "cobble", "strips": [
        {"x0": -460, "x1": 460, "z0": -420, "z1": -94, "y": 0.0, "u": 60, "v": 22},
        {"x0": -460, "x1": 460, "z0": 262, "z1": 440, "y": 0.0, "u": 60, "v": 12}]}},
    {"id": "campanile", "type": "campanile", "params": {"width": 12, "height": 62, "belfry": 11, "attic": 10, "spire": 13, "plinth": 14}},
    {"id": "basilica", "type": "basilica", "params": {"at": [32, -30], "rotate": -90, "scale": 1.15}},
    {"id": "procuratieVecchie", "type": "arcadeRow", "params": {"at": [-72, -76], "length": 176, "depth": 10, "storeys": 3, "arches": 30}},
    {"id": "procuratieNuove", "type": "arcadeRow", "params": {"at": [-86, 23], "length": 152, "depth": 10, "storeys": 3, "arches": 26}},
    {"id": "alaNapoleonica", "type": "arcadeRow", "params": {"at": [-167, -26], "length": 110, "depth": 10, "storeys": 3, "arches": 18, "rotate": 90}},
    {"id": "libreria", "type": "arcadeRow", "params": {"at": [-13, 58], "length": 62, "depth": 12, "storeys": 2, "arches": 12, "rotate": 90}},
    {"id": "dogesPalace", "type": "arcadeRow", "params": {"at": [42, 48], "length": 78, "depth": 22, "storeys": 3, "arches": 14, "rotate": 90}},
    {"id": "loggetta", "type": "arcadeRow", "params": {"at": [10, 0], "length": 12, "depth": 4, "storeys": 1, "arches": 3, "rotate": 90}},
    {"id": "town", "type": "scatterHouses", "params": {"count": 460, "xSpread": 820,
        "bands": [{"p": 0.7, "base": 105, "span": 280, "negate": True}, {"p": 1, "base": 270, "span": 160}],
        "heights": [11, 12.6, 14, 16]}},
]}

def cam(f, pos, look, fov=40, dur=None, push=0.0, **kw):
    c = {"f": f, "kind": "zoom", "pos": pos, "look": look, "fov": fov, "push": {"from": f, "rate": push}}
    if dur is not None: c["dur"] = dur
    c.update(kw)
    return c

HOP_UNTIL = os.environ.get("HOP_UNTIL") == "1"  # 1 once the engine supports pose.hop.until (Prompt 15, O3)
NEW_FX = os.environ.get("NEW_FX") == "1"        # 1 once the halo + fallingBrick fx exist (Prompt 15, O4)

def hop(at, amp=0.35, n=1, hz=2.4):
    """n quick hops starting at frame `at` (bounded by `until`). Omitted until the engine supports `until`."""
    if not HOP_UNTIL:
        return None
    return {"amp": amp, "hz": hz, "from": at, "until": at + round(30 * n / hz), "rectify": True}

def actor(i, outfit, at, expr="neutral", mode="stand", view="front", scale=1, variant=0, move=None, **pose):
    pose = {k: v for k, v in pose.items() if v is not None}
    a = {"id": i, "outfit": outfit, "variant": variant, "at": at, "expr": expr, "view": view, "scale": scale,
         "pose": {"mode": mode, **pose}}
    if move: a["move"] = move
    return a

BELFRY = 64.2

# ------------------------------------------------------------------------------------------- shots
SHOTS = [
    # 1 hook: busy piazza, tower towering; low wide from the west end, slow push
    (1, 0, 54, "day", [cam(0, [-148, 1.5, -30], [0, 16, -2], 60, push=0.0012)]),
    # 2 the collapse seen over the crowd (folds down from ढहा@57)
    (2, 55, 95, "day", [cam(55, [-78, 1.6, -52], [0, 30, 0], 60, push=0.001)]),
    # 3 the dusty cat in front of the rubble (dazed, stars); halo pops on गई@129
    (3, 96, 144, "day", [cam(96, [6.75, 0.42, -26.0], [6.1, 0.34, -23.4], 30, push=0.0025)]),
    # 4 WHITE FLASH back: aerial of Venice, glide
    (4, 145, 214, "day", [cam(145, [-210, 150, 265], [-20, 10, -10], 40),
                          cam(160, [-170, 128, 238], [-16, 12, -8], 40, dur=54)]),
    # 5 couple + kid point up proudly on पहचान@263, tower behind them
    (5, 215, 285, "day", [cam(215, [-64, 0.8, -64], [-30, 13.0, -30], 60, push=0.0008)]),
    # 6 the crack zips down the north wall (low, looking up the wall)
    (6, 286, 352, "day", [cam(286, [-9, 1.4, -20], [0, 26, -6.2], 50, push=0.0015)]),
    # 7 official says "no danger", nervous caretaker; brick falls behind on नहीं@395
    (7, 353, 412, "day", [cam(353, [-18.4, 1.3, -21.4], [-14.5, 1.3, -17.5], 42, push=0.001)]),
    # 8 close: grin -> shock on ख़तरा@444
    (8, 413, 470, "day", [cam(413, [-17.6, 1.5, -21.4], [-14.08, 1.78, -17.92], 40, push=0.0035)]),
    # 9 officer whistles, people hurry out, the cat stays at the base
    (9, 471, 540, "day", [cam(471, [-30, 1.5, -15], [-8, 3.5, -3.5], 50),
                          cam(506, [-5.9, 1.6, -10.0], [-3.3, 1.45, -6.75], 36, dur=30)]),
    # 10 the empty square, the lone tower; cracks spread on the north wall
    (10, 541, 613, "day", [cam(541, [-34, 1.4, -68], [0, 40, -2], 60),
                           cam(560, [-26, 1.4, -68], [0, 40, -2], 60, dur=53)]),
    # 11 forced perspective: cat near the lens, the north wall soaring; wall detaches on अलग@667
    (11, 614, 693, "day", [cam(614, [-3.4, 0.12, -18.8], [-1.2, 6.6, -6.2], 66, push=0.0006)]),
    # 12 the crowd at the north arcades, nervous; clock bell on तिरपन@727 -> gulp
    (12, 694, 759, "day", [cam(694, [-26.6, 1.25, -57.0], [-31.2, 1.45, -62.8], 45, push=0.0015)]),
    # 13 the stepped house-of-cards collapse
    (13, 760, 827, "day", [cam(760, [-70, 1.2, -36], [0, 27, 0], 60)]),
    # 14 WHITE FLASH, golden: the rebuilt tower; crane up from the cheering crowd
    (14, 828, 882, "golden", [cam(828, [-30.6, 0.9, -31.8], [-19, 9, -20], 60),
                              cam(850, [-70, 42, -76], [0, 52, 0], 55, dur=32)]),
    # 15 the cat with its halo in the belfry; crane out over golden Venice on अमर@943
    (15, 883, 996, "golden", [cam(883, [-4.2, BELFRY + 0.75, -8.8], [-6.5, BELFRY + 0.5, -6.5], 38, push=0.001),
                              cam(941, [-150, 110, -210], [0, 40, 0], 45, dur=55)]),
]

EXTRA = {
    "flashes": [145, 828],
    "shakes": [{"from": 57, "to": 95, "gain": 1.0, "rampIn": 3, "rampOut": 20},
               {"from": 806, "to": 827, "gain": 1.1, "rampIn": 2, "rampOut": 14}],
    "kicks": [[444, 0.6], [57, 0.8]],
    "shot_extra": {4: {"fog": 4}, 1: {"fog": 2.5}, 2: {"fog": 2}, 13: {"fog": 2.5}, 10: {"fog": 2},
                   14: {"fog": 2}, 15: {"fog": 4}},
}

# ------------------------------------------------------------------------------------------- tracks
C0 = {"from": 0, "kind": "const", "a": 0}
TRACKS = {
    "default": {"built": [{"from": 0, "kind": "const", "a": 1}], "crack": [C0], "collapse": [C0]},
    "2": {"collapse": [{"from": 0, "kind": "const", "a": 0},
                       {"from": 57, "to": 90, "kind": "accelerate", "a": 0, "b": 1, "params": {"g": 1.0, "jerk": 0.6, "cap": 1}}],
          "crack": [{"from": 0, "kind": "const", "a": 1}]},
    "3": {"collapse": [{"from": 0, "kind": "const", "a": 1}]},
    "6": {"crack": [{"from": 286, "kind": "const", "a": 0}, {"from": 312, "to": 330, "kind": "easeOut4", "a": 0, "b": 1}]},
    "7": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "8": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "9": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "10": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "11": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "12": {"crack": [{"from": 0, "kind": "const", "a": 1}]},
    "13": {"crack": [{"from": 0, "kind": "const", "a": 1}],
           "collapse": [{"from": 0, "kind": "const", "a": 0},
                        {"from": 762, "to": 772, "kind": "easeOut4", "a": 0, "b": 0.16},
                        {"from": 772, "kind": "const", "a": 0.16},
                        {"from": 778, "to": 788, "kind": "easeOut4", "a": 0.16, "b": 0.38},
                        {"from": 788, "kind": "const", "a": 0.38},
                        {"from": 794, "to": 804, "kind": "easeOut4", "a": 0.38, "b": 0.66},
                        {"from": 804, "kind": "const", "a": 0.66},
                        {"from": 806, "to": 818, "kind": "easeOut4", "a": 0.66, "b": 1.0},
                        {"from": 818, "kind": "const", "a": 1.0}]},
}

# ------------------------------------------------------------------------------------------- cast
CAST = {
    "1": {"actors": [
        actor(101, "tourist", [-140.7, 0, -29.0], "grin", variant=1, wave={"amp": 1, "hz": 1.2, "from": 0, "quantize": 10}),
        actor(102, "venetianWoman", [-139.6, 0, -27.4], "smile", variant=1),
        actor(103, "venetianMan", [-131, 0, -33.2], "neutral", variant=2, mode="stroll", view="side", move={"from": 0, "velocity": [0.025, 0.01]}),
        actor(104, "kid", [-133.5, 0, -27.0], "laugh", scale=0.8, hop={"amp": 0.22, "hz": 2.0, "from": 0, "rectify": True}),
        actor(105, "pigeon", [-143.2, 0, -29.9], view="side", scale=0.8),
        actor(106, "pigeon", [-142.4, 0, -28.7], view="side", scale=0.7),
        actor(109, "venetianMan", [-118, 0, -24], "smile", variant=0),
        actor(110, "venetianWoman", [-117, 0, -22.5], "smile", variant=3),
        actor(111, "tourist", [-112, 0, -36], "grin", variant=2),
        actor(112, "townsfolk", [-104, 0, -29], "neutral", mode="stroll", view="side", move={"from": 0, "velocity": [-0.02, 0]}),
        actor(107, "townsfolk", [-110, 0, -40], "neutral", mode="stroll", view="side", move={"from": 0, "velocity": [0.03, 0]}),
        actor(108, "townsfolk", [-100, 0, -16], "smile", mode="stroll", view="side", move={"from": 0, "velocity": [-0.03, 0]}),
    ]},
    "2": {"actors": [
        actor(201, "townsfolk", [-73.6, 0, -49.2], [{"at": 0, "value": "neutral"}, {"at": 59, "value": "shock"}], view="front",
              hop=hop(59)),
        actor(202, "venetianWoman", [-71.6, 0, -50.8], [{"at": 0, "value": "neutral"}, {"at": 60, "value": "shock"}], variant=2,
              hop=hop(60)),
        actor(203, "tourist", [-72.2, 0, -46.2], [{"at": 0, "value": "smile"}, {"at": 61, "value": "shock"}], variant=1,
              hop=hop(61)),
    ]},
    "3": {"actors": [
        actor(301, "cat", [6.2, 0, -23.2], "dazed", mode="sit", view="side", scale=0.55),
    ]},
    "5": {"actors": [
        actor(501, "venetianMan", [-58.0, 0, -59.2], [{"at": 0, "value": "smile"}, {"at": 263, "value": "grin"}], variant=1,
              hold=[{"at": 0, "value": 0}, {"at": 262, "value": 1}]),
        actor(502, "venetianWoman", [-59.4, 0, -57.6], [{"at": 0, "value": "smile"}, {"at": 264, "value": "laugh"}], variant=0,
              hold=[{"at": 0, "value": 0}, {"at": 264, "value": -1}]),
        actor(503, "kid", [-58.0, 0, -57.2], [{"at": 0, "value": "grin"}, {"at": 266, "value": "laugh"}], scale=0.8,
              hold=[{"at": 0, "value": 0}, {"at": 263, "value": -1}, {"at": 272, "value": 1}], hop=hop(272, 0.25)),
        actor(504, "pigeon", [-60.6, 0, -60.4], view="side", scale=0.3),
    ]},
    "6": {"actors": [
        actor(601, "caretaker", [-6.0, 0, -14.6], [{"at": 0, "value": "neutral"}, {"at": 318, "value": "nervous"}], mode="look_up"),
    ]},
    "7": {"actors": [
        actor(701, "official", [-14.08, 0, -17.92], "grin", wave={"amp": 1, "hz": 1.3, "from": 353, "quantize": 10}),
        actor(702, "caretaker", [-14.92, 0, -17.08], [{"at": 0, "value": "nervous"}, {"at": 397, "value": "shock"}], hop=hop(397, 0.25)),
    ]},
    "8": {"actors": [
        actor(801, "official", [-14.08, 0, -17.92], [{"at": 0, "value": "grin"}, {"at": 444, "value": "shock"}], hop=hop(444, 0.3)),
    ]},
    "9": {"actors": [
        actor(901, "officer", [-26.0, 0, -13.9], [{"at": 0, "value": "whistle"}, {"at": 520, "value": "stern"}],
              hold=[{"at": 0, "value": 1}]),
        actor(902, "townsfolk", [-15.5, 0, -2.5], "shock", mode="march", view="side", move={"from": 471, "velocity": [-0.03, -0.16]}),
        actor(903, "venetianWoman", [-17.5, 0, -1.0], "nervous", mode="march", view="side", variant=3, move={"from": 474, "velocity": [-0.03, -0.16]}),
        actor(904, "tourist", [-13.8, 0, 0.5], "shock", mode="march", view="side", variant=2, move={"from": 478, "velocity": [-0.03, -0.17]}),
        actor(905, "venetianMan", [-19.0, 0, 1.5], "nervous", mode="march", view="side", variant=3, move={"from": 472, "velocity": [-0.03, -0.15]}),
        actor(907, "kid", [-16.6, 0, 2.6], "shock", mode="march", view="side", scale=0.8, move={"from": 476, "velocity": [-0.03, -0.17]}),
        actor(906, "cat", [-3.3, 1.2, -6.75], "neutral", mode="sit", view="side", scale=0.55),
    ]},
    "11": {"actors": [
        actor(1101, "cat", [-3.1, 0, -17.0], [{"at": 0, "value": "neutral"}, {"at": 668, "value": "shock"}],
              mode="look_up", view="side", scale=0.5),
    ]},
    "12": {"actors": [
        actor(1201, "townsfolk", [-34.2, 0, -62.6], "nervous", hop=hop(728, 0.12)),
        actor(1202, "venetianWoman", [-32.4, 0, -63.4], "nervous", variant=1, hop=hop(729, 0.12)),
        actor(1203, "official", [-30.6, 0, -62.4], [{"at": 0, "value": "nervous"}, {"at": 728, "value": "shock"}], hop=hop(728, 0.12)),
        actor(1204, "venetianMan", [-28.8, 0, -63.6], "nervous", variant=2, hop=hop(730, 0.12)),
        actor(1205, "caretaker", [-27.2, 0, -62.8], "nervous", hop=hop(729, 0.12)),
        actor(1206, "kid", [-31.4, 0, -61.2], "nervous", scale=0.8, hop=hop(728, 0.12)),
    ]},
    "14": {"actors": [
        actor(1401, "venetianMan", [-25.6, 0, -27.4], "laugh", hold=[{"at": 0, "value": 1}], hop={"amp": 0.3, "hz": 2.2, "from": 828, "rectify": True}),
        actor(1402, "venetianWoman", [-23.6, 0, -29.2], "grin", variant=2, hold=[{"at": 0, "value": -1}], hop={"amp": 0.25, "hz": 2.0, "from": 832, "rectify": True}),
        actor(1403, "townsfolk", [-21.8, 0, -25.6], "laugh", hold=[{"at": 0, "value": 1}], hop={"amp": 0.3, "hz": 2.4, "from": 830, "rectify": True}),
        actor(1404, "kid", [-24.2, 0, -24.4], "laugh", scale=0.8, hop={"amp": 0.35, "hz": 2.6, "from": 828, "rectify": True}),
        actor(1405, "official", [-19.6, 0, -28.2], "smile"),
    ]},
    "15": {"actors": [
        actor(1501, "cat", [-6.5, BELFRY, -6.5], [{"at": 0, "value": "neutral"}, {"at": 912, "value": "smile"}], mode="sit", view="side", scale=0.5),
    ]},
}

# ------------------------------------------------------------------------------------------- fx
FX = [
    {"type": "dust", "shot": 2, "from": 62, "to": 95, "key": "d2{p}",
     "progress": {"kind": "linear", "from": 62, "to": 95, "a": 0, "b": 1, "quantize": 12},
     "at": [-6, 22, -10], "size": [90, 60], "soft": True},
    {"type": "dust", "shot": 3, "from": 96, "to": 144, "key": "d3{p}",
     "progress": {"kind": "linear", "from": 96, "to": 144, "a": 0.55, "b": 1, "quantize": 12},
     "at": [5.6, 1.2, -20.6], "size": [6, 4], "soft": True},
    {"type": "stars", "shot": 3, "from": 116, "to": 144, "key": "s3{p}",
     "progress": {"kind": "loop", "period": 24, "quantize": 8},
     "at": [6.2, 0.5, -23.2], "size": [0.38, 0.19]},
    {"type": "drops", "shot": 6, "from": 318, "to": 352, "key": "dr6{p}",
     "progress": {"kind": "linear", "from": 318, "to": 352, "a": 0, "b": 1, "quantize": 10},
     "at": [0, 12, -6.6], "size": [3, 6]},
    {"type": "creak", "shot": 8, "from": 430, "to": 470, "key": "c8{p}",
     "progress": {"kind": "linear", "from": 430, "to": 470, "a": 0, "b": 1, "quantize": 10},
     "at": [-6.8, 5, -7.4], "size": [4, 4]},
    {"type": "creak", "shot": 10, "from": 560, "to": 613, "key": "c10{p}",
     "progress": {"kind": "linear", "from": 560, "to": 613, "a": 0, "b": 1, "quantize": 10},
     "at": [0, 34, -6.8], "size": [16, 16]},
    {"type": "creak", "shot": 11, "from": 662, "to": 693, "key": "c11{p}",
     "progress": {"kind": "linear", "from": 662, "to": 693, "a": 0, "b": 1, "quantize": 10},
     "at": [0, 18, -6.8], "size": [10, 10]},
    {"type": "dust", "shot": 13, "from": 772, "to": 827, "key": "d13{p}",
     "progress": {"kind": "linear", "from": 772, "to": 827, "a": 0, "b": 1, "quantize": 12},
     "at": [-6, 26, -6], "size": [100, 70], "soft": True},
]

if NEW_FX:
    FX += [
        # S7: a brick drops behind the official on नहीं@395 and bounces; tune so it lands between the two in frame
        {"type": "fallingBrick", "shot": 7, "from": 393, "to": 413, "key": "br7{p}",
         "progress": {"kind": "linear", "from": 393, "to": 405, "a": 0, "b": 1, "quantize": 12},
         "at": [-11.2, 3.8, -14.2], "size": [1.0, 7.6]},
        # S3: halo pops over the dazed cat on गई@129 (the cat that died)
        {"type": "halo", "shot": 3, "from": 129, "to": 145, "key": "halo3",
         "progress": {"kind": "pop", "from": 129, "to": 136, "quantize": 30},
         "at": [6.2, 0.66, -23.2], "size": [0.34, 0.12], "pop": True},
        # S15: the callback, halo on the cat in the belfry
        {"type": "halo", "shot": 15, "key": "halo15", "progress": 1,
         "at": [-6.5, 64.86, -6.5], "size": [0.34, 0.12]},
    ]

# ------------------------------------------------------------------------------------------- write
def dump(rel, doc):
    path = os.path.join(P, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")

STAGES = ["hook", "collapse", "deadcat", "aerial", "pride", "crack", "nodanger", "shock", "evacuate",
          "lonetower", "detach", "waiting", "cards", "rebuilt", "legend"]
shots_doc = {"version": 1, "shots": []}
for (i, a, b, light, cams) in SHOTS:
    s = {"id": i, "a": a, "b": b, "light": light, "stage": STAGES[i - 1], "subjects": [], "cams": cams}
    s.update(EXTRA["shot_extra"].get(i, {}))
    shots_doc["shots"].append(s)
for k in ("flashes", "kicks", "shakes"):
    shots_doc[k] = EXTRA[k]

dump("06_scene/scene.json", SCENE)
dump("05_shots/shots.json", shots_doc)
dump("06_scene/tracks.json", {"version": 1, "fps": 30, "tracks": TRACKS})
dump("07_cast/cast.json", {"version": 1, "fps": 30, "shots": CAST})
dump("07_cast/fx.json", {"version": 1, "events": FX})
print("wrote the Venice oracle to", P)
----- END FILE tools/oracle/venice_oracle.py -----

=== END PROMPT 15 ===