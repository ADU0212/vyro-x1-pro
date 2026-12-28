// The 60 rendered angles, drawn on a canvas. Loads the nearest angles first and never shows a blank.
import { product, asset } from './config.js';
import { state, set, on } from './state.js';
import { reduced, addJob, wake, clamp } from './motion.js';

const N = product.assets.frameCount;
export const wrap = i => ((Math.round(i) % N) + N) % N;
const cache = new Map();
const save = navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2);
const small = matchMedia('(max-width: 700px)').matches;
export const step = Math.max(save ? 4 : small ? 2 : 1, window.VYRO_STEP || 1);     // phones and data saver use fewer angles

export function frame(finish, i) {
  const k = finish + i;
  if (!cache.has(k)) {
    if (window.VYRO_PACKED && i) return null;
    const im = new Image(); im.decoding = 'async'; im.src = asset(product.assets.frame(finish, i));
    cache.set(k, im);
  }
  return cache.get(k);
}
const ok = im => im && im.complete && im.naturalWidth;
function nearest(finish, i) {
  for (let d = 0; d <= N / 2; d++) for (const k of [wrap(i - d), wrap(i + d)]) { const im = cache.get(finish + k); if (ok(im)) return im; }
  return null;
}
// A packed build (tools/pack.py) carries the angles in two files per finish instead of 59 images.
async function unpack(finish) {
  for (const half of ['a', 'b'].slice(0, step > 1 ? 1 : 2)) {
    const pack = await (await fetch(`media/${finish}/spin-${half}.json`)).json();
    for (const i in pack) { const im = new Image(); im.src = `data:image/webp;base64,${pack[i]}`; await im.decode(); cache.set(finish + i, im); }
    wake();
  }
}
const loaded = new Set();
export async function loadAll(finish) {
  if (loaded.has(finish)) return; loaded.add(finish);
  if (window.VYRO_PACKED) return unpack(finish).catch(() => loaded.delete(finish));
  const from = state.frame, order = [];
  for (let d = 0; d <= N / 2; d += step) { order.push(wrap(from + d)); if (d) order.push(wrap(from - d)); }
  const queue = [...new Set(order.map(i => wrap(Math.round(i / step) * step)))];
  const work = async () => { while (queue.length) { const im = frame(finish, queue.shift()); try { await im.decode(); } catch { /* next */ } wake(); } };
  await Promise.all([work(), work(), work(), work()]);
}

// A canvas that shows the shared angle and finish. Changing finish cross-fades and keeps the angle.
export class Turntable {
  constructor(canvas, { shadow } = {}) {
    this.cv = canvas; this.cx = canvas.getContext('2d'); this.sh = shadow; this.offset = 0; this.fade = 1; this.old = null; this.drawn = '';
    this.job = addJob(dt => this.tick(dt));
    new IntersectionObserver(([e]) => { this.job.active = e.isIntersecting; wake(); }, { rootMargin: '20%' }).observe(canvas);
    on('frame', wake);
    on('finish', () => { this.old = this.last; this.fade = reduced.matches ? 1 : 0; frame(state.finish, wrap(state.frame)); wake(); });
  }
  tick(dt) {
    const i = wrap(Math.round((state.frame + this.offset) / step) * step);
    const want = frame(state.finish, i);
    const im = ok(want) ? want : nearest(state.finish, i);
    if (!im) return !!want && !want.complete;
    if (this.fade < 1) this.fade = clamp(this.fade + dt / 380);
    const tag = im.src.slice(-60) + im.src.length + this.fade;
    if (tag !== this.drawn) {
      this.drawn = tag;
      const w = this.cv.width, h = this.cv.height, c = this.cx;
      c.clearRect(0, 0, w, h);
      if (this.fade < 1 && this.old) { c.globalAlpha = 1 - this.fade ** 2; c.drawImage(this.old, 0, 0, w, h); }
      c.globalAlpha = this.old && this.fade < 1 ? Math.min(1, this.fade * 1.6) : 1; c.drawImage(im, 0, 0, w, h); c.globalAlpha = 1;
      this.last = im;
      if (this.sh) {   // a tiny copy, filled dark, becomes the soft shadow when CSS scales and blurs it
        const s = this.sh.getContext('2d'), n = this.sh.width;
        s.globalCompositeOperation = 'copy'; s.drawImage(im, 0, 0, n, n); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#02040c'; s.fillRect(0, 0, n, n);
      }
      this.cv.dataset.ready = '';
    }
    return this.fade < 1 || (!!want && !ok(want));
  }
}

// Drag, swipe and arrow keys turn the product. A flick carries on and settles.
export function rotatable(el, { onTap, onUse } = {}) {
  let p = null, v = 0;
  const glide = addJob(dt => { set('frame', state.frame + v * dt); v *= Math.exp(-dt / 260); if (Math.abs(v) < .002) { v = 0; set('frame', wrap(state.frame)); glide.active = false; } announce(); return glide.active; });
  const announce = () => { const a = wrap(state.frame) * 360 / N; el.setAttribute('aria-valuenow', a); el.setAttribute('aria-valuetext', `${a} degrees`); };
  el.addEventListener('pointerdown', e => { if (!e.isPrimary) return; loadAll(state.finish); p = { x: e.clientX, y: e.clientY, f: state.frame, t: e.timeStamp, lx: e.clientX, drag: false, b: e.button }; glide.active = false; v = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!p) return;
    const dx = e.clientX - p.x;
    if (!p.drag && Math.abs(dx) < 6) return;
    if (!p.drag) { p.drag = true; el.classList.add('dragging'); onUse?.(); }
    const k = N / Math.max(320, el.clientWidth * .95), dt = Math.max(1, e.timeStamp - p.t);
    v = v * .6 + (e.clientX - p.lx) * k / dt * .4; p.lx = e.clientX; p.t = e.timeStamp;
    set('frame', p.f + dx * k); announce();
  });
  const end = e => {
    if (!p) return; const was = p; p = null; el.classList.remove('dragging');
    if (e.type === 'pointerup' && !was.drag) return onTap?.(e, was.b);
    if (was.drag && !reduced.matches && e.timeStamp - was.t < 60) { v = clamp(v, -.12, .12); glide.active = true; wake(); } else set('frame', wrap(state.frame));
  };
  ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, end));
  el.addEventListener('keydown', e => {
    if (/^(Arrow|Home|End)/.test(e.key)) { glide.active = false; v = 0; }      // a key press stops the glide of an earlier drag
    const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (d) { e.preventDefault(); loadAll(state.finish); set('frame', wrap(state.frame + d)); announce(); onUse?.(); }
    if (e.key === 'Home') { e.preventDefault(); set('frame', 0); announce(); }
    if (e.key === 'End') { e.preventDefault(); set('frame', N - step); announce(); }
    if ((e.key === ' ' || e.key === 'Enter') && onTap) { e.preventDefault(); if (!e.repeat) onTap(null, 0); }
  });
  el.addEventListener('pointerenter', () => loadAll(state.finish), { once: true });
  on('frame', announce); announce();
}
