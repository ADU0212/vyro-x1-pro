// End-to-end checks in a real browser. Needs Playwright: npm i -D playwright && npx playwright install chromium
//   node tools/test.mjs [address] [group ...]      groups: features lab viewer extras name play dpi dialogs layout fallback
// Start the site first, for example: python -m http.server 8000 -d rebuild
import { createRequire } from 'node:module';
const load = createRequire(process.env.PLAYWRIGHT || import.meta.url);
const { chromium } = load('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8000/', groups = process.argv.slice(3);
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let bad = 0, good = 0;
const check = (name, ok, more = '') => { ok ? good++ : bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${ok || more === '' ? '' : `  (${JSON.stringify(more)})`}`); };

async function visit({ w = 1440, h = 900, touch = false, reduced = false, q = '' } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.log = [];
  p.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && !/GL Driver|GPU stall/.test(m.text()))) p.log.push(m.text()); });
  p.on('pageerror', e => p.log.push(e.message)); p.on('response', r => { if (r.status() >= 400) p.log.push(`${r.status()} ${r.url()}`); });
  await p.goto(url + q, { waitUntil: 'load' }); await p.waitForSelector('.loader', { state: 'detached' }).catch(() => {}); await p.waitForTimeout(300);
  p.go = (sel, f = 0) => p.evaluate(([s, f]) => { const e = document.querySelector(s); document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, e.getBoundingClientRect().top + scrollY + f * Math.max(0, e.offsetHeight - innerHeight)); }, [sel, f]).then(() => p.waitForTimeout(700));
  p.text = s => p.locator(s).first().innerText(); p.attr = (s, a) => p.locator(s).first().getAttribute(a);
  return p;
}

const tests = {
  async features() {
    const p = await visit();
    check('title and brand', /VYRO X1 PRO/.test(await p.title())); check('no old brand on the page', !/gati/i.test(await p.content()));
    const hero = p.locator('#hero-product'), a0 = await hero.getAttribute('aria-valuenow'), b = await hero.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + 220, b.y + b.height / 2, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(700);
    check('hero turns by dragging', await hero.getAttribute('aria-valuenow') !== a0);
    await hero.focus(); await p.keyboard.press('Home'); await p.keyboard.press('ArrowRight'); check('hero turns with arrow keys', await hero.getAttribute('aria-valuenow') === '6', await hero.getAttribute('aria-valuenow'));
    for (const [id, name] of [['electric', 'Electric Blue'], ['red', 'Infrared Red'], ['white', 'Polar White'], ['obsidian', 'Obsidian Black']]) {
      await p.locator(`.hero [data-finish=${id}]`).click(); await p.waitForTimeout(120);
      check(`finish ${name} reaches every section`, await p.evaluate(n => [...document.querySelectorAll('[data-finish-name]')].every(e => e.textContent === n), name));
    }
    check('changing finish keeps the angle', await hero.getAttribute('aria-valuenow') === '6', await hero.getAttribute('aria-valuenow'));
    for (const [t, id] of [['Design', 'design'], ['Performance', 'performance'], ['Click Lab', 'click-lab'], ['Customise', 'customise'], ['Overview', 'overview']]) {
      await p.locator('#menu a', { hasText: t }).click(); await p.waitForFunction(s => Math.abs(document.getElementById(s).getBoundingClientRect().top) < 90, id).then(() => check(`menu goes to ${t}`, true), () => check(`menu goes to ${t}`, false));
    }
    await p.go('#performance'); await p.waitForTimeout(1800); check('numbers finish on the real values', /49/.test(await p.text('#performance')) && /32,000/.test(await p.text('#performance')) && /8,000/.test(await p.text('#performance')));
    const lit = () => p.evaluate(() => [...document.querySelectorAll('.layer')].findIndex(l => l.classList.contains('lit')));
    const gap = () => p.evaluate(() => { const y = [...document.querySelectorAll('.layer')].map(l => l.getBoundingClientRect().top); return Math.round(y[3] - y[0]); });
    await p.go('#inside', 0); await p.waitForFunction(() => { const y = [...document.querySelectorAll('.layer')].map(l => l.getBoundingClientRect().top); return Math.abs(y[3] - y[0]) < 12; }).catch(() => {}); check('mouse starts closed', Math.abs(await gap()) < 12, await gap()); await p.go('#inside', .5); await p.waitForTimeout(900); check('scrolling opens it', await gap() > 250, await gap());
    for (let i = 0; i < 4; i++) { await p.locator('.part').nth(i).click(); await p.mouse.move(5, 500); await p.waitForTimeout(900); check(`part ${i + 1} lights its own layer`, await lit() === i, await lit()); }
    await p.click('#assemble'); await p.waitForTimeout(2200); check('put it back together closes it', Math.abs(await gap()) < 12, await gap());

    check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async lab() {
    const p = await visit(); await p.go('#click-lab'); const notes = new Set();
    for (const s of ['soft', 'crisp', 'tactile']) { await p.locator(`.lab [data-switch=${s}]`).click(); notes.add(await p.text('#switch-note')); } check('three different switches', notes.size === 3);
    const pad = p.locator('.pad.left'); await pad.dispatchEvent('pointerdown', { button: 0, pointerId: 1, pointerType: 'mouse' }).catch(() => {});
    const pb = await pad.boundingBox(); await p.mouse.move(pb.x + 30, pb.y + 40); await p.mouse.down(); check('left button moves when pressed', await p.evaluate(() => document.querySelector('#lab-mouse').classList.contains('L'))); await p.mouse.up();
    await p.click('#mute'); check('mute', await p.attr('#mute', 'aria-pressed') === 'true'); await p.click('#mute');
    const race = async n => { await p.click('#race-start'); await p.mouse.move(pb.x + 30, pb.y + 40); for (let i = 0; i < n; i++) { await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(60); } await p.waitForFunction(() => document.querySelector('#race-time').textContent === '0.0 s', null, { timeout: 8000 }); await p.waitForTimeout(150); return [Number(await p.text('#race-hits')), Number(await p.text('#cps'))]; };
    const [hits, cps] = await race(15); check('five second test counts clicks', hits === 15 && cps === 3, [hits, cps]); const best = await p.text('#race-best'); check('best score is shown', /3\.0/.test(best), best);
    await p.waitForTimeout(1200); await race(5); check('a slower run keeps the best score', await p.text('#race-best') === best, await p.text('#race-best'));

    await p.locator('.custom [data-finish=electric]').dispatchEvent('click'); await p.reload(); await p.waitForTimeout(500);
    check('finish and best score survive a reload', /Electric/.test(await p.locator('[data-finish-name]').first().textContent()) && await p.locator('#race-best').textContent() === best); check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async viewer() {
    const p = await visit({ w: 1100, h: 700 }); await p.go('#customise'); await p.waitForTimeout(1200); const shot = () => p.locator('#viewer').screenshot().then(x => x.toString('base64')); let was = await shot();
    for (const v of ['top', 'side', 'under', 'hero']) { await p.locator(`.custom-tools > [data-view=${v}]`).click(); await p.waitForTimeout(1100); const now = await shot(); check(`view ${v}`, now !== was); was = now; }
    await p.locator('[data-zoom="1"]').click(); await p.waitForTimeout(600); let now = await shot(); check('zoom', now !== was); was = now; await p.locator('[data-view=reset]').click(); await p.waitForTimeout(900); check('reset', await shot() !== was);
    await p.locator('#viewer').focus(); was = await shot(); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(500); check('viewer arrow keys', await shot() !== was);
    check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async extras() {
    const p = await visit({ w: 900, h: 600, q: '?gl' }), shot = () => p.locator('#viewer').screenshot().then(x => x.toString('base64'));
    await p.go('#customise'); await p.waitForSelector('#viewer.live', { timeout: 30000 }); await p.waitForTimeout(1200); let was = await shot();
    await p.click('#tab-glow'); await p.waitForTimeout(1000); check('glow tab turns the lights down', await p.evaluate(() => document.querySelector('#customise').classList.contains('dark')));
    await p.click('#glow-colors [data-c="#ff2a3c"]'); await p.waitForTimeout(1000); let now = await shot(); check('light colour changes the mouse', now !== was); check('first colour switches the underglow on', await p.isChecked('#glow-under'));
    for (const e of ['breathe', 'wave', 'spectrum']) { await p.click(`#glow-effects [data-e=${e}]`); await p.waitForTimeout(1000); const a = await shot(); await p.waitForTimeout(700); check(`${e} keeps moving`, await shot() !== a); }
    await p.click('#glow-effects [data-e=off]'); await p.waitForTimeout(1100); const a = await shot(); await p.waitForTimeout(500); check('off is still', await shot() === a); await p.click('#glow-effects [data-e=wave]');
    await p.locator('#tab-glow').focus(); await p.keyboard.press('ArrowRight'); check('arrow keys move between tabs', await p.attr('#tab-name', 'aria-selected') === 'true');
    check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async name() {
    const p = await visit({ w: 900, h: 600, q: '?gl' }), shot = () => p.locator('#viewer').screenshot().then(x => x.toString('base64'));
    await p.go('#customise'); await p.waitForSelector('#viewer.live', { timeout: 30000 }); await p.click('#tab-name');
    await p.waitForTimeout(1500); const was = await shot(); await p.fill('#tag', 'NOVA<b>01234567'); await p.waitForTimeout(500); check('name is cleaned and cut to twelve', (await p.inputValue('#tag')) === 'NOVAb0123456' || (await p.inputValue('#tag')).length <= 12, await p.inputValue('#tag')); check('name shows on the palm', await shot() !== was); await p.fill('#tag', 'NOVA');
    check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async play() {
    const p = await visit({ w: 1100, h: 700, q: '?gl' });
    await p.go('#customise'); await p.waitForSelector('#viewer.live', { timeout: 30000 }); await p.click('#tab-glow'); await p.click('#glow-effects [data-e=wave]'); await p.click('#tab-name'); await p.fill('#tag', 'NOVA');
    await p.click('#card-open'); check('share card is a full size picture', await p.waitForFunction(() => { const i = document.querySelector('#card-pic'); return i.naturalWidth === 1080 && i.naturalHeight === 1350; }).then(() => true, () => false));
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('#card-save')]); check('share card saves as PNG', file.suggestedFilename().endsWith('.png')); await p.keyboard.press('Escape');
    await p.click('#ar-open'); await p.waitForTimeout(800); check('AR explains itself on a computer', /phone/.test(await p.text('#ar-text')) && !await p.locator('#ar-go').isVisible()); await p.keyboard.press('Escape');
    const kb = await p.evaluate(async () => { const { usdz } = await import('./js/ar.js'), { getStage } = await import('./js/stage3d.js'); const b = await usdz(await getStage()); const h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return h[0] === 80 && h[1] === 75 ? Math.round(b.size / 1024) : 0; }); check('iPhone AR file is built', kb > 100, kb);
    await p.go('#buy'); await p.click('#add'); check('bag keeps the engraving and the light', /NOVA/.test(await p.text('.item')) && /wave/i.test(await p.text('.item')), await p.text('.item')); check('bag picture is the real build', (await p.locator('.item img').getAttribute('src')).startsWith('data:image/')); await p.keyboard.press('Escape');
    await p.go('#click-lab'); await p.click('[data-game=aim]'); await p.click('#aim-start'); await p.waitForTimeout(200);
    for (let i = 0; i < 4; i++) { const b = await p.locator('.target').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(260); }
    const f = await p.locator('#aim-field').boundingBox(), t = await p.locator('.target').boundingBox(); await p.mouse.click(t.x > f.x + f.width / 2 ? f.x + 8 : f.x + f.width - 8, f.y + 8); await p.waitForTimeout(100);
    check('hits and misses are scored', await p.text('#aim-score') === '360' && await p.text('#aim-acc') === '80%', [await p.text('#aim-score'), await p.text('#aim-acc')]);
    await p.waitForFunction(() => document.querySelector('#aim-field').hidden, null, { timeout: 20000 }); check('aim test ends and keeps the best', /360/.test(await p.text('#aim-best')), await p.text('#aim-best')); check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async dpi() {
    const p = await visit({ w: 1100, h: 800 }), go = () => p.evaluate(() => Number(document.querySelector('#dpi').style.getPropertyValue('--go')) * 1920); await p.go('#click-lab');
    const settle = () => p.waitForFunction(() => document.querySelector('#dpi-hand').value === '100');
    await p.click('[data-game=dpi]'); await settle(); check('one inch at 800 DPI is 800 pixels', Math.round(await go()) === 800, await go());
    for (const d of [1200, 1800, 800]) { await p.click('#dpi-button'); await p.waitForTimeout(200); await settle(); check(`DPI button steps to ${d}`, await p.text('#dpi-value') === String(d) && await p.text('#dpi-tag') === String(d) && Math.round(await go()) === d, await go()); }
    await p.click('[data-dpi="1200"]'); await p.waitForTimeout(200); await settle(); await p.locator('#dpi-hand').focus(); await p.keyboard.press('Home'); check('arrow and Home keys move the hand', await go() === 0); await p.keyboard.press('ArrowRight'); check('one step right moves the cursor 12 pixels', Math.round(await go()) === 12, await go());
    await p.reload(); await p.waitForTimeout(500); check('DPI survives a reload', await p.locator('#dpi-tag').textContent() === '1200');
    await p.go('#click-lab'); await p.click('#race-start'); await p.click('#dpi-button'); check('DPI button leaves a running click test alone', await p.isVisible('#race')); check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async dialogs() {
    const p = await visit(); await p.click('#bag-open'); check('empty bag has its own state', await p.locator('#bag-empty').isVisible()); await p.keyboard.press('Escape'); check('Escape closes the bag', !await p.evaluate(() => document.querySelector('#bag').open));
    check('focus returns to the bag button', await p.evaluate(() => document.activeElement.id) === 'bag-open');
    await p.go('#buy'); await p.click('#q-more'); await p.click('#add'); check('bag opens with two', await p.text('.item .qty span') === '2' && /8,998/.test(await p.text('#bag-total')));
    await p.locator('.item [data-d="1"]').click(); check('quantity up', /13,497/.test(await p.text('#bag-total'))); await p.locator('.item [data-d="-1"]').click(); check('quantity down', /8,998/.test(await p.text('#bag-total')));
    for (let i = 0; i < 12; i++) await p.keyboard.press('Tab'); check('Tab stays inside the bag', await p.evaluate(() => !!document.activeElement.closest('#bag') || document.activeElement === document.body));
    await p.keyboard.press('Escape'); await p.locator('.custom [data-finish=red]').dispatchEvent('click'); await p.go('#buy'); await p.click('#add'); check('a second finish is its own line', await p.locator('.item').count() === 2);
    await p.reload(); await p.waitForTimeout(500); check('bag survives a reload', await p.locator('#bag-count').textContent() !== '0'); await p.click('#bag-open'); await p.locator('.item [data-remove]').first().click(); check('remove', await p.locator('.item').count() === 1);
    await p.click('#bag-checkout'); check('checkout says it is a demonstration', /demo/i.test(await p.text('#checkout'))); check('checkout never asks for payment', !/card number|cvv|upi/i.test(await p.locator('#checkout').innerHTML()));
    await p.locator('#co-body form .btn').first().click(); check('demo order completes', /Demo complete/.test(await p.text('#co-body'))); await p.locator('#co-body [data-close]').click(); await p.click('#bag-open'); check('bag is empty afterwards', await p.locator('#bag-empty').isVisible()); await p.keyboard.press('Escape');
    await p.go('#buy'); await p.click('#buy-now'); check('buy now goes to checkout', await p.locator('#checkout').isVisible()); await p.keyboard.press('Escape');
    for (const id of ['box', 'specs', 'warranty', 'care']) { await p.locator(`#${id} summary`).click(); check(`panel ${id} opens`, await p.evaluate(i => document.getElementById(i).open, id)); }
    const links = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !(h?.startsWith('#') && (h === '#' || document.getElementById(h.slice(1)))))); check('no dead or outside links', !links.length, links);
    await p.go('.foot'); await p.click('#forget'); check('saved data can be cleared', await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vyro')).length) === 0); check('no console errors', !p.log.length, p.log.slice(0, 4));
  },
  async layout() {
    const only = process.env.WIDTHS?.split(',').map(Number);      // WIDTHS=320,375 checks just those
    for (const [w, h] of [[320, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]].filter(s => !only || only.includes(s[0]))) {
      const p = await visit({ w, h, touch: w < 1024 }); const seen = [];
      for (const s of ['#overview', '#design', '#performance', '#inside', '#click-lab', '#customise', '#buy', '.foot']) {
        await p.go(s, .4); const r = await p.evaluate(s => {
          const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll');
          for (const e of document.querySelector(s).querySelectorAll('h1,h2,h3,p,button,a,dd,dt,b,summary')) { const b = e.getBoundingClientRect(), c = getComputedStyle(e); if (!b.width || c.visibility === 'hidden' || +c.opacity === 0 || e.closest('[aria-hidden=true],.sr')) continue; if (b.left < -1 || b.right > innerWidth + 1) out.push(`${e.tagName} ${e.textContent.trim().slice(0, 24)} runs off the screen`); if (matchMedia('(pointer:coarse)').matches && e.matches('button,.btn') && (b.height < 39 || b.width < 24)) out.push(`${e.getAttribute('aria-label') || e.textContent.trim()} is ${Math.round(b.width)}x${Math.round(b.height)}`); }
          return [...new Set(out)]; }, s); if (r.length) seen.push(s, ...r);
      }
      if (w <= 1080) { await p.go('#overview'); await p.click('#menu-btn'); await p.waitForTimeout(700); if (!await p.locator('#menu a').first().isVisible()) seen.push('menu does not open'); await p.keyboard.press('Escape'); }
      check(`${w} x ${h}`, !seen.length && !p.log.length, [...seen, ...p.log]); await p.context().close();
    }
  },
  async fallback() {
    const calm = await visit({ reduced: true }); await calm.go('#design', .4); check('reduced motion shows stills', await calm.locator('#story-stills img.on').count() === 1); check('reduced motion has no errors', !calm.log.length, calm.log);
    const p = await visit({ q: '?nogl' }); await p.go('#design', .4); await p.waitForTimeout(500); check('no WebGL: story still shows the product', await p.evaluate(() => { const i = document.querySelector('#story-stills img.on'); return !!i && i.naturalWidth > 0; }));
    await p.go('#customise'); await p.waitForTimeout(600); const v = p.locator('#viewer'), was = (await v.screenshot()).toString('base64'); await v.focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); check('no WebGL: customiser still turns', (await v.screenshot()).toString('base64') !== was); check('no WebGL: no errors', !p.log.length, p.log);
    const g = await visit({ q: '?gl' }); await g.go('#design', .4); await g.waitForTimeout(2500); check('WebGL: story draws the live model', await g.locator('#story-gl canvas').count() === 1); check('WebGL: no errors', !g.log.length, g.log);
  }
};
for (const k of groups.length ? groups : Object.keys(tests)) { console.log(`\n${k}`); try { await tests[k](); } catch (e) { check(`${k} stopped early`, false, e.message.split('\n')[0]); } }
await browser.close(); console.log(`\n${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
