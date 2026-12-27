# Test report

Run on 27 December 2026 with Chrome on Linux, in a cloud machine without a graphics card. WebGL ran in software.

## Results

| Check | Result |
| --- | --- |
| `python tools/verify.py rebuild` | Passed: 4 finishes, 288 images, 3D model, fonts, scripts, links, no old brand name |
| `node tools/test.mjs` | All groups passed, no console errors |
| `python tools/offline.py rebuild` | 8.7 MB file. Opened from disk with the network off: turning, colours, exploded view and live 3D worked, no errors |

| Test group | Passed | What it covers |
| --- | --- | --- |
| features | 23 of 23 | Hero drag and keys, colours in every section, menu, number animation, exploded view and reassembly |
| lab | 8 of 8 | Three switches, buttons, mute, five second test, best score, saved choices |
| viewer | 8 of 8 | Views, zoom, reset, arrow keys |
| extras | 9 of 9 | Light colours, breathe, wave, spectrum, underglow |
| name | 3 of 3 | Engraving and its text rules |
| play | 9 of 9 | Share card, AR message on a computer, iPhone AR file, bag with a custom build, aim test |
| dpi | 9 of 9 | 800, 1200 and 1800 steps, cursor distance, keyboard, saved choice |
| dialogs | 22 of 22 | Bag, quantity, remove, subtotal, demo checkout, focus and Escape |
| layout | 8 of 8 | 320, 375, 390, 430, 768, 1024, 1440 and 1920 wide: no sideways scroll, nothing cut off, touch sizes, menu |
| fallback | 7 of 7 | Reduced motion and no WebGL |

## Lighthouse 13.9.1, local server

| | Performance | Accessibility | Best practices | SEO | Largest paint | Blocking | Layout shift |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mobile | 93 | 100 | 100 | 100 | 2.5 s | 250 ms | 0.001 |
| Desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 ms | 0.001 |

A real host adds network time, so expect slightly different numbers.

## AR

- Android path: the camera session, finding a surface, placing the mouse and leaving were run in a simulated room (IWER). The mouse was placed on the floor at true size.
- iPhone path: the USDZ file was built in the browser and opened in Blender. It measures 65 by 124 by 40 mm.
- Neither was tried on a real phone.

## Not tested, and known limits

- Real phones and tablets, and Safari and Firefox on any device. Phone sizes were emulated in Chrome.
- Frame rate on a real graphics card. The 60 fps target is not confirmed. The page draws nothing while it is at rest.
- Screen readers. Roles, names, focus and contrast were checked by tools only.
- How the click sounds feel. The code runs, but nobody has listened to them on speakers here.
- Light effects are not part of the iPhone AR file.
- The DPI steps are a simulation. A web page cannot read or change a real mouse.
- The product, its specifications and the checkout are a concept. No payment exists.
