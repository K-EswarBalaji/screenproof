"""python evaluate.py <run>   Honest test of the edit finder on apps it never saw in training.
The alarm level is set on the validation apps only (at most 1 in 100 genuine screens flagged), then fixed.
Whole screens are scored, as in the app. Edits: new fonts (never trained on), text copied from elsewhere, and text copied and resized."""
if __name__ == "__main__" and __import__("os").path.exists("STOP"): raise SystemExit("Stopped: delete training/STOP to run again")
import asyncio, json, pathlib, random, sys, collections
import cv2, numpy as np, torch, torch.nn.functional as F
import edits
from model import EditFinder
run = pathlib.Path("runs") / sys.argv[1]; net = EditFinder(); net.load_state_dict(torch.load(run / "best.pt")); net.eval(); torch.set_num_threads(9)

@torch.no_grad()
def heat(a):
    h, w = [v - v % 8 for v in a.shape[:2]]; x = torch.tensor(a[:h, :w].copy()).permute(2, 0, 1)[None].float() / 255
    return F.avg_pool2d(net(x), (3, 5), 1, (1, 2))[0, 0].numpy()
def hit(p, m, t):
    """Does the strongest spot fall on the edited area?"""
    y, x = np.unravel_index(p.argmax(), p.shape); return bool(m[max(0, y * 4 - 12):y * 4 + 16, max(0, x * 4 - 12):x * 4 + 16].any())

def edit_screen(a, r, **k):
    for _ in range(25):
        y, x = r.randint(0, a.shape[0] - 420), r.randint(0, a.shape[1] - 420); e = edits.edit(a[y:y + 420, x:x + 420], r, **k)
        if e: o = a.copy(); o[y:y + 420, x:x + 420] = e[0]; m = np.zeros(a.shape[:2], np.uint8); m[y:y + 420, x:x + 420] = e[1]; return o, m
MODES = ["png", "whatsapp"]

if __name__ == "__main__":
    V, T = edits.images("val"), edits.images("test"); r = random.Random(5); random.Random(1).shuffle(T); random.Random(1).shuffle(V); V, T = V[:120], T[:120]
    def genuine(Fs): 
        o = collections.defaultdict(list)
        for f in Fs:
            a = edits.load(f)
            for md in MODES: o[md].append(float(heat(edits.save_like(a, np.zeros(a.shape[:2], np.uint8), r, md)[0]).max()))
        return o
    gv = genuine(V); allv = sorted(sum(gv.values(), [])); th = float(np.quantile(allv, .99)); gt = genuine(T)
    res = {"threshold": th, "val_screens": len(V), "test_screens": len(T), "false_alarms_test": {k: [int(np.sum(np.array(v) > th)), len(v)] for k, v in gt.items()}, "caught": {}}
    print("alarm level", round(th, 4)); print("false alarms on unseen apps:", res["false_alarms_test"], flush=True)
    for name, k in [("typed, new fonts", dict(fonts="test", kinds=("type",))), ("copied text", dict(kinds=("move",))), ("copied and resized", dict(kinds=("scale",)))]:
        for md in MODES:
            c = n = loc = 0
            for f in T[:50]:
                e = edit_screen(edits.load(f), r, **k)
                if not e: continue
                a, m = edits.save_like(*e, r, md); p = heat(a); n += 1
                if p.max() > th: c += 1; loc += hit(p, m, th)
            res["caught"][f"{name} / {md}"] = [c, n, loc]; print(f"{name:20} {md:9} caught {c}/{n}, right place {loc}/{c}", flush=True)
    json.dump(res, open(run / "eval.json", "w"), indent=1)
