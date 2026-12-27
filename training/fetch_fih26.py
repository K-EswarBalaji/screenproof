"""Samples UPI payment screenshots from FIH26 S6 (Kaggle, CC BY-NC-SA 4.0, synthetic people and apps).
python fetch_fih26.py <seed> <genuine> <tampered> <out folder>   -> images + labels.json (same shape as our own test sets)"""
import json, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import pandas as pd
T = Path(__file__).parent / "data/fih26-upi"
API = "https://www.kaggle.com/api/v1/datasets/download/rupeshrbih/fih26-s6-documents/"
seed, n0, n1, out = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
d = pd.read_csv(T / "tamper.csv"); d = d[d.doc_set == "upi"].drop(columns="doc_set")
d = d.merge(pd.read_csv(T / "upi_train.csv"), on="doc_id").merge(pd.read_parquet(T / "index.parquet")[["doc_id", "file_path", "width", "height", "channel"]], on="doc_id").merge(pd.read_csv(T / "payment_proofs.csv"), on="doc_id")
print(pd.crosstab(d.tampered, d.invalid)); print(d.groupby("channel").size().to_dict())
# The labels are noisy: invalid=0 with matched_txn_id NONE is an undetected fake (checked against receiver_ledger).
# Genuine here = recorded as valid AND the bank ledger really has the payment.
real = (d.invalid == 0) & d.matched_txn_id.str.startswith("TXN_", na=False)
pick = pd.concat([d[real].sample(n0, random_state=seed), d[d.invalid == 1].sample(n1, random_state=seed)])
out.mkdir(parents=True, exist_ok=True)
def get(r):
    p = r.file_path.replace("data/", "", 1).replace("files/", "files_", 1); f = out / (r.doc_id + Path(p).suffix)
    if not f.exists():
        q = urllib.request.Request(API + urllib.parse.quote(p, safe=""), headers={"User-Agent": "sp"})
        for attempt in range(4):
            try: b = urllib.request.urlopen(q, timeout=15).read(); break
            except OSError:
                if attempt == 3: raise
        assert b[:3] == b"\xff\xd8\xff" or b[:4] == b"\x89PNG", (p, b[:40])
        f.write_bytes(b)
    return f.name, {"truth": "fake" if r.tampered else "genuine", "checkedAt": r.submitted_ts + "+05:30", "amount": r.claimed_amount, "paidAt": r.claimed_payment_ts, "channel": r.channel, "size": f"{r.width}x{r.height}"}
with ThreadPoolExecutor(8) as ex: cases = dict(ex.map(get, pick.itertuples()))
(out / "labels.json").write_text(json.dumps({"seed": seed, "cases": cases}, indent=1)); print(len(cases), "saved")
