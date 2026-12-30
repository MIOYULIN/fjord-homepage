# diorama-homepage

English | [简体中文](README.zh-CN.md)

A personal site built around a full-screen Three.js landscape. The route
starts at Misty Fjord (晨雾峡湾). From five viewpoints along the shore,
travel through mist to distinct landscapes and standalone HTML pages.

The water and mountain pass stay open in the middle of the view. Five
text links follow the shore, slopes and tree line. Select a place to move
there, then activate the local text to enter. The other four links remain
available. The labels move with the viewpoint and have separate portrait
layouts. Use touch, a pointer or Tab and Enter. Arrow keys, swipes and the
wheel also move between stops. One control groups day/night lighting,
wind sound, pause and fullscreen where supported.

| Viewpoint | Page | Destination | Reading layout |
| --- | --- | --- | --- |
| Tidal Cape (潮声岬角) | Projects `work.html` | Tidal coast (潮汐海岸) | Choose a title to read one project and enlarge its print |
| Sunny Hillside (向阳山坡) | About `about.html` | Mountain meadow (山间草甸) | A short first-person account staggered along the slope |
| Cliff Trail (断崖石径) | Journey `journey.html` | Layered rock canyon (岩层峡谷) | Dated fragments alternating between the two walls |
| Pine Grove (松林深处) | Notes `notes.html` | Misty woodland (雾中林地) | Open one or more dated entries among the trees |
| Snow Pass (雪岭山口) | Contact `contact.html` | Glacial lake (冰川湖泊) | A lakeside letter, reply address, signature and postscript |

The camera travels between viewpoints in about 1320 ms. Shoreline bends,
trails and clearings guide the view. Entering a page moves the camera
forward into a fog bank. The landscape changes under full cover, then the
mist clears. Returning retraces the same path. This takes about 1720 ms,
excluding scene preparation, and may take longer at low frame rates.
The loading line tracks completed build stages and a percentage. Reduced
motion skips transitions. Without JavaScript or WebGL2 the same links open
the pages directly. Native radio inputs and disclosures keep projects and
notes readable without scripts. The letter uses `mailto:` for replies.

## Rendering and images

- Three.js draws every 3D view with WebGL2. Optional WebGPU compute only
  estimates sunlight visibility at each mountain ridge vertex. The CPU
  takes over if the pass is unavailable, fails or times out. Static HTML
  and links remain usable without WebGL2 or JavaScript and on context loss.
- The aim is a natural, muted landscape with real surface relief. Model
  cliffs, stones, branches and grass blades as geometry. Use procedural
  materials for fine grain, normals, roughness and wetness. Never substitute
  image maps or baked textures for detail. Only shadow depth, water reflections
  and refraction use runtime render targets. The mist shader combines view
  distance, procedural 3D noise and day/night lighting across sky, land and
  water, without sprites or a screen fade.
- Asset audit: no raster files in `src/` and no `grain.png`, `massif.png`
  or other detail maps in `dist/`. Its 11 raster images are for HTML and
  sharing only: `entrance.webp`, `entrance-narrow.webp` and five `area-*.webp`
  files for loading and fallback, `journal.webp`, `postcard.webp` and
  `particles.webp` for project covers, and `og-cover.png` for sharing.
  `favicon.svg` is the site icon.

## Quick start

Requires Node.js 24 / npm.

```sh
sh local.sh npm ci          # install dependencies
sh local.sh npm run build   # build into dist/
sh local.sh npm run preview # serve at http://127.0.0.1:4173/
sh local.sh npm test        # build checks, page checks, screenshots
```

## Configuration

- Text, links and page content: `src/config/site.js`
  (placeholder persona and `example.com` addresses; replace before launch).
- Accent color: `--accent` in the first `:root` block of `src/styles.css`.
- Viewpoint coordinates: `src/world.css`. Reading layouts: `src/reading.css`.
  The build decodes `src/heading.woff2.b64` to `dist/fonts/heading.woff2`.
  Check that the heading font subset covers any new characters when editing the text.
- Do not edit `dist/` by hand and do not open the root templates directly;
  always build first.

## Deployment

Upload the whole `dist/` directory to any static host, keeping the
directory layout and bundled license files. The server must serve module
scripts, WebP and WOFF2 with correct content types.

## Verification and limits

Targets modern browsers and phones released after 2021, with quality tiers.
One homepage run on 2026-12-30 used headless Chromium with SwiftShader
software rendering and reduced motion. Both simulated viewports ran at
`compact` quality with `lighting: webgl2`. Source:
`screenshots/fjord/{desktop,mobile}/startup.json`.

| Viewport | Drawing buffer | `fjord-render` | `fjord-ready` | `twoFrames` |
| --- | --- | ---: | ---: | ---: |
| Desktop 1440 × 900 | 1024 × 640 | 2649 ms | 4175 ms | 4275 ms |
| Mobile 390 × 844 | 550 × 1190 | 1827 ms | 3260 ms | 3332 ms |

Times are cumulative from navigation to the render stage, scene readiness
and a sample two animation frames after the test detects readiness.
`metrics.json` describes screenshot detail, edges and highlights, not FPS.
Hardware startup, the WebGPU path and sustained device frame rates remain
unverified. `screenshots/fjord/pass5/` contains `entry-home.png`, the five
`entry-*.png` stops, `page-*.png` reading views, their `mobile-` counterparts,
fog stages, destinations and returns. See [HANDOFF.md](HANDOFF.md) for checks.

Game-level realism is a goal, not a claim. Repeated rock and plant shapes,
shoreline contact shadows and breaking waves need more work. Reflections,
refraction and fog are approximations, not real-time ray tracing.

## Project docs

- `AGENTS.md`: constraints and working rules for contributors/agents.
- `HANDOFF.md`: project status and known issues.

## License

AGPL-3.0-only. See [LICENSE](LICENSE). Copyright (C) 2026 MIOYULIN.

Third-party components keep their own licenses: three.js (MIT),
lucide (ISC), Noto Sans SC and Noto Serif CJK SC (SIL OFL 1.1); license files are
included in the build output.
