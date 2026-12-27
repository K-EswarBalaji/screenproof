import random, numpy as np, cv2, collections, edits
from PIL import Image
r = random.Random(3); F = edits.images("train"); print({k: len(edits.images(k)) for k in ("train", "val", "test")}, "images;", {k: len(v) for k, v in edits.FONTS.items()}, "fonts")
tiles, c, tried = [], collections.Counter(), 0
while len(tiles) < 24:
    a = edits.load(r.choice(F)); y, x = r.randint(0, a.shape[0] - 400), r.randint(0, a.shape[1] - 400); tried += 1
    e = edits.edit(a[y:y + 400, x:x + 400], r)
    if not e: continue
    out, m, k = e; c[k] += 1; ys, xs = np.where(m); out = out.copy()
    cv2.rectangle(out, (xs.min() - 3, ys.min() - 3), (xs.max() + 3, ys.max() + 3), (255, 0, 0), 2); tiles.append(out[:, :])
print(c, "usable crops", f"{24/tried:.0%}")
Image.fromarray(np.vstack([np.hstack(tiles[i:i + 8]) for i in (0, 8, 16)])).resize((1920, 720)).save("data/edits.png")
