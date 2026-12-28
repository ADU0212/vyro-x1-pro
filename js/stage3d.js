// Real-time product view (WebGL). One renderer is shared by the story and the customiser.
// If WebGL is missing or slow the page keeps using the rendered images.
import { asset, product } from './config.js';
import { state, finish, on } from './state.js';
import { addJob, wake, mix, reduced } from './motion.js';
import { EFFECTS, makeLooks } from './looks.js';

// Studio lights, matching model/scene.py: position, aim, size, strength, colour. Blender axes (z up).
const LIGHTS = [
  [[-6, 9, 13], [0, 0, 1.5], [7, 5], 22, '#fffbf5'], [[12, 0, 5], [0, 0, 1.6], [1.8, 15], 25, '#eaf2ff'],
  [[2, -13, 7], [0, 0, 1.6], [12, 2.2], 8, '#ffffff'], [[-12, -5, 3], [0, 0, 1.4], [1.6, 12], 11, '#dbe6ff'], [[3, 4, -11], [0, 0, 1], [9, 9], 2.2, '#d5e2ff']
];
const PART = { Shell: 'shell', Base: 'base', Spine: 'spine', 'Side buttons': 'side' };
const GLOW = { Symbol: .95, Light: 1.4, 'VYRO blue': .8, Accent: 0 };

let stage = null;
export function supported() {
  if (new URLSearchParams(location.search).has('nogl')) return false;
  const force = new URLSearchParams(location.search).has('gl');
  if (!force && (navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory < 2))) return false;
  try {
    const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !force });
    if (!c) return false; c.getExtension('WEBGL_lose_context')?.loseContext(); return true;
  } catch { return false; }
}

export function getStage() { return stage ||= build(); }

// A packed build stores the model as text, for hosts that refuse .glb files.
async function model(loader) {
  if (!window.VYRO_PACKED) return loader.loadAsync(asset(product.assets.model));
  const text = await (await fetch(`${product.assets.model}.json`)).json();
  return loader.parseAsync(Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer, '');
}

async function build() {
  const T = await import('../vendor/three.js');
  const loader = new T.GLTFLoader(); loader.setMeshoptDecoder(T.MeshoptDecoder);
  const [gltf, renderer] = await Promise.all([model(loader), Promise.resolve(new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }))]);
  const v3 = ([x, y, z]) => new T.Vector3(x, z, -y);           // Blender to three
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 120);

  const room = new T.Scene(); room.background = new T.Color('#b8ccff').multiplyScalar(.13);
  for (const [p, a, [w, h], k, c] of LIGHTS) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, .05), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }));
    m.position.copy(v3(p)); m.lookAt(v3(a)); room.add(m);
  }
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .015, .1, 60).texture; pm.dispose();
  const key = new T.DirectionalLight('#fffaf2', .35); key.position.copy(v3(LIGHTS[0][0])); scene.add(key);

  const mats = {}, want = {}, looks = makeLooks(T, renderer);
  gltf.scene.traverse(o => { if (o.isMesh) { const m = o.material; m.side = T.DoubleSide; m.envMapIntensity = m.name === 'Hole' ? 0 : 1; mats[m.name] = m; } });
  const body = new T.Group(); body.add(gltf.scene, looks.pool); scene.add(body);
  for (const n in GLOW) if (mats[n]) looks.light(mats[n]);
  if (mats.Shell) looks.engrave(mats.Shell);
  const { breatheSeconds } = product.motion, glowTo = new T.Color(); let poolTo = 0, dark = 0, darkTo = 0;
  function target() {
    const f = finish();
    for (const n in PART) { const [c, r, m] = f[PART[n]]; want[n] = { c: new T.Color(c), r, m }; }
    const g = state.glow, c = new T.Color(g.color === 'match' ? f.light : g.color), lit = g.effect !== 'off';
    looks.u.uMode.value = EFFECTS[g.effect]; glowTo.copy(c); poolTo = g.under && lit ? .9 : 0;
    for (const n in GLOW) want[n] = { c: c.clone().multiplyScalar(.12), e: new T.Color(1, 1, 1), k: n === 'Accent' ? (g.under ? 1.1 : 0) : GLOW[n], r: .4, m: 0 };
    want.Accent.c = new T.Color('#0c0d0f');
    if (reduced.matches) looks.u.uTime.value = breatheSeconds / 2;
  }
  target();
  let blend = 0;
  const paint = k => { looks.u.uGlow.value.lerp(glowTo, k); const pw = looks.pool.material.uniforms.uPower; pw.value = mix(pw.value, poolTo, k); looks.pool.visible = pw.value > .01; dark = mix(dark, darkTo, k); scene.environmentIntensity = 1 - dark * .45; key.intensity = .35 * (1 - dark * .5); renderer.toneMappingExposure = mix(renderer.toneMappingExposure, 2 ** (finish().exposure || 0), k); for (const n in want) { const m = mats[n], w = want[n]; if (!m) continue; m.color.lerp(w.c, k); m.roughness = mix(m.roughness, w.r, k); m.metalness = mix(m.metalness, w.m, k); if (w.e) { m.emissive.lerp(w.e, k); m.emissiveIntensity = mix(m.emissiveIntensity, w.k, k); } } };
  paint(1);

  let host = null, W = 0, H = 0, view = null;
  const ro = new ResizeObserver(() => size());
  function size() {
    if (!host) return; W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 1.75 : 2)); renderer.setSize(W, H, false); draw();
  }
  // view: az and el in degrees around the target, dist, roll, and x/y shift as a share of the screen
  function draw() {
    if (!host || !view || !W || renderer.xr.isPresenting) return;
    const { az, el, dist, roll = 0, target: t, x = 0, y = 0 } = view, a = az * Math.PI / 180, e = el * Math.PI / 180;
    const c = [t[0] - dist * Math.sin(a) * Math.cos(e), t[1] - dist * Math.cos(a) * Math.cos(e), t[2] + dist * Math.sin(e)];
    cam.position.copy(v3(c)); cam.up.set(0, 1, 0);
    if (Math.abs(Math.cos(e)) < .02) cam.up.copy(v3([Math.sin(a), Math.cos(a), 0]));
    cam.lookAt(v3(t)); cam.rotateZ(roll * Math.PI / 180);
    const aspect = W / H; cam.aspect = aspect; cam.fov = aspect > 1 ? 20.4 : 2 * Math.atan(Math.tan(10.2 * Math.PI / 180) / Math.max(aspect, .5)) * 180 / Math.PI;
    cam.setViewOffset(W, H, -x * W, y * H, W, H); cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  const change = () => { target(); if (reduced.matches) { paint(1); draw(); } else { blend = 750; wake(); } };
  // Moving light effects keep drawing only while the product is on screen.
  let seen = false; const eye = new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; wake(); });
  addJob(dt => { if (!seen || !host || reduced.matches || !looks.moving() || renderer.xr.isPresenting) return false; looks.u.uTime.value += dt / 1000; draw(); return true; }, true);
  const job = addJob(dt => { if (blend > 0) { blend = Math.max(0, blend - dt); paint(blend ? 1 - Math.exp(-dt / 110) : 1); draw(); return blend > 0; } return false; }, true);
  on('finish', change); on('glow', change);
  const name = () => { looks.setName(state.tag); draw(); };
  on('tag', name); document.fonts.load('700 100px Sora').then(name, name);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.add('no-gl'); });

  return {
    attach(el) { if (host === el) return; if (host) { ro.unobserve(host); eye.unobserve(host); } host = el; eye.observe(el); el.append(renderer.domElement); ro.observe(el); size(); },
    detach(el) { if (host === el) { ro.unobserve(host); eye.unobserve(host); renderer.domElement.remove(); host = null; } },
    show(v) { view = v; draw(); },
    // Studio lights down, so the glow can be judged.
    dim(on) { darkTo = on ? 1 : 0; if (reduced.matches) { paint(1); draw(); } else { blend = 750; wake(); } },
    // A still of the current build on a transparent ground, for the bag and the share card.
    still(v, size, type = 'image/webp') {
      const keep = [host, view, W, H], ratio = renderer.getPixelRatio(), was = dark; host = renderer.domElement; view = v; W = H = size;
      darkTo = dark = 0; paint(1); renderer.setPixelRatio(1); renderer.setSize(size, size, false); draw();
      const url = renderer.domElement.toDataURL(type, .86);
      [host, view, W, H] = keep; darkTo = dark = was; paint(1); renderer.setPixelRatio(ratio); if (W) renderer.setSize(W, H, false); draw();
      return url;
    },
    T, renderer, scene, cam, body, model: gltf.scene, pool: looks.pool, body0: looks.u.uBody.value, resize: size,
    get host() { return host; }, info: renderer.info
  };
}
