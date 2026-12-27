// Aim test: hit as many targets as you can in fifteen seconds.
import { product } from './config.js';
import { load, save, set, state } from './state.js';
import { addJob, wake, clamp, reduced } from './motion.js';
import { click } from './sound.js';

const $ = s => document.querySelector(s), { seconds, hit: HIT, miss: MISS, ranks } = product.aim;
export const aimRank = score => ranks.filter(r => score >= r[0]).at(-1)[1];

export function initAim() {
  const field = $('#aim-field'), box = $('#aim'), panel = $('#lab-panel'), start = $('#aim-start'), status = $('#aim-status');
  let mode = 'idle', hits = 0, misses = 0, t0 = 0, last = null, sum = 0, best = Number(load('aim', 0)) || 0, born = 0;
  const score = () => Math.max(0, hits * HIT - misses * MISS);
  const show = left => {
    box.style.setProperty('--left', left / seconds); $('#aim-time').textContent = `${left.toFixed(1)} s`; $('#aim-score').textContent = score().toLocaleString(product.locale);
    $('#aim-hits').textContent = hits; $('#aim-acc').textContent = `${hits + misses ? Math.round(hits / (hits + misses) * 100) : 0}%`; $('#aim-best').textContent = best ? `${best.toLocaleString(product.locale)}, ${aimRank(best)}` : 'None yet';
  };
  const clock = addJob((dt, now) => { const left = seconds - (now - t0) / 1000; if (left <= 0) { finish(); return false; } show(left); return true; });

  function target() {
    field.querySelector('.target')?.remove();
    const w = field.clientWidth, h = field.clientHeight, k = clamp((performance.now() - t0) / 1000 / seconds), r = (w < 560 ? 66 : 84) - k * 20, pad = 14;
    let x, y, n = 0; do { x = pad + Math.random() * (w - r - 2 * pad); y = pad + Math.random() * (h - r - 2 * pad); } while (last && Math.hypot(x - last[0], y - last[1]) < Math.min(w, h) * .28 && ++n < 12);
    last = [x, y]; const b = document.createElement('button'); b.className = 'target'; b.setAttribute('aria-label', 'Target'); b.style.cssText = `width:${r}px;height:${r}px;left:${x}px;top:${y}px`; field.append(b); born = performance.now(); return b;
  }
  function mark(x, y, ok) { const i = document.createElement('i'); i.className = ok ? 'ok' : 'no'; i.style.cssText = `left:${x}px;top:${y}px`; i.textContent = ok ? `+${HIT}` : `−${MISS}`; field.append(i); setTimeout(() => i.remove(), 620); }
  function begin() {
    mode = 'run'; hits = misses = sum = 0; last = null; field.hidden = false; panel.classList.add('aiming'); t0 = performance.now(); clock.active = true; start.textContent = 'Restart'; status.textContent = 'Go!';
    if (innerWidth <= 1080) panel.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
    target(); wake();
  }
  function finish() {
    if (mode !== 'run') return; mode = 'done'; clock.active = false; field.replaceChildren(); field.hidden = true; panel.classList.remove('aiming');
    const s = score(), record = s > best; if (record) { best = s; save('aim', best); } show(0); $('#aim-rank').textContent = `points. ${aimRank(s)}`;
    status.textContent = `${hits} hit${hits === 1 ? '' : 's'}${hits ? `, one every ${Math.round(sum / hits)} ms` : ''}.${record ? ' New personal best.' : ''}`; start.textContent = 'Go again';
  }
  // Both hits and misses count on press, like a real game. Enter works on a focused target.
  function shoot(x, y, ok) {
    if (mode !== 'run') return;
    if (ok) { hits++; sum += performance.now() - born; click(); target(); } else { misses++; click('up'); }
    mark(x, y, ok); show(Math.max(0, seconds - (performance.now() - t0) / 1000));
  }
  field.addEventListener('pointerdown', e => { e.preventDefault(); const r = field.getBoundingClientRect(); shoot(e.clientX - r.x, e.clientY - r.y, !!e.target.closest('.target')); });
  field.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && e.target.matches('.target')) { e.preventDefault(); const [x, y] = last; shoot(x, y, true); field.querySelector('.target')?.focus(); } });
  start.onclick = e => { begin(); if (e.detail === 0) field.querySelector('.target').focus({ preventScroll: true }); };

  const games = [...document.querySelectorAll('[data-game]')];
  games.forEach(b => { b.onclick = () => { if (mode === 'run') finish(); games.forEach(g => { const on = g === b; g.setAttribute('aria-pressed', on); document.getElementById(g.dataset.game).hidden = !on; }); }; });
  show(seconds);
}
