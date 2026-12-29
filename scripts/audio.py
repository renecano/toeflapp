"""Genera public/audio/*.mp3 con Kokoro-82M (licencia Apache 2.0). Solo crea lo que falta.
Uso: python scripts/audio.py <carpeta con kokoro-v1.0.onnx y voices-v1.0.bin> [parte total]"""
import json, os, subprocess, sys
import numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "public", "audio")
models = sys.argv[1]; part, total = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (0, 1)
o = ort.SessionOptions(); o.intra_op_num_threads = max(1, (os.cpu_count() or 1) // total)
k = Kokoro.from_session(ort.InferenceSession(f"{models}/kokoro-v1.0.onnx", o, providers=["CPUExecutionProvider"]), f"{models}/voices-v1.0.bin")
for n, e in enumerate(json.load(open(f"{here}/audio-manifest.json"))):
    dst = os.path.join(out, e["f"] + ".mp3")
    if n % total != part or os.path.exists(dst): continue
    parts = []
    for i, s in enumerate(e["segs"]):
        a, sr = k.create(s["t"], voice=s["v"], speed=s["s"], lang="en-gb" if s["v"][0] == "b" else "en-us")
        if i: parts.append(np.zeros(int(sr * 0.4), dtype=np.float32))
        parts.append(a)
    pcm = np.concatenate(parts).astype(np.float32).tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-18:TP=-2", "-ar", "24000", "-b:a", "40k", dst], input=pcm, check=True)
