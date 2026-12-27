"""Download a random sample of FSTS (edited text images with pixel masks, CC BY-NC 4.0, NeurIPS 2025,
huggingface.co/datasets/Zegkim/FSTS) without fetching the whole 46 GB archive.
    python fetch_fsts.py <images per part> [part...]     -> data/fsts/<part>/{tamper,masks}/
For training and testing only; the images are not published or shipped with the app."""
import io, pathlib, pickle, random, struct, sys, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from fetch_mobileviews import Remote
URL = "https://huggingface.co/datasets/Zegkim/FSTS/resolve/main/FSTS.zip"
OUT = pathlib.Path(__file__).parent / "data/fsts"
PARTS = {"v1-T": "FSTS-v1/FSTS-T", "v1-S": "FSTS-v1/FSTS-S", "v2": "FSTS-v2", "real": "FSTS-1.5k"}

def size():
    q = urllib.request.Request(URL, headers={"Range": "bytes=0-0", "User-Agent": "python-urllib"})
    return int(urllib.request.urlopen(q, timeout=60).headers["Content-Range"].split("/")[1])

def directory(total):
    """The archive's file list (~80 MB): downloaded once in pieces, then kept."""
    keep = OUT / "directory.bin"; OUT.mkdir(parents=True, exist_ok=True)
    f = Remote(URL, total); f.seek(total - 4096); end = f.read(4096)
    k = end.rfind(b"PK\x06\x06"); assert k >= 0, "no zip64 record"
    start = struct.unpack("<Q", end[k + 48:k + 56])[0]; need = total - start
    print("file list", need >> 20, "MB", flush=True)
    if not keep.exists() or keep.stat().st_size != need:
        step = 4 << 20
        def piece(a):
            p = OUT / f"directory.{a}"; n = min(step, total - a)
            if not p.exists() or p.stat().st_size != n:
                r = Remote(URL, total); r.seek(a); p.write_bytes(r.read(n))
            return p
        with ThreadPoolExecutor(4) as ex: ps = list(ex.map(piece, range(start, total, step)))
        with open(keep, "wb") as o:
            for p in ps: o.write(p.read_bytes())
        for p in ps: p.unlink()
    return start, keep.read_bytes()

class WithTail(Remote):
    def __init__(s, total, start, tail): super().__init__(URL, total); s.start, s.tail, s.ahead = start, tail, 1 << 16
    def read(s, n=-1):
        if s.pos < s.start: return super().read(n)
        n = s.size - s.pos if n < 0 else n; b = s.tail[s.pos - s.start:s.pos - s.start + n]; s.pos += len(b); return b

if __name__ == "__main__":
    count = int(sys.argv[1]); parts = sys.argv[2:] or list(PARTS)
    total = size(); start, tail = directory(total)
    f = WithTail(total, start, tail); z = zipfile.ZipFile(f); names = {i.filename: i for i in z.infolist() if not i.is_dir()}
    print(len(names), "files listed", flush=True)
    (OUT / "README.txt").write_bytes(z.read("FSTS/FSTS_Readme.md"))
    jobs = []
    for p in parts:
        base = f"FSTS/{PARTS[p]}/"; T = sorted(n for n in names if n.startswith(base + "tamper/"))
        for n in random.Random(p).sample(T, min(count, len(T))):
            m = base + "masks/" + pathlib.PurePosixPath(n).stem + ".png"
            if m in names: jobs += [(n, OUT / p / "tamper"), (m, OUT / p / "masks")]
    def grab(chunk):
        g = WithTail(total, start, tail); bad = 0
        for n, d in chunk:
            dst = d / pathlib.PurePosixPath(n).name
            if dst.exists(): continue
            i = names[n]; g.seek(i.header_offset); g.ahead = i.compress_size + 1024
            try:
                h = g.read(30); a, b = struct.unpack("<HH", h[26:30]); g.seek(i.header_offset + 30 + a + b); data = g.read(i.compress_size)
                if i.compress_type == 8: import zlib; data = zlib.decompress(data, -15)
                assert zipfile.crc32(data) == i.CRC
            except Exception as e: bad += 1; print("skip", n, repr(e), flush=True); continue
            d.mkdir(parents=True, exist_ok=True); dst.write_bytes(data)
        return bad
    with ThreadPoolExecutor(8) as ex: bad = sum(ex.map(grab, [jobs[k:k + 20] for k in range(0, len(jobs), 20)]))
    print("done", len(jobs), "files,", bad, "skipped", flush=True)
