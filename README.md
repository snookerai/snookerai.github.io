# snookerai.github.io

Official website and project showcase for SnookerAI, served by GitHub Pages.

SnookerAI 官方网站与项目展示，通过 GitHub Pages 发布。

| Path | Page |
|---|---|
| `index.html` | SnookerAI homepage |
| `real2sim/` | Real2Sim: an interactive viewer for one whole 110 break |
| `cuedynamic/` | CueDynamic (coming soon) |
| `cuemind/` | CueMind: a one-shot demo and how the planner works |
| `snookerbench/` | SnookerBench project page |

The homepage, CueMind, CueDynamic and SnookerBench pages are static exports of design files kept outside this repository. `real2sim/` is a hand-written page that reads `data.json` and one short video per shot.

External links on the SnookerBench page carry `data-link="..."` in `snookerbench/index.html`. The paper is [arXiv:2612.28594](https://arxiv.org/abs/2612.28594).

The footer of every page shows follow QR codes for X, Douyin and Xiaohongshu (`assets/follow/*.svg`). They point to permanent profile URLs keyed by each platform's user id; regenerate them with `brand-kit/tools/make_follow_qr.py` (kept outside this repository).
