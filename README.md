# VYRO X1 PRO

**Precision in Every Move.** An interactive 3D product site for a concept wireless gaming mouse.

### [Open the live site →](https://adu0212.github.io/vyro-x1-pro/)

[![Moving preview: the mouse turns through its four colours, then comes apart into four layers](docs/images/preview.webp)](https://adu0212.github.io/vyro-x1-pro/)

VYRO is a made-up brand, and this is a product page to play with, not only to scroll past. You can turn the mouse, take it apart, click its buttons, change its colour and light, put your name on it and go through a demo checkout. The mouse is an original design, modelled and rendered in Blender for this site.

The site is plain HTML, CSS and JavaScript with no framework and no build step. It was built with the help of AI tools.

## What you can do

| Section | What happens |
| --- | --- |
| **Home** | Drag the mouse, or use the arrow keys, to turn it through 360 degrees |
| **Design story** | The camera moves around a live 3D model as you scroll |
| **Inside** | The mouse separates into four layers. Pick a part to light it up |
| **Click Lab** | Press the mouse and hear three switch types. Then try the 5 second click test, the 15 second aim test, or the 800, 1200 and 1800 DPI steps |
| **Customise** | Four colours, light effects with underglow, and a name engraved on the palm. Save the result as a share card, or view it on your desk in AR |
| **Buy** | A bag that remembers your build, and a demo checkout that takes no payment |

## Screenshots

**Design story**

![The black mouse close up on blue, beside the words Precision without hesitation](docs/images/story.webp)

**Inside the mouse**

![The mouse separated into four layers, with the battery, optical sensor and USB-C port labelled](docs/images/inside.webp)

| Click speed test | DPI steps |
| --- | --- |
| ![Click Lab with the mouse seen from above beside the click speed test](docs/images/lab.webp) | ![Click Lab showing how far the cursor moves at 800 DPI](docs/images/dpi.webp) |
| **Customise** | **Buy** |
| ![The red mouse with a glowing underlight in the customiser](docs/images/customise.webp) | ![The buy section with the red mouse, price and quantity](docs/images/buy.webp) |

**Performance**

![Side view of the mouse with its height marked, beside the 49 gram weight](docs/images/performance.webp)

**On a phone**

| Home | Click Lab | Customise |
| --- | --- | --- |
| ![Home section at phone size](docs/images/phone-home.webp) | ![Click Lab at phone size](docs/images/phone-click-lab.webp) | ![Customiser at phone size](docs/images/phone-customise.webp) |

## Built with

- **HTML, CSS and JavaScript modules** for the whole site
- **three.js** for the live 3D story and customiser
- **Canvas** for the 360 degree turn, from 60 Blender renders per colour
- **Web Audio** for the click sounds, with no sound files
- **WebXR and USDZ** for AR on Android and iPhone
- **Blender and Python** for the mouse model and its renders
- **Playwright** for the browser tests

## Test results

| Lighthouse | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Mobile | 93 | 100 | 100 | 100 |
| Desktop | 100 | 100 | 100 | 100 |

Measured on a local server on 27 December 2026. The layout was checked at eight widths from 320 to 1920 pixels in Chrome. Safari, Firefox, real phones and AR on a real phone have not been tested yet. The [test report](docs/TEST_REPORT.md) has the details.

## Run it on your computer

```
git clone https://github.com/ADU0212/vyro-x1-pro.git
cd vyro-x1-pro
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
