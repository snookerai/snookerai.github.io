# snookerai.github.io

Official website and project showcase for SnookerAI, in English and Chinese.

SnookerAI 官方网站与项目展示，中英双语。

| Site | Default | Other language | Published by |
|---|---|---|---|
| snookerai.github.io | English at `/` | Chinese at `/zh/` | GitHub Pages, on every push to `main` |
| snookerai.cn | Chinese at `/` | English at `/en/` | copying `dist-cn/` to the server |

## Editing

The English pages (`index.html`, `real2sim/`, `cuedynamic/`, `cuemind/`, `snookerbench/`) are the only source of markup and numbers. `i18n/<page>.mjs` maps each piece of English text to Chinese.

```
node tools/build.mjs --todo   # list English text that has no Chinese yet
node tools/build.mjs          # write zh/ (commit it)
node tools/build.mjs --cn     # also write dist-cn/ for snookerai.cn
node tools/serve.mjs dist-cn  # preview at http://localhost:4173
```

- Never edit `zh/` or `dist-cn/` by hand. The build stops when a text has no Chinese, or when a translation is no longer used.
- `dist-cn/` adds what only snookerai.cn needs: the site name 斯诺克智能研究, the ICP and public-security filing numbers, and its own canonical links. Pages mark the place with `<!--beian-->`; `<!--zh:...-->` appears in Chinese only.
- `assets/site.css` holds the shared header, the language switch and the Chinese typography. Fonts are self-hosted in `assets/fonts/`.
- Chinese headings use Noto Serif SC Bold (SIL Open Font License), cut down to the characters in use. When the build says the heading font lacks a character, run `node tools/fonts.mjs`.
- The films on the home page and the CueMind page, and the Real2Sim clips, are rendered by `home-film` (kept outside this repository).
- The interface strings of the Real2Sim viewer are in the `T` table inside `real2sim/index.html`.

## Brand assets

`icon/` holds the original wordmarks. The pages use web-sized copies: `assets/snookerai-logo.png`, `assets/brand/` and `snookerbench/assets/snookerbench-logo.png`. The wordmarks are drawn for a light ground, so always place them on one. CueMind uses the Foresight design; to switch, replace `assets/brand/cuemind.svg` and `cuemind-mark.svg` with another pair from `icon/CueMind/`.

## Notes

`real2sim/` shows one break: Wu Yize's 85 in the last frame of the 2026 World Championship final, 27 strokes from the first red to the last miss (`final.json`, clips in `final/`, links `#final-N`). Each clip holds the broadcast above and the reconstruction below, on one clock; the viewer draws one over the other with a line to drag. The strokes were solved again for this page in `r2s-data/final-85`. In `final.json`, `sim` is how far the simulation alone is from the detected balls and `move` is how far the drawn path was then adjusted to the picture (mm). When the clips change, raise the `?v=` of their address in `real2sim/index.html`. External links on the SnookerBench page carry `data-link="..."`. The paper is [arXiv:2612.28594](https://arxiv.org/abs/2612.28594).

The footer of every page shows follow QR codes for X, Douyin and Xiaohongshu (`assets/follow/*.svg`). They point to permanent profile URLs keyed by each platform's user id; regenerate them with `brand-kit/tools/make_follow_qr.py` (kept outside this repository).
