"""Build same-origin catalog images from a directory of <skuId>.jpg files (Pillow)."""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / 'yonghui'


def convert(path):
    sku = path.stem
    output = ROOT / 'photos' / sku[-2:] / (sku + '.webp')
    output.parent.mkdir(parents=True, exist_ok=True)
    try:
        with Image.open(path) as image:
            image.thumbnail((400, 400), Image.Resampling.LANCZOS)
            ImageOps.exif_transpose(image).save(output, 'WEBP', quality=73, method=3, exif=b'')
        return output.stat().st_size
    except OSError as error:
        print(sku, error, flush=True)
        return 0


if __name__ == '__main__':
    source = Path(sys.argv[1])
    data = (ROOT / 'data.js').read_text().split('=', 1)[1].strip().rstrip(';')
    ids = [item['skuId'] for item in json.loads(data)['items']]
    if not all(re.fullmatch(r'[A-Za-z0-9_-]{2,}', sku) for sku in ids):
        raise ValueError('Unexpected SKU')
    with ProcessPoolExecutor(max_workers=6) as pool:
        sizes = list(pool.map(convert, (source / (sku + '.jpg') for sku in ids), chunksize=32))
    print(len(ids), 'products,', sum(sizes), 'bytes,', sizes.count(0), 'missing')
    sys.exit(int(0 in sizes))
