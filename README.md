# VYRO X1 PRO

*Precision in Every Move.* An interactive product site for a concept wireless mouse: a modelled and rendered product, a live 3D view, a click test, an aim test, a DPI simulator, a customiser and a demonstration store. Plain HTML, CSS and JavaScript, no build step.

**Live site:** https://adu0212.github.io/vyro-x1-pro/

## Run it

```
python -m http.server 8000 -d rebuild
```

Open http://localhost:8000. A server is needed because browsers do not load JavaScript modules from `file://`. To look without a server, open `VYRO_X1_PRO_Offline.html`.

## What is in the folder

| Folder | What it holds |
| --- | --- |
| `rebuild/` | The finished site. This is what you deploy |
| `rebuild/js/config.js` | Brand, model name, price, colours, specifications, texts, light effects, ranks, animation settings |
| `rebuild/media/` | Four finishes, each with 60 turning angles, a profile, four layers, three Click Lab views and four story stills. Also the 3D model |
| `model/` | The mouse as Python code, the Blender scene and the render scripts |
| `scenes/` | Editable Blender files: turntable and exploded view |
| `tools/` | File check, browser tests, offline packer, small-file packer |
| `docs/` | [Deployment](docs/DEPLOYMENT.md), [changing name, colours and model](docs/CHANGE_THE_PRODUCT.md), [test report](docs/TEST_REPORT.md) |

## How it works

- **One state, many views.** `state.js` holds finish, switch, light, engraving, angle and bag, and tells every section when something changes. Choices are kept in `localStorage` under `vyro-x1-`.
- **One animation loop.** `motion.js` runs every animation and stops the loop when nothing on screen moves.
- **Two ways to show the product.** The hero turns through 60 Blender renders on a canvas, nearest angles first. The story and the customiser share one WebGL renderer. If WebGL is missing, both fall back to rendered images.
- **Light and engraving.** `looks.js` adds a few lines to the standard three.js material shaders: light patterns by position on the body, and a name projected onto the palm.
- **Exploded view.** The labels use the same camera maths as the layer renders, so they stay on the real parts.
- **DPI.** `dpi.js` shows how far the cursor goes for one inch of hand movement at 800, 1200 and 1800. It is a simulation, since a web page cannot read or change a real mouse.
- **Sound.** Click sounds are made with Web Audio. There are no sound files.
- **AR.** Android uses WebXR with the live model. iPhone and iPad get a USDZ file made in the browser with the chosen colours.

## Checks

```
python tools/verify.py rebuild          files, links, image sizes, model
node tools/test.mjs http://localhost:8000/     needs Playwright
python tools/offline.py rebuild         writes VYRO_X1_PRO_Offline.html
```

## Credits

Sora and Manrope are used under the SIL Open Font License, three.js under the MIT licence. Copies are in `rebuild/fonts` and `rebuild/vendor`. VYRO is a design concept: no real product, payment or delivery.
