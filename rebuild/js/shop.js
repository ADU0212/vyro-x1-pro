// Buying: product panel, bag drawer and the demonstration checkout. Nothing here sends data anywhere.
import { product, money, asset } from './config.js';
import { state, bag, on, finish, switchType, clearSaved, glowName } from './state.js';
import { thumb } from './custom.js';
import { click } from './sound.js';

const $ = s => document.querySelector(s);
const icon = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const say = t => { $('#live').textContent = ''; requestAnimationFrame(() => { $('#live').textContent = t; }); };

export function initShop() {
  /* Panel */
  let qty = 1;
  const build = () => ({ finish: state.finish, switch: state.switch, glow: { ...state.glow }, tag: state.tag, pic: thumb() });
  const special = x => x.glow.color !== 'match' || x.glow.effect !== 'steady' || x.glow.under;
  const extra = x => [special(x) ? glowName(x.glow) + (x.glow.under ? ' with underglow' : '') : '', x.tag ? `engraved ${x.tag}` : ''].filter(Boolean);
  const showExtra = () => { const e = extra(state); $('#buy-extra').textContent = e.length ? `, ${e.join(', ').replace(/^./, m => m.toLowerCase())}` : ''; }; on('glow', showExtra); on('tag', showExtra); showExtra();
  const shot = $('[data-buy-shot]'), showShot = () => { shot.src = asset(product.assets.frame(state.finish, 0)); shot.alt = `${product.name} in ${finish().name}`; };
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); showShot(); on('finish', showShot); } }, { rootMargin: '100%' }).observe($('#buy'));
  const showQty = () => { $('#q').textContent = qty; $('#q-less').disabled = qty === 1; $('#q-more').disabled = qty === product.maxQuantity; };
  $('#q-less').onclick = () => { qty--; showQty(); }; $('#q-more').onclick = () => { qty++; showQty(); }; showQty();
  $('#add').onclick = () => { bag.add(build(), qty); click(); openBag(); };
  $('#buy-now').onclick = () => { click(); openCheckout([{ ...build(), qty }], false); };
  $('[data-box]').innerHTML = product.box.map(x => `<li>${esc(x)}</li>`).join('');
  $('[data-specs]').innerHTML = product.specTable.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');

  /* Dialogs */
  const drawer = $('#bag'), checkout = $('#checkout');
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    d.addEventListener('close', () => document.body.classList.toggle('locked', !!document.querySelector('dialog[open]')));
  }
  const open = d => { d.showModal(); document.body.classList.add('locked'); };
  function openBag() { render(); if (!drawer.open) open(drawer); }
  $('#bag-open').onclick = openBag;
  $('#bag-build').onclick = () => { drawer.close(); $('#customise').scrollIntoView(); };
  $('#bag-checkout').onclick = () => { drawer.close(); openCheckout(state.bag.map(x => ({ ...x })), true); };

  /* Bag */
  function render() {
    const n = bag.count(), badge = $('#bag-count');
    $('#bag-open').setAttribute('aria-label', n ? `Shopping bag, ${n} item${n > 1 ? 's' : ''}` : 'Shopping bag, empty');
    if (badge.textContent !== String(n)) { badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump'); }
    badge.hidden = !n; badge.textContent = n;
    $('#bag-empty').hidden = !!n; $('#bag-items').hidden = !n; $('#bag-foot').hidden = !n; $('#bag-total').textContent = money(bag.total());
    $('#bag-items').innerHTML = state.bag.map((x, i) => {
      const f = finish(x.finish), s = switchType(x.switch), label = `${f.name}, ${s.name}`;
      return `<li class="item" data-i="${i}"><div class="pic" style="--t:${f.tone}"><img src="${x.pic?.startsWith('data:image/') ? esc(x.pic) : asset(product.assets.profile(f.id))}" alt="" width="280" height="280"></div>
        <div><h3>${esc(product.name)}</h3><p>${f.name}<br>${s.name} switches${extra(x).map(t => `<br>${esc(t[0].toUpperCase() + t.slice(1))}`).join('')}</p><div class="qty" role="group" aria-label="Quantity, ${label}"><button data-d="-1" aria-label="One less, ${label}" ${x.qty === 1 ? 'disabled' : ''}>${icon('minus')}</button><span>${x.qty}</span><button data-d="1" aria-label="One more, ${label}" ${x.qty === product.maxQuantity ? 'disabled' : ''}>${icon('plus')}</button></div></div>
        <div class="end"><span>${money(x.qty * product.price)}</span><button data-remove aria-label="Remove ${label}">Remove</button></div></li>`;
    }).join('');
  }
  $('#bag-items').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const i = +b.closest('.item').dataset.i;
    if ('remove' in b.dataset) { bag.setQty(i, 0); say('Removed from bag'); ($('#bag-items button') || $('#bag-build')).focus(); }
    else { const d = +b.dataset.d; bag.setQty(i, state.bag[i].qty + d); const row = $('#bag-items').children[i]; (row.querySelector(`[data-d="${d}"]:not([disabled])`) || row.querySelector('[data-d]:not([disabled])')).focus(); say(`Quantity ${state.bag[i].qty}`); }
  });
  on('bag', render); render();

  /* Demonstration checkout: review, made-up delivery details, confirmation */
  const body = $('#co-body');
  function openCheckout(items, fromBag) {
    if (!items.length) return;
    const total = items.reduce((t, x) => t + x.qty * product.price, 0);
    const lines = `<ul class="co-lines">${items.map(x => `<li><span>${x.qty} × ${esc(product.shortName)}, ${finish(x.finish).name}, ${switchType(x.switch).name}${extra(x).map(t => `, ${esc(t[0].toLowerCase() + t.slice(1))}`).join('')}</span><strong>${money(x.qty * product.price)}</strong></li>`).join('')}<li><span>Total</span><strong>${money(total)}</strong></li></ul>`;
    body.innerHTML = `<h2 id="co-title">Check your order.</h2><p>This walks through a purchase without making one. The details below are samples, so there is no need to type your own.</p>${lines}
      <form><fieldset><label class="full">Name<input name="name" value="Asha Demo" autocomplete="off" required maxlength="60"></label><label>City<input name="city" value="Mumbai" autocomplete="off" required maxlength="40"></label><label>Delivery<select name="speed"><option>Standard</option><option>Express</option></select></label></fieldset>
      <p class="fine">Nothing you enter is stored or sent. There is no payment step.</p><div class="co-acts"><button class="btn">Place demo order</button><button class="btn ghost" type="button" data-close>Keep looking</button></div></form>`;
    body.querySelector('form').onsubmit = e => {
      e.preventDefault(); const d = new FormData(e.target), name = d.get('name').trim() || 'there', city = d.get('city').trim();
      body.innerHTML = `<div class="co-done"><svg aria-hidden="true"><use href="#mark"/></svg><h2 id="co-title" tabindex="-1">Demo complete.</h2><p>Thanks, ${esc(name)}. In a real store your mouse would now be on its way to ${esc(city)} by ${d.get('speed').toLowerCase()} delivery. Nothing was charged or ordered.</p>${lines}<div class="co-acts"><button class="btn" data-close>Done</button></div></div>`;
      if (fromBag) bag.clear(); click(); body.querySelector('h2').focus();
    };
    open(checkout);
  }

  /* Footer links open the matching panel */
  document.querySelectorAll('.foot a[href^="#"]').forEach(a => a.addEventListener('click', e => { const d = document.querySelector(a.hash); if (d instanceof HTMLDetailsElement) { e.preventDefault(); d.open = true; d.scrollIntoView({ block: 'center' }); d.firstElementChild.focus({ preventScroll: true }); } }));
  $('#forget').onclick = e => { clearSaved(); bag.clear(); clearSaved(); e.target.textContent = 'Saved data cleared'; say('Saved data cleared'); };
}
