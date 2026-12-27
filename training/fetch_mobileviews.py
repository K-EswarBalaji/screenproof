"""Download a small sample of real Android screenshots from MobileViews (MIT licence,
huggingface.co/datasets/mllmTeam/MobileViews), a few per app, without fetching whole archives.
    python fetch_mobileviews.py [per_app] [archive numbers...]     -> data/mobileviews/<app>/<n>.jpg
For training and testing only; the screenshots are not published or shipped with the app."""
import io, json, pathlib, random, re, sys, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
BASE = "https://huggingface.co/datasets/mllmTeam/MobileViews/resolve/main/"
API = "https://huggingface.co/api/datasets/mllmTeam/MobileViews/tree/main/MobileViews_Apps_CompleteTraces/Zip_Files"
OUT = pathlib.Path(__file__).parent / "data/mobileviews"

class Remote(io.RawIOBase):
    """Read-only file over HTTP range requests, with a read-ahead block."""
    def __init__(s, url, size): s.url, s.size, s.pos, s.buf, s.at, s.ahead = url, size, 0, b"", 0, 1 << 19
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.pos
    def seek(s, o, w=0): s.pos = o if w == 0 else (s.pos if w == 1 else s.size) + o; return s.pos
    def read(s, n=-1):
        n = s.size - s.pos if n < 0 else min(n, s.size - s.pos)
        if n <= 0: return b""
        if not (s.at <= s.pos and s.pos + n <= s.at + len(s.buf)):
            end = min(s.size, s.pos + max(n, s.ahead)) - 1
            for attempt in range(4):
                try:
                    q = urllib.request.Request(s.url, headers={"Range": f"bytes={s.pos}-{end}", "User-Agent": "python-urllib"})
                    with urllib.request.urlopen(q, timeout=60) as r:
                        assert r.status == 206; s.buf = r.read(); s.at = s.pos
                    break
                except Exception:
                    if attempt == 3: raise
        o = s.pos - s.at; s.pos += n
        return s.buf[o:o + n]

def grab(entry, per_app):
    f = Remote(BASE + entry["path"], entry["size"]); z = zipfile.ZipFile(f); apps = {}
    for i in z.infolist():
        if re.search(r"\.(jpe?g|png)$", i.filename, re.I) and 15000 < i.file_size < 3e6:
            p = i.filename.split("/"); app = next((x for x in p if x.count(".") >= 1 and not x.lower().endswith((".jpg", ".png"))), None)
            if app: apps.setdefault(re.sub(r"[^\w.]", "_", app), []).append(i)
    n = 0
    for app, items in sorted(apps.items()):
        for k, i in enumerate(random.Random(app).sample(items, min(per_app, len(items)))):
            dst = OUT / app / f"{k}{pathlib.Path(i.filename).suffix.lower()}"
            if dst.exists(): continue
            f.ahead = i.compress_size + 4096      # exactly this image, nothing more
            try: data = z.read(i)
            except Exception as e: print("skip", app, e); continue
            dst.parent.mkdir(parents=True, exist_ok=True); dst.write_bytes(data); n += 1
    return entry["path"].split("/")[-1], len(apps), n

if __name__ == "__main__":
    per_app = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    want = [int(x) for x in sys.argv[2:]] or [1]
    files = {int(e["path"].split("/")[-1][:3]): e for e in json.load(urllib.request.urlopen(API)) if e["path"].endswith(".zip")}
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(lambda k: grab(files[k], per_app), [w for w in want if w in files]): print(*r, flush=True)
