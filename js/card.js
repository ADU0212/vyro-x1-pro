// Share card: a 1080 by 1350 picture of your build and scores, drawn in the browser.
import { product, asset } from './config.js';
import { state, finish, switchType, glowName, load } from './state.js';
import { aimRank } from './aim.js';

const $ = s => document.querySelector(s);
const picture = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });

export async function draw(still) {
  const W = 1080, H = 1350, f = finish(), cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W; cv.height = H;
  await Promise.all([document.fonts.load('600 60px Sora'), document.fonts.load('600 30px Manrope')]);
  c.fillStyle = f.tone; c.fillRect(0, 0, W, H);
  const word = document.querySelector('#wordmark'); c.save(); c.translate(54, 230); c.scale((W - 108) / 578, 4.1); c.fillStyle = f.ink;
  word.querySelectorAll('path').forEach(p => c.fill(new Path2D(p.getAttribute('d')), 'evenodd')); c.restore();
  const im = await picture(still || asset(product.assets.frame(state.finish, 0)));
  c.save(); c.filter = 'blur(34px)'; c.globalAlpha = .38; const sh = document.createElement('canvas'); sh.width = sh.height = 300; const s = sh.getContext('2d'); s.drawImage(im, 0, 0, 300, 300); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#02040c'; s.fillRect(0, 0, 300, 300); c.drawImage(sh, 40, 120, 1080, 1080); c.restore();
  c.drawImage(im, 0, 10, 1080, 1080);
  c.fillStyle = f.on; c.textBaseline = 'alphabetic'; const text = (t, x, y, font, align = 'left') => { c.font = font; c.textAlign = align; c.fillText(t, x, y); };
  c.save(); c.translate(54, 62); c.scale(.62, .62); document.querySelectorAll('#mark path').forEach(p => c.fill(new Path2D(p.getAttribute('d')))); c.restore();
  text(state.tag || product.name, W - 54, 104, '600 46px Sora', 'right');
  c.letterSpacing = '-2px'; text(f.name, 54, 1140, '600 72px Sora'); c.letterSpacing = '0px';
  text(`${switchType().name} switches, ${glowName(state.glow).toLowerCase()}`, 54, 1190, '600 32px Manrope');
  const cps = Number(load('best', 0)) || 0, aim = Number(load('aim', 0)) || 0, facts = [];
  if (cps) facts.push([cps.toFixed(1), 'clicks per second']); if (aim) facts.push([aim.toLocaleString(product.locale), `aim score, ${aimRank(aim)}`]);
  if (!facts.length) facts.push([product.tagline, '']);
  facts.forEach(([a, b], i) => { text(a, 54 + i * 400, 1282, `600 ${b ? 58 : 38}px Sora`); if (b) text(b, 54 + i * 400, 1320, '600 27px Manrope'); });
  return cv;
}

export function initCard(getStill) {
  const box = $('#card'), pic = $('#card-pic'), save = $('#card-save'), share = $('#card-share'); let file = null, url = '';
  $('#card-open').onclick = async () => {
    const cv = await draw(getStill()); const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    URL.revokeObjectURL(url); url = URL.createObjectURL(blob); pic.src = url; save.href = url; file = new File([blob], save.download, { type: 'image/png' });
    share.hidden = !navigator.canShare?.({ files: [file] }); box.showModal(); document.body.classList.add('locked');
  };
  save.addEventListener('click', e => window.VYRO_SAVE?.(e, file));      // lets a host page save the picture its own way
  share.onclick = () => navigator.share({ files: [file], title: product.name }).catch(() => {});
}
