# Change the name, price, colours or the mouse

## Name, price and texts

Open `rebuild/js/config.js`. `brand`, `name`, `shortName`, `tagline`, `description`, `price`, `currency`, `specs`, `specTable`, `dpi`, `box`, `warranty` and `care` fill the page. Change `storagePrefix` too, so an old bag does not appear under a new brand.

The rest of the brand is in these places:

- `rebuild/index.html`: page title and description, the chapter headlines, and two drawings near the top, `#wordmark` and `#mark`. Every logo on the page uses them.
- `rebuild/logo.svg`: browser tab icon.
- `model/shape.py`, `BLADE`: the symbol on the mouse. `model/scene.py`, `text(...)`: the print on the underside and the battery.

## A new colour

1. Add an entry to `FINISHES` in `model/scene.py` (linear colour values, `lin((r, g, b))` converts them).
2. Add an entry with the same id to `finishes` in `rebuild/js/config.js`.
3. Render it (below). The swatches, page colours, bag and tests pick it up.

## Change the shape

`model/shape.py` describes the body as distance fields. `OUTLINE` is the plan view, `CROWN` the height, `SEAM` the gap between the shell and the base, `split(y)` where that gap runs, and `PARTS` lists every part. All panels are cut from one body, so gaps stay even and the layers stay aligned.

```
pip install bpy numpy scipy scikit-image pillow fast-simplification
cd model
python shape.py --step 0.018            full detail for the renders
python render.py stills obsidian
python render.py layers obsidian
python render.py lab obsidian
python render.py story obsidian
python render.py spin obsidian          59 angles, 6 degrees apart
```

`bpy` is Blender as a Python package. With an installed Blender use `blender -b -P render.py -- spin obsidian`. Set `VYRO_DRAFT=1` for quick, grainy tests. `VYRO_MEDIA` writes somewhere other than `rebuild/media`.

The live 3D model comes from the same parts:

```
python shape.py --step 0.03 --out web.npz
python export_web.py
npx @gltf-transform/cli meshopt raw.glb ../rebuild/media/vyro-x1-pro.glb --level high
python save_scenes.py                   writes ../scenes/*.blend
```

## Use a different 3D model

Export a GLB in centimetres with the nose pointing to +Y in Blender, and name the materials `Shell`, `Base`, `Spine`, `Side buttons`, `Symbol`, `Light`, `VYRO blue` and `Accent`. The site recolours those. Then render the same picture set from your own file with the camera positions in `render.py`, and update the label positions under `parts` in `config.js`. The engraving position is in `rebuild/js/looks.js`.

Run `python tools/verify.py rebuild` at the end. It checks names, sizes and that all 60 angles differ.
