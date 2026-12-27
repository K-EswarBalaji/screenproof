"""Public edited images for training: the phone-screen part of FSTS (v1 training set).
Most of FSTS is scans and paper photos, so only images that look like a screen are kept: large perfectly flat
areas (a camera or scanner never gives those) and smooth, grey or coloured text edges (not black-and-white scans).
    python public_edits.py      -> data/fsts/screens.json  {"train": [...], "val": [...]}"""
import json, pathlib, zlib
import cv2, numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).parent; DIR = HERE / "data/fsts/v1-T"; LIST = HERE / "data/fsts/screens.json"

def features(a):
    g = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(int)
    flat = ((np.abs(np.diff(g, axis=1))[:-1] == 0) & (np.abs(np.diff(g, axis=0))[:, :-1] == 0)).mean()
    mid = ((g > 25) & (g < 235)).mean()                             # neither black nor white
    c = a.astype(int); colour = ((c.max(2) - c.min(2)) > 24).mean()
    return float(flat), float(mid), float(colour)
def looks_like_screen(a):
    flat, mid, colour = features(a)
    return flat > .72 and colour > .004
def load_pair(name):
    a = np.asarray(Image.open(DIR / "tamper" / name).convert("RGB"))
    m = np.asarray(Image.open(DIR / "masks" / (pathlib.Path(name).stem + ".png")).convert("L"))
    return a, (m > 127).astype(np.uint8)
def listed(which): return json.loads(LIST.read_text())[which] if LIST.exists() else []

if __name__ == "__main__":
    out = {"train": [], "val": []}; n = 0
    for f in sorted((DIR / "tamper").iterdir()):
        if not (DIR / "masks" / (f.stem + ".png")).exists(): continue
        try: a, m = load_pair(f.name)
        except Exception: continue
        n += 1
        if .0005 < m.mean() < .25 and looks_like_screen(a): out["val" if zlib.crc32(f.name.encode()) % 100 < 15 else "train"].append(f.name)
    LIST.write_text(json.dumps(out)); print(n, "checked; kept", {k: len(v) for k, v in out.items()})
