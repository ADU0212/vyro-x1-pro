// View on your desk, at true size. Android phones use WebXR with the live model. iPhones and iPads get a USDZ file for Quick Look.
import { product } from './config.js';

const $ = s => document.querySelector(s), CM = .01;

async function xr(stage) {      // Chrome on Android
  const { T, renderer, scene, cam, body } = stage, ui = $('#ar-ui'), hint = $('#ar-hint');
  ui.hidden = false;
  const session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: ui } }).catch(e => { ui.hidden = true; throw e; });
  const ring = new T.Mesh(new T.RingGeometry(.035, .04, 48), new T.MeshBasicMaterial({ color: product.finishes[0].tone })); ring.rotation.x = -Math.PI / 2; ring.matrixAutoUpdate = false; ring.visible = false; scene.add(ring);
  const flat = new T.Matrix4().makeRotationX(-Math.PI / 2); let hits = null, placed = false, yaw = 0, seen = -1e9;
  body.visible = false; body.scale.setScalar(CM); cam.clearViewOffset(); cam.near = .02; cam.far = 20; cam.updateProjectionMatrix();
  renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local'); await renderer.xr.setSession(session);
  hits = await session.requestHitTestSource({ space: await session.requestReferenceSpace('viewer') });
  session.addEventListener('select', () => {
    if (!ring.visible) return; body.position.setFromMatrixPosition(ring.matrix); const eye = renderer.xr.getCamera().position; yaw = Math.atan2(body.position.x - eye.x, body.position.z - eye.z) + Math.PI; body.rotation.y = yaw;
    body.updateMatrixWorld(); stage.body0.copy(body.matrixWorld).invert(); body.visible = placed = true; hint.textContent = 'True size. Walk around it, or tap to move it.';
  });
  renderer.setAnimationLoop((t, f) => {
    const hit = f?.getHitTestResults(hits)[0], pose = hit?.getPose(renderer.xr.getReferenceSpace());
    if (pose) seen = t; ring.visible = !!pose || t - seen < 700;      // surfaces flicker on real cameras, so hold the ring briefly
    if (pose) { ring.matrix.fromArray(pose.transform.matrix).multiply(flat); if (!placed) hint.textContent = 'Tap to place your mouse.'; }
    renderer.render(scene, cam);
  });
  $('#ar-exit').onclick = () => session.end();
  await new Promise(done => session.addEventListener('end', done, { once: true }));
  renderer.setAnimationLoop(null); renderer.xr.enabled = false; hits.cancel?.(); scene.remove(ring); ui.hidden = true;
  body.visible = true; body.scale.setScalar(1); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.updateMatrixWorld(); stage.body0.identity(); cam.near = 1; cam.far = 120; stage.resize();
}

export async function usdz(stage) {      // the current colours at true size
  const { T, model } = stage, root = new T.Group(), copy = model.clone(true); copy.scale.setScalar(CM);
  copy.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = 0; } }); root.add(copy); root.updateMatrixWorld(true);
  const data = await new T.USDZExporter().parseAsync(root, { quickLookCompatible: true });
  return new Blob([data], { type: 'model/vnd.usdz+zip' });
}

export function initAr(getStage) {
  const box = $('#ar'), text = $('#ar-text'), go = $('#ar-go'), ios = $('#ar-ios'), copy = $('#ar-copy');
  $('#ar-open').onclick = async () => {
    [go, ios, copy].forEach(b => { b.hidden = true; }); text.textContent = 'Checking your device.'; box.showModal(); document.body.classList.add('locked');
    const stage = await getStage().catch(() => null), android = stage && await navigator.xr?.isSessionSupported('immersive-ar').catch(() => false);
    if (android) { text.textContent = 'Your X1 Pro appears at its real size, 125 mm long. Your browser will ask to use the camera. The picture stays on your phone.'; go.hidden = false; go.onclick = () => { box.close(); xr(stage).catch(e => { console.warn(e); text.textContent = 'The camera view could not start. Check that your browser may use the camera, then try again.'; box.showModal(); }); }; return; }
    if (stage && document.createElement('a').relList.supports?.('ar')) { text.textContent = 'Your X1 Pro opens in the Apple AR viewer at its real size, in your colours. Light effects stay on this page.'; ios.href = URL.createObjectURL(await usdz(stage)); ios.hidden = false; return; }
    text.textContent = 'This needs a phone: Chrome on Android, or Safari on iPhone and iPad. Open this page there and press the same button.'; copy.hidden = false;
    copy.onclick = () => navigator.clipboard.writeText(location.href).then(() => { copy.textContent = 'Link copied'; }, () => { copy.textContent = 'Copy it from the address bar'; });
  };
}
