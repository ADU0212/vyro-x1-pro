// Exploded view: scrolling separates the layers, walks through them, then closes the mouse again.
import { product, asset } from './config.js';
import { state, on } from './state.js';
import { track, span, ease, reduced } from './motion.js';

// Same camera as the layer renders in model/render.py, so labels land on the real parts.
const spot = ([x, y, z]) => { z -= 1.4; const R = 13.2; return [50 + 100 * (-.61566 * x - .78801 * y) / R, 50 - 100 * (.39401 * x - .30783 * y + .86603 * z) / R]; };
const OPEN = [.01, .17], STEPS = [.25, .86], SHUT = [.88, .99];

export function initInside() {
  const sec = document.querySelector('#inside'), list = document.querySelector('#parts'), box = document.querySelector('#assembly');
  list.innerHTML = product.parts.map((p, i) => `<button class="part" aria-pressed="false" data-i="${i}"><b>${p.name}</b><span><i>${p.text}</i></span></button>`).join('');
  box.innerHTML = product.parts.map((p, i) => `<div class="layer" style="--i:${i}"><img alt="" width="1100" height="1100">${p.marks.map(([t, ...at], n) => { const [x, y] = spot(at); return `<div class="mark ${x < 45 ? 'l' : x > 62 ? 'edge' : ''}" style="left:${x}%;top:${y}%;--n:${n}"><em>${t}</em></div>`; }).join('')}</div>`).join('');
  const rows = [...list.children], layers = [...box.children];
  const paintLayers = () => layers.forEach((l, i) => { l.firstChild.src = asset(product.assets.layer(state.finish, i)); });
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); paintLayers(); on('finish', paintLayers); } }, { rootMargin: '100%' }).observe(sec);

  let lit = -2, hover = -1, scrolled = -1;
  const light = () => {
    const i = hover >= 0 ? hover : scrolled; if (i === lit) return; lit = i;
    rows.forEach((r, k) => r.setAttribute('aria-pressed', k === i)); layers.forEach((l, k) => { l.classList.toggle('lit', k === i); l.classList.toggle('dim-out', i >= 0 && k !== i); });
  };
  track(sec, p => {
    const tall = innerWidth <= 1080, gap = tall ? 21 : 23.500;
    let k = ease(span(p, ...OPEN)) * (1 - ease(span(p, ...SHUT))); if (reduced.matches) k = k > .5 ? 1 : 0;
    layers.forEach((l, i) => l.style.setProperty('--shift', ((i - 1.5) * gap * k + [3, 1, -1, -3][i] * k).toFixed(2)));
    const q = span(p, ...STEPS) * 4; scrolled = p >= STEPS[0] && p < STEPS[1] ? Math.min(3, Math.floor(q)) : -1;
    rows.forEach((r, i) => r.style.setProperty('--fill', p < STEPS[0] ? 0 : Math.min(1, Math.max(0, q - i))));
    light();
  }, { smooth: product.motion.insideSmooth });

  const go = p => scrollTo({ top: sec.offsetTop + p * (sec.offsetHeight - innerHeight), behavior: reduced.matches ? 'auto' : 'smooth' });
  rows.forEach((r, i) => {
    r.onclick = () => { hover = -1; go(STEPS[0] + (STEPS[1] - STEPS[0]) * (i + .5) / 4); };
    r.onpointerenter = e => { if (e.pointerType === 'mouse' && scrolled >= 0) { hover = i; light(); } };
    r.onpointerleave = () => { hover = -1; light(); };
  });
  // Point at a layer in the picture to pick it.
  box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || scrolled < 0) return; const r = box.getBoundingClientRect(); hover = Math.max(0, Math.min(3, Math.round(((e.clientY - r.y) / r.height - .5) / .235 + 1.5))); light(); });
  box.addEventListener('pointerleave', () => { hover = -1; light(); });
  box.addEventListener('click', () => { if (hover >= 0) rows[hover].click(); });
  document.querySelector('#assemble').onclick = () => go(1);
}
