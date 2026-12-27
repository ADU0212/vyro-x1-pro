"""Checks the files of the site. Run from the project folder: python tools/verify.py [rebuild]

Standard library only. Browser behaviour is covered by tools/test.mjs.
"""
import json
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'rebuild')).resolve()
problems = []


def need(ok, text):
    if not ok:
        problems.append(text)


def have(path):
    p = SITE / path
    ok = p.is_file() and p.stat().st_size > 0
    need(ok, f'missing file {path}')
    return p if ok else None


def webp_size(b):
    """Width and height of a WebP file, or None when it is damaged."""
    if b[:4] != b'RIFF' or b[8:12] != b'WEBP' or int.from_bytes(b[4:8], 'little') + 8 != len(b):
        return None
    if b[12:16] == b'VP8X':
        return 1 + int.from_bytes(b[24:27], 'little'), 1 + int.from_bytes(b[27:30], 'little')
    if b[12:16] == b'VP8 ':
        return int.from_bytes(b[26:28], 'little') & 0x3fff, int.from_bytes(b[28:30], 'little') & 0x3fff
    n = int.from_bytes(b[21:25], 'little')
    return 1 + (n & 0x3fff), 1 + (n >> 14 & 0x3fff)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.refs, self.files, self.outside = [], set(), set(), []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if d.get('id'):
            self.ids.append(d['id'])
        for k in ('aria-controls', 'aria-labelledby', 'for'):
            self.refs.update((d.get(k) or '').split())
        for k in ('src', 'href', 'content'):
            v = d.get(k) or ''
            if v.startswith('#'):
                if k == 'href':
                    self.refs.add(v[1:])
            elif re.match(r'(https?:)?//', v):
                # The site's own public address is fine in the link preview and canonical tags.
                if d.get('property') not in ('og:image', 'og:url') and d.get('rel') != 'canonical':
                    self.outside.append(v)
            elif k != 'content' or re.fullmatch(r'[\w/.-]+\.(jpg|png|webp)', v):
                if v:
                    self.files.add(v)


page = Page()
html = have('index.html').read_text(encoding='utf-8')
page.feed(html)
need(len(page.ids) == len(set(page.ids)), 'an id is used twice in index.html')
known = set(page.ids) | {''} | {i for p in SITE.glob('js/*.js') for i in re.findall(r'id="([\w-]+)"', p.read_text(encoding='utf-8'))}
need(page.refs <= known, f'links to nowhere: {sorted(page.refs - known)}')
need(not page.outside, f'outside addresses in index.html: {page.outside}')
need({'overview', 'design', 'performance', 'inside', 'click-lab', 'customise', 'buy', 'bag', 'checkout'} <= set(page.ids), 'a section is missing')
for f in page.files:
    have(f)

for css in SITE.glob('css/*.css'):
    for u in re.findall(r'url\(["\']?([^"\')]+)', css.read_text(encoding='utf-8')):
        if not u.startswith(('data:', '#')):
            need((css.parent / u).resolve().is_file(), f'{css.name} uses a missing file: {u}')
for js in SITE.glob('js/*.js'):
    for u in re.findall(r"""(?:from|import)\s*\(?['"](\.[^'"]+)""", js.read_text(encoding='utf-8')):
        need((js.parent / u).resolve().is_file(), f'{js.name} imports a missing file: {u}')

config = have('js/config.js').read_text(encoding='utf-8')
finishes = re.findall(r"\{ id: '([\w-]+)', name: '[^']+', swatch:", config)
need(len(finishes) >= 4, 'fewer than four finishes in js/config.js')
want = {'0': 1800, 'profile': 1400, **{f'layer{i}': 1100 for i in range(4)}, **{f'lab-{s}': 1200 for s in ('up', 'left', 'right')}, **{f'story{i}': 1200 for i in range(1, 5)}, **{str(i): 900 for i in range(1, 60)}}
images = 0
for fin in finishes:
    turn = set()
    for name, size in want.items():
        p = have(f'media/{fin}/{name}.webp')
        if not p:
            continue
        b = p.read_bytes()
        got = webp_size(b)
        need(got == (size, size), f'media/{fin}/{name}.webp is {got}, expected {size} by {size}')
        images += 1
        if name.isdigit():
            turn.add(b)
    need(len(turn) == 60, f'{fin} has only {len(turn)} different angles')

glb = have('media/vyro-x1-pro.glb')
if glb:
    b = glb.read_bytes()
    need(b[:4] == b'glTF' and int.from_bytes(b[8:12], 'little') == len(b), 'the 3D model is damaged')
    names = {m['name'] for m in json.loads(b[20:20 + int.from_bytes(b[12:16], 'little')])['materials']}
    need({'Shell', 'Base', 'Spine', 'Side buttons', 'Symbol', 'Light', 'VYRO blue', 'Accent'} <= names, f'the 3D model lacks a material the site recolours: {sorted(names)}')
for svg in SITE.glob('*.svg'):
    ET.parse(svg)

OLD = 'ga' + 'ti'       # the earlier brand must not come back
for p in [*SITE.rglob('*'), *(ROOT / 'model').glob('*.py'), *(ROOT / 'docs').glob('*'), *ROOT.glob('*.md')]:
    if p.is_file() and p.suffix in {'.html', '.css', '.js', '.svg', '.py', '.md', '.json'} and 'vendor' not in p.parts:
        need(not re.search(rf'\b{OLD}\b', p.read_text(encoding='utf-8'), re.I), f'old brand name in {p.name}')

if shutil.which('node'):
    for js in SITE.glob('js/*.js'):
        r = subprocess.run(['node', '--input-type=module', '--check'], input=js.read_bytes(), capture_output=True)
        need(r.returncode == 0, f'{js.name}: {r.stderr.decode()[:200]}')
else:
    print('SKIP  no Node here, so the JavaScript syntax check did not run')

if problems:
    print('\n'.join(f'FAIL  {p}' for p in problems[:40]))
    sys.exit(f'{len(problems)} problem(s)')
print(f'OK    {len(finishes)} finishes, {images} images, 3D model, fonts, styles, scripts and links')
