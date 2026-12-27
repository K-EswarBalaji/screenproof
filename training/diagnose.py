"""python diagnose.py <run>   Where does the edit finder raise false alarms on genuine validation screens?"""
import sys, random, pathlib, numpy as np, torch, torch.nn.functional as F
from PIL import Image
import edits
from model import EditFinder
import evaluate as ev
net = ev.net
@torch.no_grad()
def logits(a):
    h, w = [v - v % 8 for v in a.shape[:2]]; x = torch.tensor(a[:h, :w].copy()).permute(2, 0, 1)[None].float() / 255
    return F.avg_pool2d(net(x), (3, 5), 1, (1, 2))[0, 0].numpy()
V = edits.images("val"); random.Random(1).shuffle(V); V = V[:60]; r = random.Random(3); G, E, tiles = [], [], []
for f in V:
    a = edits.load(f); p = logits(a); G.append(float(p.max())); y, x = np.unravel_index(p.argmax(), p.shape); y, x = y * 4, x * 4
    c = a[max(0, y - 110):y + 110, max(0, x - 110):x + 110]; t = Image.new("RGB", (220, 220)); t.paste(Image.fromarray(c)); tiles.append((G[-1], t))
    e = ev.edit_screen(a, r, fonts="test")
    if e: q = logits(e[0]); m = e[1][:q.shape[0] * 4, :q.shape[1] * 4]; s = F.max_pool2d(torch.tensor(m)[None].float(), 4)[0].numpy() > 0; E.append((float(q.max()), float(q[s].max())))
q = [5, 25, 50, 75, 90, 99]
print("genuine: strongest spot (logit) percentiles", np.percentile(G, q).round(1)); print("edited: strongest inside the edit       ", np.percentile([e[1] for e in E], q).round(1))
S = Image.new("RGB", (6 * 230, 4 * 230), "#888")
for k, (g, t) in enumerate(sorted(tiles, key=lambda v: -v[0])[:24]): S.paste(t, ((k % 6) * 230, (k // 6) * 230))
S.save(sys.argv[2])
