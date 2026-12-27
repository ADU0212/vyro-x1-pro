# VYRO X1 PRO, notes for an assistant

- The site is `rebuild/`. Plain modules, no framework, no build step. Product facts belong in `rebuild/js/config.js`, not in the sections.
- Keep one animation loop (`motion.js`) and one WebGL renderer (`stage3d.js`). New animations use `addJob` and return false when they are at rest.
- Every feature needs a version for reduced motion, for no WebGL and for the keyboard.
- Copy is short, plain and honest: the product is a concept, the checkout is a demonstration.
- Before handing over: `python tools/verify.py rebuild`, `node tools/test.mjs`, and look at 390 and 1440 pixels wide.
- Do not publish the site without the owner's approval.
