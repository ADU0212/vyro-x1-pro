"""Pack the whole site into one HTML file that opens without a server.

    python tools/offline.py [rebuild] [output.html] [--angles N]
N is how many turning angles to pack for each finish: 60 (all), 30, 20 or 12. The default is 20 to keep the file near 15 MB.
"""
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
args = sys.argv[1:]
angles = int(args.pop(args.index('--angles') + 1)) if '--angles' in args else 20
args = [a for a in args if a != '--angles']
SITE = (ROOT / (args[0] if args else 'rebuild')).resolve()
OUT = Path(args[1]) if len(args) > 1 else ROOT / 'VYRO_X1_PRO_Offline.html'
KIND = {'.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg'}
if 60 % angles:
    sys.exit('--angles must divide 60')


def text(p):
    return (SITE / p).read_text(encoding='utf-8')


def uri(p):
    p = SITE / p
    return f'data:{KIND[p.suffix]};base64,' + base64.b64encode(p.read_bytes()).decode()


html = text('index.html')
css = '\n'.join(re.sub(r'url\((\.\./fonts/[^)]+)\)', lambda m: f'url({uri("css/" + m[1])})', text(f'css/{n}.css')) for n in ('tokens', 'site'))
html = re.sub(r'<link rel="(?:preload|stylesheet)"[^>]*>\n?', '', html)
html = re.sub(r'<meta property="og:image"[^>]*>\n?', '', html)
html = html.replace('href="logo.svg"', f'href="{uri("logo.svg")}"').replace('src="logo.svg"', f'src="{uri("logo.svg")}"')

# Pictures and the model go into one table that asset() in js/config.js reads.
step, table = 60 // angles, {}
for p in sorted((SITE / 'media').rglob('*')):
    if p.suffix in ('.webp', '.glb') and not (p.stem.isdigit() and int(p.stem) % step):
        table[p.relative_to(SITE).as_posix()] = uri(p.relative_to(SITE))
html = re.sub(r'src="(media/[^"]+)"', lambda m: f'src="{table[m[1]]}"', html)

# Modules become data addresses in an import map, so nothing is fetched.
name = lambda f: 'vyro/' + Path(f).stem
imports = {}
for p in [*sorted((SITE / 'js').glob('*.js')), SITE / 'vendor' / 'three.js']:
    code = p.read_text(encoding='utf-8')
    if p.parent.name == 'js':
        code = re.sub(r"""((?:from|import)\s*\(?\s*)(['"])(\.[^'"]+)\2""", lambda m: f"{m[1]}'{name(m[3])}'", code)
    imports[name(p.name)] = 'data:text/javascript;base64,' + base64.b64encode(code.encode()).decode()
js = (f'<script>window.VYRO_STEP={step};window.VYRO_ASSETS={json.dumps(table, separators=(",", ":"))}</script>\n'
      f'<script type="importmap">{json.dumps({"imports": imports})}</script>\n<script type="module">import "vyro/main";</script>')
html = re.sub(r'<script type="module" src="[^"]+"></script>', '', html)
html = html.replace('</head>', f'<style>\n{css}\n</style>\n</head>').replace('</body>', js + '\n</body>')
html = re.sub(r'<link rel="canonical"[^>]*>\n?', '', html)  # the live address has no meaning in a local file
left = [m for m in re.findall(r'(?:src|href)="([^"#][^"]{0,80})', html.split('<script>window.VYRO_STEP')[0]) if not m.startswith('data:')]
if left:
    sys.exit(f'Still points outside the file: {left}')
OUT.write_text(html, encoding='utf-8')
print(f'Wrote {OUT.name}, {OUT.stat().st_size / 1e6:.1f} MB, {angles} angles for each finish')
