# Sarvam Bulbul v3 (speaker aditya, hi-IN, 48 kHz) per script line -> lines/<i>.wav. usage: python3 synth.py [pace]
# The API key is injected by the session's network proxy (header api-subscription-key); nothing secret here.
import sys, json, base64, urllib.request, wave, os
pace = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
os.makedirs("lines", exist_ok=True); tot = 0
for i, text in enumerate(open("lines.txt", encoding="utf-8").read().strip().split("\n")):
    body = {"text": text, "target_language_code": "hi-IN", "speaker": "aditya", "model": "bulbul:v3", "pace": pace, "speech_sample_rate": 48000}
    req = urllib.request.Request("https://api.sarvam.ai/text-to-speech", data=json.dumps(body).encode(), method="POST", headers={"Content-Type": "application/json"})
    d = json.load(urllib.request.urlopen(req, timeout=90))
    open(f"lines/{i}.wav", "wb").write(base64.b64decode(d["audios"][0]))
    with wave.open(f"lines/{i}.wav") as w: dur = w.getnframes() / w.getframerate(); sr = w.getframerate()
    tot += dur; print(f"{i} {dur:5.2f}s {sr}Hz  {text}")
print(f"total {tot:.2f}s")
