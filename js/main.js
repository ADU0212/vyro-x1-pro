import { product, money, asset } from './config.js';
import { state, set, on, finish, switchType } from './state.js';
import { track, reveals, magnetic, countUp, addJob, wake, reduced, clamp, mix } from './motion.js';
import { Turntable, rotatable, loadAll, frame, wrap } from './frames.js';
import { click } from './sound.js';
import { initStory } from './story.js';
import { initInside } from './inside.js';
import { initLab } from './lab.js';
import { initCustom } from './custom.js';
import { initShop } from './shop.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement;

/* Words from the product file */
$$('[data-bind]').forEach(el => { const k = el.dataset.bind; el.textContent = k === 'price' ? money(product.price) : product[k]; });
root.style.setProperty('--float', `${product.motion.floatSeconds}s`);
document.title = `${product.name}. ${product.tagline}`;

/* Finish and switch pickers, kept in step everywhere */
$$('[data-swatches]').forEach(box => {
  box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Finish');
  box.innerHTML = product.finishes.map(f => `<button style="--c:${f.swatch}" data-finish="${f.id}" aria-label="${f.name}" title="${f.name}"></button>`).join('');
  box.addEventListener('pointerover', e => { const id = e.target.dataset?.finish; if (id) frame(id, wrap(state.frame)); });
  box.addEventListener('click', e => { const id = e.target.closest('button')?.dataset.finish; if (id) set('finish', id); });
});
$$('[data-switches]').forEach(box => {
  box.innerHTML = product.switches.map(s => `<button data-switch="${s.id}">${s.name}</button>`).join('');
  box.addEventListener('click', e => { const id = e.target.closest('button')?.dataset.switch; if (id) { set('switch', id); click(); } });
});
function showFinish() {
  const f = finish(), lightTone = f.on !== '#ffffff';
  for (const [k, v] of Object.entries({ tone: f.tone, ink: f.ink, on: f.on, swatch: f.swatch, stage: f.stage, in: f.inside, 'in-on': isLight(f.inside) ? '#080b12' : '#f5f5f2', 'on-stage': isLight(f.stage) ? '#080b12' : '#ffffff' })) root.style.setProperty(`--${k}`, v);
  root.dataset.look = lightTone ? 'light' : Math.max(...f.tone.match(/\w\w/g).map(h => parseInt(h, 16))) < 64 ? 'night' : 'dark';
  $$('[data-finish]').forEach(b => b.setAttribute('aria-pressed', b.dataset.finish === f.id));
  $$('[data-finish-name]').forEach(e => { e.textContent = f.name; });
  $$('[data-profile]').forEach(im => { im.src = asset(product.assets.profile(f.id)); });
  tone();
}
const showSwitch = () => { $$('[data-switch]').forEach(b => b.setAttribute('aria-pressed', b.dataset.switch === state.switch)); $$('[data-switch-name]').forEach(e => { e.textContent = switchType().name; }); };
on('finish', showFinish); on('switch', showSwitch);

/* Navigation takes its colours from the section beneath it */
const nav = $('#nav'), zones = $$('[data-tone]'), links = $$('#menu a'), menuBtn = $('#menu-btn');
function isLight(c) { const n = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).map(Number); return n[0] * .299 + n[1] * .587 + n[2] * .114 > 150; }
function tone() {
  const y = nav.offsetHeight / 2; let z = zones[0], here = zones[0];
  for (const s of zones) { const t = s.getBoundingClientRect().top; if (t <= y) z = s; if (t <= innerHeight * .45) here = s; }
  const t = z.dataset.tone, c = t === 'finish' ? (z.classList.contains('dark') ? '#080b12' : finish().tone) : t === 'story' ? (z.dataset.bg || finish().story[0]) : t === 'inside' ? finish().inside : t === 'lab' ? '#080b12' : t;
  nav.style.setProperty('--bg', c); nav.style.setProperty('--fg', isLight(c) ? '#080b12' : '#ffffff');
  nav.classList.toggle('solid', scrollY > 40); nav.classList.toggle('soft', scrollY > 40 && ['design', 'inside', 'customise'].includes(z.id));
  $('meta[name=theme-color]').content = c;
  links.forEach(a => { const on = a.hash === `#${here.id}` || (here.id === 'inside' && a.hash === '#performance') || (here.id === 'buy' && a.hash === '#customise'); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
}
document.addEventListener('tone', tone); addEventListener('scroll', tone, { passive: true }); addEventListener('resize', tone);
const menu = open => { nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); menuBtn.querySelector('use').setAttribute('href', open ? '#i-x' : '#i-menu'); document.body.classList.toggle('locked', open); };
menuBtn.onclick = () => menu(!nav.classList.contains('open'));
links.forEach(a => a.addEventListener('click', () => menu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); menuBtn.focus(); } });
matchMedia('(min-width: 1081px)').addEventListener('change', () => menu(false));

/* Hero */
const pin = $('.hero-pin'), stage = $('#hero-product'), heroImg = $('#hero-img'), hint = $('#hero-hint');
heroImg.src = asset(product.assets.frame(state.finish, 0));
const table = new Turntable($('#hero-canvas'), { shadow: stage.querySelector('.shadow') });
// The sharp still shows at rest. The frames take over as soon as the angle changes.
const turned = () => { stage.classList.toggle('turned', wrap(state.frame + table.offset) !== 0 || table.fade < 1); };
on('frame', turned);
on('finish', () => { const im = new Image(); im.src = asset(product.assets.frame(state.finish, 0)); im.decode().catch(() => {}).then(() => { if (im.src.endsWith(asset(product.assets.frame(state.finish, 0)))) heroImg.src = im.src; heroImg.alt = `${finish().name} ${product.name} mouse`; setTimeout(turned, 420); }); turned(); loadAll(state.finish); });
let hintTimer; const say = t => { hint.textContent = t; clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint.textContent = 'Drag to turn'; }, 1400); };
rotatable(stage, {
  onUse: () => say(`${wrap(state.frame) * 6}°`),
  onTap: (e, button) => {
    click(); setTimeout(() => click('up'), 90); stage.classList.add('press'); setTimeout(() => stage.classList.remove('press'), 110); say(`${switchType().name} click`);
    const r = stage.getBoundingClientRect(), i = document.createElement('i'); i.className = 'ring'; i.style.left = `${e ? e.clientX - r.x : r.width * .4}px`; i.style.top = `${e ? e.clientY - r.y : r.height * .55}px`; stage.append(i); setTimeout(() => i.remove(), 720);
  }
});
on('frame', () => { if (stage.classList.contains('dragging')) say(`${wrap(state.frame) * 6}°`); });
if (matchMedia('(hover:hover)').matches && !reduced.matches) pin.addEventListener('pointermove', e => {
  const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
  stage.style.setProperty('--ry', `${x * 9}deg`); stage.style.setProperty('--rx', `${-y * 8}deg`); stage.style.setProperty('--tx', `${x * 16}px`); stage.style.setProperty('--ty', `${y * 12}px`);
});
track($('#overview'), p => {
  pin.style.setProperty('--p', p.toFixed(4)); table.offset = reduced.matches ? 0 : p * 16; if (p > .02) loadAll(state.finish);
  const gone = p > .33; $('.hero-info').style.visibility = $('.hero-side').style.visibility = gone ? 'hidden' : ''; turned(); wake();
}, { smooth: product.motion.heroSmooth });
new IntersectionObserver(([e]) => pin.classList.toggle('off', !e.isIntersecting)).observe(pin);

/* Performance rows with small working illustrations */
const rows = $('#spec-rows');
rows.innerHTML = product.specs.map(s => `<div class="spec-row"><p class="num"><span data-count="${s.value}">${s.value.toLocaleString(product.locale)}</span><small>${s.unit}</small></p><div><canvas data-art="${s.art}" width="1000" height="300" aria-hidden="true"></canvas><h3>${s.title}</h3><p>${s.text}</p></div></div>`).join('');
const ART = {
  // Sensor: a fine grid that sharpens around a moving point
  grid(c, w, h, t) { const px = w * (.5 + .36 * Math.sin(t * .9)), py = h * (.5 + .3 * Math.sin(t * 1.7)); for (let x = 12; x < w; x += 25) for (let y = 12; y < h; y += 25) { const d = Math.hypot(x - px, y - py), k = clamp(1 - d / 210); c.fillStyle = k > .05 ? '#1747ff' : '#9499a3'; const r = 2.5 + k * 8; c.fillRect(x - r / 2, y - r / 2, r, r); } },
  // Polling: 1,000 reports a second above, 8,000 below
  ticks(c, w, h, t) { [[16, 0, '#9499a3', 3], [128, h * .54, '#1747ff', 3]].forEach(([n, y, col, lw]) => { c.fillStyle = col; const s = w / n, o = (t * 60) % (w / 16); for (let i = -8; i < n + 1; i++) c.fillRect(i * s + o, y, lw, h * .4); }); },
  // Battery: twenty bars that drain slowly
  cell(c, w, h, t) { const n = 20, g = 12, bw = (w - g * (n - 1)) / n, lvl = n * (.62 + .38 * Math.cos(t * .5)); for (let i = 0; i < n; i++) { c.fillStyle = i < lvl ? '#1747ff' : '#c5c8ce'; c.fillRect(i * (bw + g), h * .12, bw, h * .76); } }
};
$$('[data-art]').forEach(cv => {
  const c = cv.getContext('2d'); let t = 0; const draw = () => { c.clearRect(0, 0, cv.width, cv.height); ART[cv.dataset.art](c, cv.width, cv.height, t); };
  const job = addJob(dt => { t += dt / 1000; draw(); return true; }); draw();
  if (!reduced.matches) new IntersectionObserver(([e]) => { job.active = e.isIntersecting; wake(); }).observe(cv);
});
const counts = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { counts.unobserve(e.target); countUp(e.target, +e.target.dataset.count, product.locale); } }), { threshold: .4 });
$$('[data-count]').forEach(el => counts.observe(el));

showFinish(); showSwitch(); reveals(); magnetic();
initStory(); initInside(); initLab(); initCustom(); initShop(); tone();

/* Loader: real progress of the first image, the fonts and the resting frame */
const loader = $('#loader'); let done = 0; const need = [heroImg.decode().catch(() => {}), document.fonts.load('600 40px Sora').catch(() => {}), document.fonts.load('500 16px Manrope').catch(() => {})];
need.forEach(p => p.then(() => { done++; loader.style.setProperty('--p', mix(8, 100, done / need.length)); }));
Promise.race([Promise.all(need), new Promise(r => setTimeout(r, 6000))]).then(() => setTimeout(() => {
  loader.classList.add('done'); root.classList.add('ready'); setTimeout(() => loader.remove(), 900);
  if (!navigator.connection?.saveData) setTimeout(() => loadAll(state.finish), 700);
}, reduced.matches ? 0 : 260));
