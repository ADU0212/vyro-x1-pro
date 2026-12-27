import { product } from './config.js';

// One animation loop for the page. It sleeps when nothing on screen needs it.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const span = (v, a, b) => clamp((v - a) / (b - a));

const jobs = new Set();
let raf = 0, last = 0;
function loop(now) {
  raf = 0;
  const dt = Math.min(50, now - last || 16); last = now;
  let busy = false;
  for (const job of jobs) if (job.active && job.run(dt, now)) busy = true;
  if (busy) wake();
}
export function wake() { if (!raf) raf = requestAnimationFrame(loop); }
export function addJob(run, active = false) { const job = { run, active }; jobs.add(job); return job; }

// Follows how far a section has been scrolled through. mode "pin" is for tall sections with a sticky child.
export function track(el, fn, { mode = 'pin', smooth = 9, margin = '10%' } = {}) {
  let p = -1, target = 0;
  const measure = () => {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    target = mode === 'pin' ? clamp(-r.top / Math.max(1, r.height - vh)) : clamp((vh - r.top) / (vh + r.height));
  };
  const job = addJob(dt => {
    measure();
    const next = p < 0 || reduced.matches ? target : mix(p, target, 1 - Math.exp(-dt / 1000 * smooth));
    const moving = Math.abs(next - target) > .0004;
    if (next !== p) { p = moving ? next : target; fn(p); }
    return moving;
  });
  new IntersectionObserver(([e]) => { job.active = e.isIntersecting; wake(); }, { rootMargin: margin }).observe(el);
  return { get value() { return Math.max(p, 0); }, refresh() { p = -1; job.active = true; wake(); } };
}
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake, { passive: true });

export function reveals() {
  const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .2, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(el => {
    if (el.dataset.reveal === 'lines') el.innerHTML = el.innerHTML.split(/<br\s*\/?>/).map((l, i) => `<span class="line"><span style="--d:${i}">${l}</span></span>`).join(' ');
    io.observe(el);
  });
}

export function magnetic() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduced.matches) return;
  document.querySelectorAll('.btn').forEach(b => {
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', `${((e.clientX - r.x) / r.width - .5) * 10}px`);
      b.style.setProperty('--my', `${((e.clientY - r.y) / r.height - .5) * 8}px`);
    });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); });
  });
}

export function countUp(el, to, locale) {
  const show = v => { el.textContent = Math.round(v).toLocaleString(locale); };
  if (reduced.matches) return show(to);
  let t = 0;
  const job = addJob(dt => { t += dt / 1000 / product.motion.countSeconds; const k = 1 - (1 - clamp(t)) ** 4; show(to * k); if (t >= 1) { job.active = false; return false; } return true; }, true);
  wake();
}
