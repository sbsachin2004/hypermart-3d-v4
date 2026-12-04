import os
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'textures'
MAX_DIM = 1024
QUALITY = 82

saved_bytes = 0
updated = 0
for p in ROOT.rglob('*.jpg'):
    before = p.stat().st_size
    with Image.open(p) as im:
        w, h = im.size
        if max(w, h) <= MAX_DIM and before <= 350_000:
            continue
        if max(w, h) > MAX_DIM:
            scale = MAX_DIM / max(w, h)
            im = im.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)
        if im.mode not in ('RGB', 'L'):
            im = im.convert('RGB')
        tmp = p.with_suffix('.tmp.jpg')
        im.save(tmp, format='JPEG', quality=QUALITY, optimize=True, progressive=True)
    after = tmp.stat().st_size
    if after < before:
        os.replace(tmp, p)
        saved_bytes += before - after
        updated += 1
        print(f'{p.relative_to(ROOT)}: {before/1024:.1f} KB -> {after/1024:.1f} KB')
    else:
        tmp.unlink(missing_ok=True)

print(f'Optimized {updated} textures, saved {saved_bytes / (1024*1024):.2f} MB total.')
