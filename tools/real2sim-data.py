"""real2sim/data.json and the list of clips, from one visit of the repaired World Championship set.

usage: real2sim-data.py <Real2Sim>/prototype <CueDynamic>/src <work dir> <data.json> <clips.tsv> [<folder of the clips>]
work dir: visit/ (event_cache.json.gz, routes/), geo/ (geom.json, recs_geom.pkl), joint.json, repair.json
Paths come from the stroke that explains the shot (repair.json); every detection is written out as it was measured.
A shot no stroke explains keeps the geometry of the stream if part of its motion was seen (level geom), else only the
layouts before and after it (level unseen).
work dir/visit.json (optional) corrects what the stream got wrong, read off the score on the screen: drop [shot ids],
scores {shot id: [colours]}, first / last [{ball, t0, t1}] for shots outside its window, times in the frame's video.
"""
import json
import math
import os
import sys
from bisect import bisect_left

import numpy as np

sys.path[:0] = sys.argv[1:3]
import evidence as EV  # noqa: E402
import geometry as G  # noqa: E402
import layout as LY  # noqa: E402
from cuedynamic.fit.real2sim import load_pickle  # noqa: E402

W, DST, CLIPS = sys.argv[3:6]
DIR = sys.argv[6] if len(sys.argv) > 6 else "shots"
sys.path.append(sys.argv[1] + "/repair_page")
from compare import plain, timed  # noqa: E402
from cuedynamic.fit.real2sim import polyline  # noqa: E402
FIX = json.load(open(f"{W}/visit.json")) if os.path.exists(f"{W}/visit.json") else {}
GEOM = {g["id"]: g for g in json.load(open(f"{W}/geo/geom.json"))}
PTS = dict(red=1, yellow=2, green=3, brown=4, blue=5, pink=6, black=7)
DT, IMG = 0.2, (960, 540)
cam = G.Camera(f"{W}/joint.json")
rows = G.load_visit(f"{W}/visit")[0]["rows"]
T = [float(r["time_s"]) for r in rows]
rec = load_pickle(f"{W}/geo/recs_geom.pkl")
repair = {r["id"]: r for r in json.load(open(f"{W}/repair.json", encoding="utf-8"))}


def uv(q):
    a, r = cam.to_image(np.array(q, float).reshape(-1, 2))
    return np.round(np.c_[a / 2, r / 2], 1).tolist()          # the page works in 960 x 540


def thin(p):
    """Nothing changes while a ball lies still: one row at each end is enough."""
    return [q for i, q in enumerate(p) if i in (0, len(p) - 1) or math.dist(q[1:3], p[i - 1][1:3]) > 2e-4 or math.dist(q[1:3], p[i + 1][1:3]) > 2e-4]


out, clips, score, errs = [], [], 0, []


def seen_at(D, q):
    for x in q:
        x[3] = int(len(D) > 0 and np.abs(D[:, 0] - x[0]).min() < 0.07)
    step = [math.dist(a[1:3], c[1:3]) for a, c in zip(q, q[1:])]
    return sum(d > 2e-3 and x[3] for d, x in zip(step, q[1:])), sum(d > 2e-3 for d in step)


def frames(ts, t0, n):
    """Per step: is the main camera on, and the detections in that frame."""
    main, det = [], []
    for k in range(n):
        t = ts + t0 + k * DT
        i = min(range(max(0, bisect_left(T, t) - 1), min(len(T), bisect_left(T, t) + 2)), key=lambda j: abs(T[j] - t), default=None)
        q = rows[i] if i is not None and abs(T[i] - t) < 0.13 else None
        main.append(bool(q and q.get("view_eligible")))
        d = EV.detections([q], cam)[0][0] if main[-1] else []
        det.append([[c, *u] for (c, *_), u in zip(d, uv([p[1:3] for p in d]))] if d else [])
    return main, det


def video_only(e, name):
    """A shot outside the stream's window: the clip and the score."""
    global score
    pts = PTS.get(e["ball"], 0)
    score += pts
    n = int(math.ceil((e["t1"] - e["t0"]) / DT))
    main, det = frames(e["t0"], 0.0, n)
    still = EV.still_balls([EV.detections([r], cam)[0][0] for r in rows if r.get("view_eligible") and e["t0"] < r["time_s"] < e["t1"]]) if any(main) else []
    out.append(dict(id=name, ball=e["ball"], pts=pts, score=score, t0=0.0, dt=DT, n=n, main=main, det=det, tracks=[], events=[], strike=None,
                    pre=[[c, round(x, 4), round(y, 4)] for c, x, y, *_ in still], seen=None, level="unseen", end=round(e["t1"] - e["t0"] - 0.4, 2), fit=None, near=None, until=None))
    clips.append(f"{name}\t{e['t0']:.3f}\t{n * DT:.2f}")


for i, e in enumerate(FIX.get("first", [])):
    video_only(e, f"first-{i + 1}")
for ev in EV.visit_evidence(f"{W}/visit", f"{W}/joint.json", f"{W}/geo"):
    if ev["id"] in FIX.get("drop", []):
        continue
    ev["scores"] = FIX.get("scores", {}).get(ev["id"], ev["scores"])
    r, s = repair[ev["id"]], LY.read_shot(ev, rec[ev["id"]])
    ok, until = r["level"] in ("full", "part"), r.get("until")
    seen = {b: np.asarray(q, float).reshape(-1, np.shape(q)[-1] if len(q) else 3)[:, :3] for b, q in s["tracks"].items()}
    tracks, near, moving, dist = [], 0, 0, []
    if ok:
        after = r.get("seen_after") or {}
        for b, p in r["paths"].items():
            D, q = seen.get(b, np.zeros((0, 3))), [[*x, None] for x in p]
            a, c = seen_at(D, q)
            near += a
            moving += c
            P = np.array(p)
            for t, x, y in D:
                if P[0, 0] <= t <= P[-1, 0]:
                    dist.append(1000 * math.hypot(np.interp(t, P[:, 0], P[:, 1]) - x, np.interp(t, P[:, 0], P[:, 2]) - y))
            tracks.append((b, thin(q) + [[*x, 1] for x in after.get(b, [])], (r.get("potted") or {}).get(b)))
        colour = {b: k["colour"] for b, k in r["start"].items()}
        pre = [(k["colour"], *k["xy"]) for b, k in r["start"].items() if b not in r["paths"]]
    else:                                                     # no stroke: the stream's geometry, or nothing at all
        balls = {b: plain(q) for b, q in rec[ev["id"]]["balls"].items()}
        for b, q in balls.items():
            if q["path"] is None:
                continue
            g = [[*x, 0] for x in timed(plain(q["path"]), polyline).tolist()]
            a, c = seen_at(seen.get(b, np.zeros((0, 3))), g)
            near += a
            moving += c
            if c:
                tracks.append((b, thin(g), plain(q["path"]).get("pocket") if q["potted"] else None))
        if GEOM[ev["id"]].get("filtered") or near < 0.15 * max(moving, 1):
            tracks = []
        have = {b for b, *_ in tracks}
        colour = {b: plain(q["ball"])["colour"] for b, q in balls.items()}
        pre = [(plain(q["ball"])["colour"], *plain(q["ball"])["rest0"]) for b, q in balls.items() if b not in have] if tracks else [tuple(b[:3]) for b in ev["pre"]]
    level = r["level"] if ok else "geom" if tracks else "unseen"
    errs += dist
    back = None
    if level == "unseen":                                     # until the main camera is back on a table at rest
        m = [f["t"] for f in GEOM[ev["id"]]["frames"] if f["main"]]
        back = next((b for a, b in zip([0.0, *m], m) if b - a > 0.5), 0.0)
        end, strike = back + 0.6, max(0.0, back - 7.0) + 0.0
    else:
        strike = r["strike"]["t0"] if ok else min(q[0][0] for _, q, _ in tracks)
        end = max(q[-1][0] for _, q, _ in tracks)
    ts = float(ev["strike"])
    t0 = round(math.floor((ts + strike - 1.2) * 25) / 25 - ts, 4)       # on a video frame
    n = int(math.ceil((end + 1.2 - t0) / DT)) + 1
    main, det = frames(ts, t0, n)
    ev_ = [dict(k=c["kind"], t=round(float(c["t"]), 3), b=[c["balls"]] if isinstance(c["balls"], str) else list(c["balls"]), pos=[round(float(v), 4) for v in c["pos"]], uv=uv(c["pos"])[0], pocket=None)
           for c in (r.get("contacts") or [] if ok else [e for e in rec[ev["id"]]["events"] if e["kind"] in ("ball_ball", "cushion")] if tracks else [])]
    ev_ += [dict(k="pot", t=round(q[-1][0], 3), b=[b], pos=[round(v, 4) for v in q[-1][1:3]], uv=uv(q[-1][1:3])[0], pocket=p) for b, q, p in tracks if p]
    if until:
        ev_ = [e for e in ev_ if e["t"] <= until + 0.05]
    fell = {e["b"][0]: e["t"] for e in ev_ if e["k"] == "pot"}       # what a ball hits inside the pocket is no cushion
    kept, last = [], {}
    for e in sorted(ev_, key=lambda e: e["t"]):
        if e["k"] == "cushion":
            b, was = e["b"][0], last.get(e["b"][0], -9)
            last[b] = e["t"]
            if e["t"] > fell.get(b, 1e9) - 0.02 or e["t"] - was < 0.1:  # one cushion, touched twice
                continue
        kept.append(e)
    ev_ = kept
    ball = next(iter(ev["scores"]), None)
    pts = sum(PTS[c] for c in ev["scores"])
    score += pts
    k = r.get("strike")
    out.append(dict(id=ev["id"], ball=ball, pts=pts, score=score, t0=t0, dt=DT, n=n, main=main, det=det,
                    tracks=[dict(id=b, c=colour.get(b, b), potted=bool(p), pocket=p, t=[round(x[0], 3) for x in q], xy=[[round(x[1], 4), round(x[2], 4)] for x in q],
                                 uv=uv([x[1:3] for x in q]), obs=[x[3] for x in q]) for b, q, p in tracks],
                    events=sorted(ev_, key=lambda e: e["t"]), strike=None if level == "unseen" else round(strike, 3), pre=[[c, round(x, 4), round(y, 4)] for c, x, y in pre],
                    seen=round(near / moving, 3) if tracks else None, level=level, until=until,
                    near=round(float(np.median(dist)), 1) if dist else None, fit=[k["ball_speed"], k["a"], k["b"]] if ok else None))
    if level == "unseen":
        out[-1].update(end=round(end, 2), back=round(back, 2), post=[[c, round(x, 4), round(y, 4)] for c, x, y, *_ in ev["post"]])
    clips.append(f"{ev['id']}\t{ts + t0:.3f}\t{(n - 1) * DT + 0.2:.2f}")
for i, e in enumerate(FIX.get("last", [])):
    video_only(e, f"last-{i + 1}")
json.dump(dict(dir=DIR, L=2 * G.L2, W=2 * G.W2, R=G.R, img=IMG, pockets=[[x * (G.L2), y * G.W2] for x in (-1, 0, 1) for y in (1, -1)], shots=out), open(DST, "w"), separators=(",", ":"))
open(CLIPS, "w", newline="\n").write("\n".join(clips) + "\n")
print(len(out), "shots, score", score, "| levels", {k: sum(o["level"] == k for o in out) for k in ("full", "part", "geom", "unseen")},
      "| motion seen", round(float(np.mean([o["seen"] for o in out if o["seen"] is not None])), 3), "| detection to path, mm: median", round(float(np.median(errs)), 1), "p90", round(float(np.percentile(errs, 90)), 1))
for o in out:
    print(o["id"], o["ball"], o["pts"], o["level"], "seen", o["seen"], "near", o["near"], "main", round(np.mean(o["main"]), 2), "len", round(o["n"] * DT, 1), "events", len(o["events"]))
