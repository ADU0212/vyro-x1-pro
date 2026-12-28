// Customiser: free 3D view with zoom, or the rendered angles where 3D is not available.
import { state, set, on, finish } from './state.js';
import { initTabs } from './glow.js';
import { initCard } from './card.js';
import { initAr } from './ar.js';
import { addJob, wake, mix, clamp, reduced } from './motion.js';
import { Turntable, loadAll, rotatable } from './frames.js';
import { getStage, supported } from './stage3d.js';
import { tick } from './sound.js';

const VIEWS = { hero: { az: 138, el: 38, zoom: 1 }, top: { az: 180, el: 88, zoom: 1 }, side: { az: 92, el: 10, zoom: 1.05 }, under: { az: 150, el: -58, zoom: 1 }, name: { az: 0, el: 56, zoom: 1.5, ty: -2, tz: 2.6 } };
const full = v => ({ ty: 0, tz: 1.75, ...v });
const $ = s => document.querySelector(s);

const POSTER = { az: 138, el: 40, dist: 38, target: [0, 0, 1.6], roll: -10 };
let makeThumb = () => '';
export const thumb = () => makeThumb();

export function initCustom() {
  const sec = $('#customise'), box = $('#viewer'), host = $('#viewer-gl'), cv = $('#viewer-frames');
  const table = new Turntable(cv), buttons = [...sec.querySelectorAll('[data-view]')];
  let stage = null, live = false, now = full(VIEWS.hero), goal = full(VIEWS.hero), tab = 'finish', vaz = 0, vel = 0, held = false, z = 1;

  const show = () => {
    const tall = innerWidth / innerHeight < .9;
    stage.show({ az: now.az, el: now.el, dist: (tall ? 33 : 40) / now.zoom, roll: 0, target: [0, now.ty, now.tz], x: 0, y: tall ? 0 : .055 });
  };
  const job = addJob(dt => {
    if (!live || stage.host !== host) return false;
    if (!held) { goal.az += vaz * dt; goal.el = clamp(goal.el + vel * dt, -88, 88); const f = Math.exp(-dt / 280); vaz *= f; vel *= f; if (Math.abs(vaz) + Math.abs(vel) < .002) vaz = vel = 0; }
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt / 90); let d = 0;
    for (const n of ['az', 'el', 'zoom', 'ty', 'tz']) { d += Math.abs(goal[n] - now[n]); now[n] = mix(now[n], goal[n], k); }
    if (d < .01) now = { ...goal };
    show(); return d >= .01 || held || vaz !== 0 || vel !== 0;
  }, true);
  const mark = n => buttons.forEach(b => b.classList.toggle('on', b.dataset.view === n));
  function to(n) {
    if (live) { const v = VIEWS[n === 'reset' ? 'hero' : n]; const turn = ((v.az - goal.az) % 360 + 540) % 360 - 180; goal = full({ ...v, az: goal.az + turn }); vaz = vel = 0; wake(); }
    else { set('frame', { hero: 0, reset: 0, top: 7, side: 52, under: 30, name: 23 }[n]); z = 1; cv.style.setProperty('--z', 1); loadAll(state.finish); }
    mark(n === 'reset' ? 'hero' : n);
  }
  const zoom = d => { if (live) { goal.zoom = clamp(goal.zoom * (d > 0 ? 1.3 : 1 / 1.3), .8, 3.4); wake(); } else { z = clamp(z * (d > 0 ? 1.25 : .8), .8, 2.4); cv.style.setProperty('--z', z); } };
  buttons.forEach(b => { b.onclick = () => to(b.dataset.view); });
  sec.querySelectorAll('[data-zoom]').forEach(b => { b.onclick = () => zoom(+b.dataset.zoom); });
  box.addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') zoom(1); else if (e.key === '-') zoom(-1); else if (e.key === '0') to('reset');
    else if (live) { const s = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (!s) return; goal.az += s[0]; goal.el = clamp(goal.el + s[1], -88, 88); wake(); } else return;
    e.preventDefault();
  });
  box.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(-e.deltaY); } }, { passive: false });
  box.addEventListener('dblclick', () => { if (live) { goal.zoom = goal.zoom > 1.4 ? 1 : 2; wake(); } });

  function drag() {      // one finger or the mouse turns it, two fingers zoom
    const pts = new Map(); let gap = 0;
    box.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]); box.setPointerCapture(e.pointerId); held = true; vaz = vel = 0; box.classList.add('dragging'); mark(''); wake(); });
    box.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], dt = Math.max(1, e.timeStamp - p[2]);
      pts.set(e.pointerId, [e.clientX, e.clientY, e.timeStamp]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) goal.zoom = clamp(goal.zoom * g / gap, .8, 3.4); gap = g; }
      else { const k = .34 / Math.sqrt(now.zoom); goal.az -= dx * k; goal.el = clamp(goal.el + (e.pointerType === 'touch' ? 0 : dy * k), -88, 88); vaz = mix(vaz, -dx * k / dt, .5); vel = e.pointerType === 'touch' ? 0 : mix(vel, dy * k / dt, .5); }
      wake();
    });
    const end = e => { pts.delete(e.pointerId); gap = 0; if (!pts.size) { held = false; box.classList.remove('dragging'); wake(); } };
    ['pointerup', 'pointercancel'].forEach(n => box.addEventListener(n, end));
  }

  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return; io.disconnect();
    if (supported()) { try { stage = await getStage(); } catch { stage = null; } }
    if (!stage) { box.setAttribute('role', 'slider'); box.setAttribute('aria-valuemin', 0); box.setAttribute('aria-valuemax', 354); buttons.find(b => b.dataset.view === 'under').hidden = true; loadAll(state.finish); return rotatable(box); }
    live = true; drag();
    new IntersectionObserver(([v]) => { if (v.isIntersecting) { stage.attach(host); box.classList.add('live'); show(); stage.dim(tab === 'glow'); } else { box.classList.remove('live'); stage.dim(false); } }, { rootMargin: '10%' }).observe(sec);
  }, { rootMargin: '80%' }).observe(sec);

  // Glow turns the studio lights down. Name moves the camera to the palm.
  initTabs(name => {
    const was = tab; tab = name; sec.classList.toggle('dark', name === 'glow'); if (live) stage.dim(name === 'glow');
    if (name === 'name') to('name'); else if (was === 'name') to('hero'); document.dispatchEvent(new Event('tone'));
  });
  initCard(() => stage ? stage.still(POSTER, 1080, 'image/png') : null); initAr(getStage);
  makeThumb = () => stage && (state.tag || state.glow.color !== 'match' || state.glow.effect !== 'steady' || state.glow.under) ? stage.still(state.tag ? { ...POSTER, az: 20, el: 48, roll: 0 } : POSTER, 280) : '';

  // The new page colour grows out of the swatch you pressed.
  let origin = [50, 80];
  sec.addEventListener('pointerdown', e => { const b = e.target.closest('.swatches button'); if (!b) return; const r = b.getBoundingClientRect(), s = sec.getBoundingClientRect(); origin = [(r.x + r.width / 2 - s.x) / s.width * 100, (r.y + r.height / 2 - s.y) / s.height * 100]; });
  const washes = document.createElement('div'); sec.prepend(washes);
  on('finish', () => {
    const w = document.createElement('div'); w.className = 'wash'; w.style.cssText = `background:${finish().tone};--x:${origin[0]}%;--y:${origin[1]}%`; washes.append(w);
    setTimeout(() => { while (washes.firstChild && washes.firstChild !== w) washes.firstChild.remove(); }, 950);
    $('#big-finish').textContent = finish().name; tick();
  });
  $('#big-finish').textContent = finish().name; mark('hero');
}
