// DPI steps, switched with the button behind the wheel. A small screen shows how far the cursor goes for the same hand movement.
// This is a simulation: a web page cannot read or change the DPI of a real mouse.
import { product } from './config.js';
import { state, set, on } from './state.js';
import { addJob, wake, ease, reduced } from './motion.js';
import { click } from './sound.js';

const $ = s => document.querySelector(s), { steps, screen, playSeconds } = product.dpi;

// busy() is true during the click test, so the DPI button never takes that panel away.
export function initDpi(busy) {
  const pane = $('#dpi'), hand = $('#dpi-hand'), mouse = $('#lab-mouse'), tab = $('[data-game=dpi]'), choices = $('#dpi-steps');
  choices.innerHTML = steps.map(d => `<button data-dpi="${d}">${d}</button>`).join('');
  $('#dpi-marks').innerHTML = steps.map(d => `<i style="left:${d / screen * 100}%" data-mark="${d}">${d}</i>`).join('');

  const show = () => {
    const inch = Number(hand.value) / 100, px = Math.round(inch * state.dpi);
    pane.style.setProperty('--go', px / screen); pane.style.setProperty('--hand', inch); mouse.style.setProperty('--hand', pane.hidden ? 0 : inch - .5);
    $('#dpi-text').textContent = `Hand ${(inch * 2.54).toFixed(1)} cm, cursor ${px.toLocaleString(product.locale)} pixels`;
    hand.setAttribute('aria-valuetext', $('#dpi-text').textContent);
  };
  // After a change the same one inch movement plays by itself, so the difference is easy to see.
  let t = 1; const play = addJob(dt => { t = Math.min(1, t + dt / 1000 / playSeconds); hand.value = ease(t) * 100; show(); if (t >= 1) play.active = false; return t < 1; });
  const run = () => { if (reduced.matches) { hand.value = 100; return show(); } t = 0; play.active = true; wake(); };
  const label = () => {
    $('#dpi-value').textContent = $('#dpi-tag').textContent = state.dpi; $('#dpi-button').setAttribute('aria-label', `DPI button. Now ${state.dpi} DPI`);
    choices.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.dpi) === state.dpi));
    pane.querySelectorAll('[data-mark]').forEach(i => i.classList.toggle('on', Number(i.dataset.mark) === state.dpi)); show();
  };
  on('dpi', () => { label(); if (!pane.hidden) run(); }); label();

  choices.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set('dpi', Number(b.dataset.dpi)); click(); } });
  $('#dpi-button').onclick = () => { click(); if (pane.hidden && !busy()) tab.click(); set('dpi', steps[(steps.indexOf(state.dpi) + 1) % steps.length]); };
  hand.addEventListener('input', () => { play.active = false; show(); });
  $('.games').addEventListener('click', e => { const b = e.target.closest('button'); if (b === tab) run(); else if (b) show(); });
}
