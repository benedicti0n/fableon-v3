import json, sys

def main():
    if len(sys.argv) < 3:
        print("usage: python -m audio.runtime <score|sfx|mix> <project-dir>", file=sys.stderr); sys.exit(2)
    cmd, project = sys.argv[1], sys.argv[2]
    if cmd == "score":
        from .score import render
        print(json.dumps(render(project)))
    elif cmd == "sfx":
        from .sfx import render
        print(json.dumps(render(project)))
    elif cmd == "voice":
        from .voice import synthesize
        print(json.dumps(synthesize(project)))
    elif cmd == "asr":
        from .asr_check import check
        print(json.dumps(check(project)))
    elif cmd == "timing":
        from .timing import align_project
        print(json.dumps(align_project(project)))
    elif cmd == "calibrate":
        from .timing import calibrate
        print(json.dumps(calibrate(project)))
    elif cmd == "mix":
        from .mix import main as mix
        rep = mix(project)
        print(json.dumps(rep))
        if not (rep.get("ok", {}).get("lufs") and rep.get("ok", {}).get("true_peak")):
            sys.exit(1)
    else:
        print(f"unknown command {cmd}", file=sys.stderr); sys.exit(2)

if __name__ == "__main__":
    main()
