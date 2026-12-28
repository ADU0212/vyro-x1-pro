// The Finish, Switch, Glow and Name tabs of the customiser.
import { product } from './config.js';
import { state, set, on, finish, cleanTag, switchType } from './state.js';

const $ = s => document.querySelector(s);

// onTab(name) lets the 3D view change its light and camera with the open tab.
export function initTabs(onTab) {
  const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
  const open = t => {
    tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; document.getElementById(b.getAttribute('aria-controls')).hidden = !on; });
    onTab(t.id.slice(4));
  };
  tabs.forEach((t, i) => {
    t.onclick = () => open(t);
    t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); open(n); };
  });

  const note = () => { $('#pane-switch-note').textContent = `${switchType().force}. ${switchType().note}`; }; on('switch', note); note();

  /* Glow */
  const colors = $('#glow-colors'), effects = $('#glow-effects'), under = $('#glow-under');
  colors.innerHTML = product.glow.colors.map(c => `<button data-c="${c.id}" aria-label="${c.name}" title="${c.name}"></button>`).join('') + '<label class="well" title="Any colour"><input type="color" value="#7a5cff" aria-label="Pick any colour"></label>';
  effects.innerHTML = product.glow.effects.map(e => `<button data-e="${e.id}">${e.name}</button>`).join('');
  let touched = state.glow.under;
  const change = v => { const more = touched || 'under' in v ? {} : { under: true }; touched = true; set('glow', { ...state.glow, ...more, ...v }); };
  colors.addEventListener('click', e => { const b = e.target.closest('button'); if (b) change({ color: b.dataset.c, ...(['off', 'spectrum'].includes(state.glow.effect) ? { effect: 'steady' } : {}) }); });
  const well = colors.querySelector('input'); well.addEventListener('input', () => change({ color: well.value, ...(['off', 'spectrum'].includes(state.glow.effect) ? { effect: 'steady' } : {}) }));
  effects.addEventListener('click', e => { const b = e.target.closest('button'); if (b) change({ effect: b.dataset.e }); });
  // Opening the tab for the first time shows the light pool, so there is something to play with straight away.
  $('#tab-glow').addEventListener('click', () => { if (!touched) change({}); });
  under.onchange = () => change({ under: under.checked });
  const show = () => {
    const g = state.glow, listed = product.glow.colors.some(c => c.id === g.color), used = g.effect !== 'spectrum' && g.effect !== 'off';
    colors.querySelectorAll('button').forEach(b => { b.style.setProperty('--c', b.dataset.c === 'match' ? finish().light : b.dataset.c); b.setAttribute('aria-pressed', used && b.dataset.c === g.color); });
    if (!listed) well.value = g.color; well.parentNode.classList.toggle('on', used && !listed);
    effects.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.e === g.effect)); under.checked = g.under; under.disabled = g.effect === 'off';
  };
  on('glow', show); on('finish', show); show();

  /* Name */
  const tag = $('#tag'); tag.maxLength = product.engraving.max; tag.value = state.tag;
  tag.oninput = () => { const v = cleanTag(tag.value); if (v !== tag.value) tag.value = v; set('tag', v.trim()); $('#tag-left').textContent = v ? `${product.engraving.max - v.length} characters left` : `Up to ${product.engraving.max} characters, engraved on the palm`; };
}
