"""python train.py <steps> <run name> [--from <run>] [--public <share>]
Trains the edit finder on the CPU; saves the best checkpoint by validation score (our own edits, unseen apps).
--from continues from another run's best checkpoint; --public is the share of crops taken from FSTS screens."""
if __name__ == "__main__" and __import__("os").path.exists("STOP"): raise SystemExit("Stopped: delete training/STOP to run again")
import argparse, json, random, time, pathlib
import numpy as np, torch, torch.nn.functional as F
from torch.utils.data import DataLoader, IterableDataset, get_worker_info
import edits, public_edits
from model import EditFinder
C = edits.CROP

def crop_pair(a, r, fonts="train", p_edit=.65):
    """One training crop: genuine or edited, then saved/compressed the same way."""
    big = 420
    want = r.random() < p_edit; e = None
    for _ in range(12):
        y, x = r.randint(0, max(0, a.shape[0] - big)), r.randint(0, max(0, a.shape[1] - big)); p = a[y:y + big, x:x + big]
        if want:                                  # try places until one can be edited
            e = edits.edit(p, r, fonts)
            if e: break
        elif len(edits.text_boxes(p)) > 1: break    # genuine crops should contain text too
    img, m = (e[0], e[1]) if e else (p, np.zeros(p.shape[:2], np.uint8))
    img, m = edits.save_like(img, m, r)
    H, W = m.shape
    if H < C or W < C: img = np.pad(img, ((0, max(0, C - H)), (0, max(0, C - W)), (0, 0)), "edge"); m = np.pad(m, ((0, max(0, C - H)), (0, max(0, C - W)))); H, W = m.shape
    if e and m.any():
        ys, xs = np.where(m); cy, cx = int(ys.mean()), int(xs.mean())
        y = int(np.clip(cy - r.randint(40, C - 40), 0, H - C)); x = int(np.clip(cx - r.randint(40, C - 40), 0, W - C))
    else: y, x = r.randint(0, H - C), r.randint(0, W - C)
    return np.ascontiguousarray(img[y:y + C, x:x + C].transpose(2, 0, 1)), m[y:y + C, x:x + C].copy()

def public_crop(name, r):
    """A crop of a public edited image: around the edit, or (1 in 3) wherever it falls, untouched areas included."""
    a, m = public_edits.load_pair(name); a, m = edits.save_like(a, m, r); H, W = m.shape
    if r.random() < .67:
        ys, xs = np.where(m); k = r.randrange(len(ys)) if len(ys) else 0; cy, cx = (int(ys[k]), int(xs[k])) if len(ys) else (H // 2, W // 2)
        y, x = int(np.clip(cy - r.randint(40, C - 40), 0, H - C)), int(np.clip(cx - r.randint(40, C - 40), 0, W - C))
    else: y, x = r.randint(0, H - C), r.randint(0, W - C)
    return np.ascontiguousarray(a[y:y + C, x:x + C].transpose(2, 0, 1)), m[y:y + C, x:x + C].copy()

def cut(img, m, cy, cx):
    """A C x C piece around a point, padded if the picture is too small."""
    H, W = m.shape
    if H < C or W < C: img = np.pad(img, ((0, max(0, C - H)), (0, max(0, C - W)), (0, 0)), "edge"); m = np.pad(m, ((0, max(0, C - H)), (0, max(0, C - W)))); H, W = m.shape
    y, x = int(np.clip(cy, 0, H - C)), int(np.clip(cx, 0, W - C))
    return np.ascontiguousarray(img[y:y + C, x:x + C].transpose(2, 0, 1)), m[y:y + C, x:x + C].copy()

def before_after(a, r, fonts="train"):
    """The same place edited and untouched, saved the same way: only the edit itself can tell them apart."""
    big = 420
    for _ in range(12):
        y = 0 if r.random() < .12 else r.randint(0, a.shape[0] - big); x = r.randint(0, a.shape[1] - big); p = a[y:y + big, x:x + big]
        e = edits.edit(p, r, fonts)
        if not e: continue
        s = r.randrange(1 << 30); img, m = edits.save_like(e[0], e[1], random.Random(s)); org, _ = edits.save_like(p, e[1], random.Random(s))
        if not m.any(): continue
        ys, xs = np.where(m); cy, cx = ys.mean() - r.randint(40, C - 40), xs.mean() - r.randint(40, C - 40)
        return [cut(img, m, cy, cx), cut(org, np.zeros_like(m), cy, cx)]
    return []

def genuine_at(a, y, x, r):
    """An untouched piece around a given spot (a place that fooled an earlier model, or the top of the screen)."""
    y0, x0 = int(np.clip(y - 210, 0, a.shape[0] - 420)), int(np.clip(x - 210, 0, a.shape[1] - 420)); p = a[y0:y0 + 420, x0:x0 + 420]
    img, m = edits.save_like(p, np.zeros(p.shape[:2], np.uint8), r); f = m.shape[0] / 420
    return cut(img, m, (y - y0) * f - r.randint(40, C - 40), (x - x0) * f - r.randint(40, C - 40))

HARD = edits.HERE / "data/hard.json"
def hard(which): return json.loads(HARD.read_text())[which] if HARD.exists() else []

class Crops(IterableDataset):
    def __init__(s, seed, public=0): s.seed = seed; s.files = edits.images("train"); s.public = public; s.extra = public_edits.listed("train") if public else []
    def __iter__(s):
        w = get_worker_info(); r = random.Random(s.seed * 1000 + (w.id if w else 0)); buf = []; H = hard("train")
        while True:
            a = edits.load(r.choice(s.files))
            for _ in range(3): buf += before_after(a, r)
            buf += [genuine_at(a, 40, r.randint(0, a.shape[1]), r), crop_pair(a, r, p_edit=0)]
            if H: f, y, x = r.choice(H); h = edits.load(f); buf += [genuine_at(h, y, x, r) for _ in range(2)]
            if s.extra: buf += [public_crop(r.choice(s.extra), r) for _ in range(max(1, round(s.public * 10)))]
            while len(buf) > 60: yield buf.pop(r.randrange(len(buf)))

def small(m): return F.max_pool2d(m.float()[:, None], 4)
def loss_fn(o, m):
    t = small(m); p = torch.sigmoid(o)
    return F.binary_cross_entropy_with_logits(o, t, pos_weight=torch.tensor(3.)) + .5 * (1 - (2 * (p * t).sum() + 1) / (p.sum() + t.sum() + 1))
def auc(pos, neg): pos, neg = np.array(pos), np.array(neg); return float((pos[:, None] > neg).mean() + .5 * (pos[:, None] == neg).mean())

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("steps", type=int); ap.add_argument("name"); ap.add_argument("--from", dest="start"); ap.add_argument("--public", type=float, default=0); ap.add_argument("--lr", type=float); ap.add_argument("--seed", type=int)
    o = ap.parse_args(); steps, name = o.steps, o.name; out = pathlib.Path("runs") / name; out.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(0); torch.set_num_threads(9)
    r = random.Random(99); V = []
    fs = edits.images("val"); r.shuffle(fs)           # before/after pairs, tops of screens and known hard places, all from unseen apps
    for f in fs[:300]: a = edits.load(f); V += before_after(a, r) + [genuine_at(a, 40, r.randint(0, a.shape[1]), r)]
    for f, y, x in hard("val")[:300]: V.append(genuine_at(edits.load(f), y, x, r))
    vx, vm = torch.tensor(np.stack([v[0] for v in V])), torch.tensor(np.stack([v[1] for v in V]))
    net = EditFinder().to(memory_format=torch.channels_last)
    if o.start: net.load_state_dict(torch.load(pathlib.Path("runs") / o.start / "best.pt"))
    PV = []; q = random.Random(7)
    for n in public_edits.listed("val"): PV.append(public_crop(n, q))
    print(len(public_edits.listed("train")) if o.public else 0, "public training images;", len(PV), "public validation crops;", sum(p.numel() for p in net.parameters()), "parameters;", len(edits.images("train")), "training images;", len(V), "validation crops, edited:", int(vm.flatten(1).bool().any(1).sum()), flush=True)
    opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-4); sch = torch.optim.lr_scheduler.OneCycleLR(opt, o.lr or (2e-3 if o.start else 3e-3), total_steps=steps, pct_start=.1)
    best, t0, run = 0, time.time(), 0
    for i, (x, m) in enumerate(DataLoader(Crops(o.seed or (2 if o.start else 1), o.public), batch_size=16, num_workers=3, prefetch_factor=3), 1):
        net.train(); l = loss_fn(net((x.float() / 255).contiguous(memory_format=torch.channels_last)), m); opt.zero_grad(); l.backward(); opt.step(); sch.step(); run += l.item()
        if i % 250 == 0 or i == steps or i == 20:
            net.eval(); S = []
            with torch.no_grad():
                for k in range(0, len(vx), 32): S += F.avg_pool2d(net(vx[k:k + 32].float() / 255), (3, 5), 1).flatten(1).max(1)[0].tolist()
            e = vm.flatten(1).bool().any(1).numpy(); S = np.array(S); assert e.dtype == bool and len(S) == len(e); v = auc(S[e], S[~e])
            pub = ""
            if PV:                                # edited blocks against untouched blocks inside public images
                P, N = [], []
                with torch.no_grad():
                    for x1, m1 in PV:
                        h = torch.sigmoid(net(torch.tensor(x1)[None].float() / 255))[0, 0].numpy().ravel(); g = small(torch.tensor(m1)[None])[0, 0].numpy().ravel() > 0
                        P += h[g][::8].tolist(); N += h[~g][::64].tolist()
                pub = f" public {auc(P, N):.3f}"
            c1 = float((S[e] > np.quantile(S[~e], .99)).mean())      # edits caught when 1 in 100 genuine pieces raises an alarm
            print(f"step {i} loss {run / (250 if i % 250 == 0 else max(1, i % 250)):.3f} val AUC {v:.3f} caught@1% {c1:.2f}{pub} {(time.time() - t0) / i:.2f} s/step", flush=True); run = 0
            if v > best: best = v; torch.save(net.state_dict(), out / "best.pt")
        if i >= steps: break
    torch.save(net.state_dict(), out / "last.pt"); print("best val AUC", round(best, 4))
