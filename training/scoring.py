"""python scoring.py   Compares ways of turning the heat map into one score per screen, on VALIDATION apps only.
Model: the Colab run with our own edits. Alarm level set per image kind at 1 and 2 in 100 genuine screens."""
import random, sys, collections, json, pathlib
import numpy as np, torch, torch.nn.functional as F
import edits
from model import EditFinder
net = EditFinder(16); net.load_state_dict(torch.load("runs/colab/own/best.pt", map_location="cpu")); net.eval(); torch.set_num_threads(8)

@torch.no_grad()
def raw(a):
    h, w = [v - v % 8 for v in a.shape[:2]]
    return net(torch.tensor(a[:h, :w].copy()).permute(2, 0, 1)[None].float() / 255)
def scores(a):
    """Score of the screen under each rule, with the place it points to."""
    o = raw(a); out = {}; p = F.avg_pool2d(o, (3, 5), 1, (1, 2))[0, 0].numpy(); q = o[0, 0].numpy()
    y, x = np.unravel_index(p.argmax(), p.shape); out["anywhere"] = (float(p.max()), (x * 4, y * 4, 4, 4))
    H = a.shape[0]; f = a.shape[1] / 1080; s = max(.5, min(1, f)); B = []
    for b in edits.text_boxes(a) if f > .9 else [tuple(int(v * f) for v in b) for b in edits.text_boxes(up(a, 1 / f))]:
        if b[1] < .055 * H or b[3] < 6: continue
        if edits.colours(a, b) is None: continue
        c = q[b[1] // 4:(b[1] + b[3]) // 4 + 1, b[0] // 4:(b[0] + b[2]) // 4 + 1]
        if c.size: B.append((b, float(p[b[1] // 4:(b[1] + b[3]) // 4 + 1, b[0] // 4:(b[0] + b[2]) // 4 + 1].max()), float(c.mean())))
    if not B: return {**out, "text max": (-99, None), "text mean": (-99, None), "text mean vs others": (-99, None)}
    m = np.array([b[2] for b in B]); k = int(m.argmax())
    for n, v in (("text max", [b[1] for b in B]), ("text mean", m), ("text mean vs others", m - np.median(m))): k = int(np.argmax(v)); out[n] = (float(v[k]), B[k][0])
    return out
def up(a, f): import cv2; return cv2.resize(a, None, fx=f, fy=f, interpolation=cv2.INTER_LINEAR)
def edit_screen(a, r, **k):
    for _ in range(25):
        y, x = r.randint(140, a.shape[0] - 420), r.randint(0, a.shape[1] - 420); e = edits.edit(a[y:y + 420, x:x + 420], r, **k)
        if e: o = a.copy(); o[y:y + 420, x:x + 420] = e[0]; m = np.zeros(a.shape[:2], np.uint8); m[y:y + 420, x:x + 420] = e[1]; return o, m
def right(m, b): return b is not None and bool(m[max(0, b[1] - 8):b[1] + b[3] + 8, max(0, b[0] - 8):b[0] + b[2] + 8].any())
KINDS = {"typed": dict(fonts="test", kinds=("type",)), "copied": dict(kinds=("move",)), "resized": dict(kinds=("scale",))}

if __name__ == "__main__":
    V = edits.images("val"); random.Random(1).shuffle(V); r = random.Random(8); G = collections.defaultdict(list); E = collections.defaultdict(list)
    for j, f in enumerate(V[:200]):
        a = edits.load(f)
        for md in ("png", "whatsapp"):
            for n, v in scores(edits.save_like(a, np.zeros(a.shape[:2], np.uint8), r, md)[0]).items(): G[md, n].append(v[0])
        if j < 70:
            for kd, k in KINDS.items():
                e = edit_screen(a, r, **k)
                if e:
                    for md in ("png", "whatsapp"):
                        b, m = edits.save_like(*e, r, md)
                        for n, v in scores(b).items(): E[md, n, kd].append((v[0], right(m, v[1])))
        if j % 50 == 0: print(j, flush=True)
    for md in ("png", "whatsapp"):
        for n in ("anywhere", "text max", "text mean", "text mean vs others"):
            g = np.array(G[md, n]); row = []
            for q in (.99, .98, .95):
                t = np.quantile(g, q); row.append(f"{int(100 * (1 - q) + .5)}%: " + " ".join(f"{kd} {np.mean([s > t and ok for s, ok in E[md, n, kd]]):.2f}" for kd in KINDS))
            print(f"{md:9}{n:22}", " | ".join(row), f"(n={len(E[md, n, 'typed'])})", flush=True)
