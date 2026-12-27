"""python mine.py <run> <how many training screens>
Finds the genuine places that fool a trained model most (clocks, buttons, banners), so the next run can
practise on them as 'not edited'.  -> data/hard.json {"train": [[file, y, x], ...], "val": [...]}"""
import json, pathlib, random, sys
import numpy as np, torch, torch.nn.functional as F
import edits
from model import EditFinder
if __name__ == "__main__":
    net = EditFinder(); net.load_state_dict(torch.load(pathlib.Path("runs") / sys.argv[1] / "best.pt")); net.eval(); torch.set_num_threads(10); out = {}
    for which, n in (("train", int(sys.argv[2])), ("val", 120)):
        fs = edits.images(which); random.Random(11).shuffle(fs); out[which] = []
        for k, f in enumerate(fs[:n]):
            a = edits.load(f); h, w = [v - v % 8 for v in a.shape[:2]]
            with torch.no_grad(): p = F.avg_pool2d(net(torch.tensor(a[:h, :w].copy()).permute(2, 0, 1)[None].float() / 255), (3, 5), 1, (1, 2))[0, 0].numpy().copy()
            for _ in range(4):                       # the four strongest, well separated spots
                y, x = np.unravel_index(p.argmax(), p.shape)
                if p[y, x] < 0: break
                out[which].append([f, int(y * 4), int(x * 4)]); p[max(0, y - 25):y + 25, max(0, x - 40):x + 40] = -99
            if k % 100 == 0: print(which, k, flush=True)
    pathlib.Path("data/hard.json").write_text(json.dumps(out)); print({k: len(v) for k, v in out.items()})
