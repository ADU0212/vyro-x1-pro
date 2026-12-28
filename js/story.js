// Four chapters told with one continuous camera move.
import { product, asset } from './config.js';
import { state, finish, on } from './state.js';
import { track, mix, ease, span, clamp, reduced } from './motion.js';
import { getStage, supported } from './stage3d.js';

const C = [0, 0, 1.6];
const WIDE = [
  { az: 128, el: 30, dist: 46, target: C, roll: -6, x: 0, y: .02 },
  { az: 92, el: 7, dist: 34, target: [0, 0, 1.7], roll: 0, x: 0, y: .13 },
  { az: 28, el: -46, dist: 38, target: [0, 0, .9], roll: 14, x: .20, y: .02 },
  { az: 152, el: 36, dist: 20, target: [0, 2.6, 2.4], roll: -8, x: -.25, y: -.01 },
  { az: 66, el: 24, dist: 27, target: [-1, .2, 1.8], roll: 4, x: .23, y: .02 },
  { az: 40, el: 34, dist: 44, target: C, roll: 8, x: .1, y: 0 }
];
const TALL = WIDE.map((v, i) => ({ ...v, x: 0, y: [.1, .14, .15, .15, .15, .15][i], dist: v.dist * [.86, .80, .74, 1, .92, .86][i] }));
// Where each pose is held, as a share of the scroll.
const HOLD = [[0, 0], [.10, .20], [.33, .44], [.57, .68], [.81, .93], [1, 1]];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = c => (c[0] * .299 + c[1] * .587 + c[2] * .114) > 150;

export function initStory() {
  const el = document.querySelector('#design'), gl = el.querySelector('#story-gl'), stills = el.querySelector('#story-stills');
  const chapters = [...el.querySelectorAll('.ch')], dots = [...el.querySelectorAll('.story-dots li')];
  let stage = null, p = 0, live = false;

  const pose = () => {
    const K = innerWidth / innerHeight < .9 ? TALL : WIDE;
    let i = 0; while (i < HOLD.length - 2 && p > HOLD[i + 1][0]) i++;
    let t = ease(span(p, HOLD[i][1], HOLD[i + 1][0]));
    if (reduced.matches) t = Math.round(t);
    const a = K[i], b = K[i + 1], v = {};
    for (const k of ['az', 'el', 'dist', 'roll', 'x', 'y']) v[k] = mix(a[k], b[k], t);
    v.target = a.target.map((n, j) => mix(n, b.target[j], t));
    if (!reduced.matches) v.az += (p - (HOLD[i][0] + HOLD[i][1]) / 2) * 26;        // never quite still while you scroll
    return v;
  };
  function paint(v = p) {
    p = v;
    const s = finish().story.map(rgb), at = [.1, .27, .385, .505, .625, .745, .87];
    const tones = [s[0], s[0], s[1], s[1], s[2], s[2], s[3]];
    let k = 0; while (k < at.length - 1 && p > at[k + 1]) k++;
    const t = k === at.length - 1 ? 0 : ease(span(p, at[k], at[k + 1])), c = tones[k].map((n, j) => Math.round(mix(n, (tones[k + 1] || tones[k])[j], t)));
    el.style.setProperty('--bg', `rgb(${c})`); el.style.setProperty('--fg', light(c) ? '#080b12' : '#ffffff');
    el.dataset.bg = `rgb(${c})`;
    chapters.forEach((ch, i) => {
      const [a, b] = HOLD[i + 1], inn = span(p, a - .055, a + .005), out = span(p, b, b + .05), o = inn * (1 - out);
      ch.style.setProperty('--o', o.toFixed(3)); ch.style.setProperty('--y', (reduced.matches ? 0 : (1 - ease(inn)) - ease(out)).toFixed(3));
      ch.style.visibility = o > .01 ? '' : 'hidden'; dots[i].classList.toggle('on', p > a - .06 && p < (HOLD[i + 2]?.[0] ?? 2) - .06);
      stills.children[i]?.classList.toggle('on', !live && p > (i ? HOLD[i + 1][0] - .09 : -1) && p < (i < 3 ? HOLD[i + 2][0] - .09 : 2));
    });
    if (live) stage.show(pose());
    document.dispatchEvent(new Event('tone'));
  }
  const fill = () => { stills.innerHTML = ''; for (let i = 1; i <= 4; i++) { const im = new Image(); im.alt = ''; im.onerror = () => { im.onerror = null; im.src = asset(product.assets.profile(state.finish)); }; im.src = asset(product.assets.story(state.finish, i)); stills.append(im); } paint(); };

  track(el, paint, { smooth: product.motion.storySmooth });
  on('finish', () => { if (!live) fill(); else paint(); });

  const can = supported() && !reduced.matches;
  new IntersectionObserver(async ([e], io) => {
    if (!e.isIntersecting) return; io.disconnect();
    if (!can) return fill();
    try { stage = await getStage(); } catch (err) { console.warn('3D view unavailable, using images.', err); return fill(); }
    live = true; watch();
  }, { rootMargin: '120%' }).observe(el);
  const watch = () => new IntersectionObserver(([e]) => { if (e.isIntersecting) { stage.attach(gl); paint(); } }, { rootMargin: '30%' }).observe(el);
}
