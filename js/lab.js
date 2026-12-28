// Click Lab: a mouse you can press, three switches, a live trace of the sound and a five second test.
import { product, asset } from './config.js';
import { state, set, on, load, save, switchType } from './state.js';
import { addJob, wake, clamp, reduced } from './motion.js';
import { click } from './sound.js';
import { initAim } from './aim.js';
import { initDpi } from './dpi.js';

const $ = s => document.querySelector(s), SECONDS = 5;

export function initLab() {
  initAim();
  const mouse = $('#lab-mouse'), imgs = [...mouse.querySelectorAll('img')], sec = $('#click-lab');
  const fill = () => imgs.forEach(im => { im.src = asset(product.assets.lab(state.finish, im.dataset.lab)); });
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); fill(); on('finish', fill); } }, { rootMargin: '100%' }).observe(sec);

  /* Trace: the force curve of the chosen switch, with your presses travelling across it */
  const cv = $('#scope'), cx = cv.getContext('2d'); let pulses = [], depth = 0, down = false;
  const at = (c, x) => { for (let i = 1; i < c.length; i++) if (x <= c[i][0]) { const [a, b] = [c[i - 1], c[i]], t = (x - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; } return c.at(-1)[1]; };
  let shape = switchType().curve.map(p => [...p]);
  const draw = now => {
    const w = cv.width, h = cv.height, m = 14, c = switchType().curve; cx.clearRect(0, 0, w, h);
    const X = x => m + x * (w * .42 - m), Y = y => h - m - y * (h - 2 * m);
    cx.lineWidth = 5; cx.lineJoin = 'round'; cx.strokeStyle = '#ffffff40'; cx.beginPath(); for (let i = 0; i <= 90; i++) cx.lineTo(X(i / 90), Y(at(c, i / 90))); cx.stroke();
    cx.strokeStyle = '#4d73ff'; cx.beginPath(); for (let i = 0; i <= 90 * depth; i++) cx.lineTo(X(i / 90), Y(at(c, i / 90))); cx.stroke();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(X(depth), Y(at(c, depth)), 10, 0, 7); cx.fill();
    // Sound: one decaying burst per press or release
    const x0 = w * .48, ww = w - x0; cx.strokeStyle = '#4d73ff'; cx.lineWidth = 3.5; cx.beginPath(); const s = switchType();
    for (let i = 0; i <= 260; i++) { const t = (1 - i / 260) * 900; let y = 0; for (const p of pulses) { const d = now - p.t - t; if (d >= 0 && d < 260) y += p.a * Math.exp(-d / 48) * Math.sin(d * (.16 + s.pitch / 4200)); } cx.lineTo(x0 + ww * i / 260, h / 2 - y * h * .43); } cx.stroke();
  };
  const job = addJob((dt, now) => {
    const goal = down ? 1 : 0; depth = reduced.matches ? goal : clamp(depth + (goal ? dt / 55 : -dt / 90)); pulses = pulses.filter(p => now - p.t < 1250); draw(now);
    return pulses.length > 0 || depth !== goal;
  }, true);
  const note = () => { const s = switchType(); $('#switch-note').textContent = `${s.force}. ${s.note}`; job.active = true; wake(); };
  on('switch', () => { note(); }); note();

  /* Pressing */
  function press(side, gain = 1) {
    mouse.classList.remove('L', 'R'); mouse.classList.add(side === 'left' ? 'L' : 'R'); down = true; pulses.push({ t: performance.now(), a: state.sound ? 1 : .5 });
    click('down', { pan: side === 'left' ? -.35 : .35, gain }); wake(); hit();
  }
  function lift(side) {
    if (!down) return; down = false; mouse.classList.remove('L', 'R'); pulses.push({ t: performance.now(), a: .45 }); click('up', { pan: side === 'left' ? -.35 : .35 }); wake();
  }
  mouse.querySelectorAll('.pad').forEach(b => {
    const side = b.dataset.pad;
    b.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button > 2) return; b.setPointerCapture(e.pointerId); press(e.button === 2 ? 'right' : side); });
    ['pointerup', 'pointercancel'].forEach(n => b.addEventListener(n, () => lift(side)));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) press(side); } });
    b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') lift(side); });
    b.addEventListener('blur', () => lift(side));
  });

  const mute = $('#mute'), showMute = () => { mute.setAttribute('aria-pressed', !state.sound); mute.setAttribute('aria-label', state.sound ? 'Mute click sounds' : 'Unmute click sounds'); };
  mute.onclick = () => { set('sound', !state.sound); if (state.sound) click(); }; on('sound', showMute); showMute();

  /* Five second test: idle, armed (waiting for the first click), running, done */
  const race = $('#race'), start = $('#race-start'), status = $('#race-status'); let mode = 'idle', hits = 0, t0 = 0, best = Number(load('best', 0)) || 0;
  const showBest = () => { $('#race-best').textContent = best ? `${best.toFixed(1)} per second` : 'None yet'; };
  const show = (left, cps) => { race.style.setProperty('--left', left / SECONDS); $('#race-time').textContent = `${left.toFixed(1)} s`; $('#race-hits').textContent = hits; $('#cps').textContent = cps.toFixed(1); };
  const clock = addJob((dt, now) => {
    const used = (now - t0) / 1000; if (used >= SECONDS) { finishRace(); return false; }
    show(SECONDS - used, hits / Math.max(used, .6)); return true;
  });
  function arm() { mode = 'armed'; hits = 0; clock.active = false; show(SECONDS, 0); start.textContent = 'Restart'; status.textContent = 'Ready. Your first click starts the clock.'; mouse.querySelector('.pad').focus({ preventScroll: true }); if (innerWidth <= 1080) mouse.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' }); }
  function hit() {
    if (mode === 'armed') { mode = 'run'; t0 = performance.now(); clock.active = true; status.textContent = 'Go!'; }
    if (mode === 'run') { if (performance.now() - t0 >= SECONDS * 1000) return finishRace(); hits++; wake(); }
  }
  function finishRace() {
    if (mode !== 'run') return; mode = 'done'; clock.active = false; const cps = hits / SECONDS; show(0, cps);
    const record = cps > best; if (record) { best = cps; save('best', best); showBest(); }
    status.textContent = `${hits} click${hits === 1 ? '' : 's'} in five seconds.${record ? ' New personal best.' : ''}`; start.textContent = 'Go again';
  }
  initDpi(() => mode === 'armed' || mode === 'run');
  start.onclick = arm; showBest(); show(SECONDS, 0);
}
