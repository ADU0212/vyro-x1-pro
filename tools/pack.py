"""Make a build with far fewer files: python tools/pack.py <site folder> <output folder>

The 59 turning angles of each finish go into two JSON files (even angles first, so a drag works early).
The 3D model becomes JSON as well, since some hosts refuse .glb files. Everything else is copied as it is. Useful for hosts that limit the number of files.
"""
import base64
import json
import re
import shutil
import sys
from pathlib import Path

src, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
if out == src or src in out.parents:
    sys.exit('Choose an output folder outside the site folder.')
if out.exists() and any(out.iterdir()) and not (out / '.packed').exists():
    sys.exit(f'{out} is not empty and was not made by this tool.')
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out)
(out / '.packed').touch()
for d in sorted(p for p in (out / 'media').iterdir() if (p / '1.webp').exists()):
    for half, first in (('a', 2), ('b', 1)):
        files = [d / f'{i}.webp' for i in range(first, 60, 2)]
        pack = {f.stem: base64.b64encode(f.read_bytes()).decode() for f in files}
        (d / f'spin-{half}.json').write_text(json.dumps(pack))
        for f in files:
            f.unlink()
for glb in out.glob('media/*.glb'):
    glb.with_name(glb.name + '.json').write_text(json.dumps(base64.b64encode(glb.read_bytes()).decode()))
    glb.unlink()
page = out / 'index.html'
html = page.read_text(encoding='utf-8')
html = re.sub(r'(<script type="module")', r'<script>window.VYRO_PACKED = true</script>\n\1', html, count=1)
page.write_text(html, encoding='utf-8')
print(sum(1 for p in out.rglob('*') if p.is_file()), 'files in', out)
