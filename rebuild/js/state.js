// Shared state with change events, saved choices and the bag.
import { product } from './config.js';

const key = k => `${product.storagePrefix}-${k}`;
export const load = (k, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key(k))); return v ?? fallback; } catch { return fallback; }
};
export const save = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch { /* private mode: keep going in memory */ } };
export const clearSaved = () => {
  try { Object.keys(localStorage).filter(k => k.startsWith(product.storagePrefix + '-')).forEach(k => localStorage.removeItem(k)); } catch { /* nothing saved */ }
};

const subs = {};
export const on = (name, fn) => { (subs[name] ||= []).push(fn); };
const emit = (name, v) => (subs[name] || []).forEach(fn => fn(v));

const ids = list => list.map(x => x.id);
const pick = (list, v, d) => ids(list).includes(v) ? v : d;

export const state = {
  finish: pick(product.finishes, load('finish'), product.finishes[0].id),
  switch: pick(product.switches, load('switch'), 'tactile'),
  sound: load('sound', true) !== false,
  dpi: product.dpi.steps.includes(load('dpi')) ? load('dpi') : product.dpi.steps[0],
  glow: cleanGlow(load('glow', {})),
  tag: cleanTag(load('tag', '')),
  frame: 0,
  bag: cleanBag(load('bag', []))
};

export function cleanTag(v) { return String(v ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, product.engraving.max); }
function cleanGlow(v) {
  const color = /^#[0-9a-f]{6}$/i.test(v?.color) ? v.color : 'match', effect = pick(product.glow.effects, v?.effect, 'steady');
  return { color, effect, under: v?.under === true };
}
export const glowName = g => {
  if (g.effect === 'off') return 'Light off';
  const effect = product.glow.effects.find(e => e.id === g.effect).name;
  if (g.effect === 'spectrum') return `${effect} light`;
  const color = product.glow.colors.find(c => c.id === g.color);
  return `${effect} ${g.color === 'match' ? 'light' : `${color ? color.name.toLowerCase() : g.color} light`}`;
};

function cleanBag(v) {
  if (!Array.isArray(v)) return [];
  return v.filter(x => x && ids(product.finishes).includes(x.finish) && ids(product.switches).includes(x.switch) && Number.isInteger(x.qty) && x.qty > 0)
    .map(x => ({ finish: x.finish, switch: x.switch, qty: Math.min(x.qty, product.maxQuantity), glow: cleanGlow(x.glow), tag: cleanTag(x.tag), pic: /^data:image\/(webp|png);base64,[\w+/=]+$/.test(x.pic) ? x.pic : '' }));
}

export const finish = (id = state.finish) => product.finishes.find(f => f.id === id);
export const switchType = (id = state.switch) => product.switches.find(s => s.id === id);

export function set(name, v) {
  if (state[name] === v) return;
  state[name] = v;
  if (name !== 'frame') save(name, v);
  emit(name, v);
}

export const bag = {
  count: () => state.bag.reduce((t, x) => t + x.qty, 0),
  total: () => bag.count() * product.price,
  add(item, qty = 1) {
    const id = x => [x.finish, x.switch, x.tag, x.glow.color, x.glow.effect, x.glow.under].join('|'), row = state.bag.find(x => id(x) === id(item));
    if (row) row.qty = Math.min(row.qty + qty, product.maxQuantity); else state.bag.push({ ...item, qty });
    bag.changed();
  },
  setQty(i, qty) {
    if (qty < 1) state.bag.splice(i, 1); else state.bag[i].qty = Math.min(qty, product.maxQuantity);
    bag.changed();
  },
  clear() { state.bag.length = 0; bag.changed(); },
  changed() { save('bag', state.bag); emit('bag', state.bag); }
};
