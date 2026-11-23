from pathlib import Path
from PIL import Image
import hashlib, json
import numpy as np

D = Path(__file__).resolve().parent
source = D / 'blood-night-roof-crop-256.png'
restored = D / 'blood-night-roof-crop-256_x4-cpu.png'

def describe(file, expected_dimensions):
    with Image.open(file) as img:
        if img.format != 'PNG' or img.size != expected_dimensions or img.mode != 'RGB':
            raise ValueError(f'{file}: unexpected format/dimensions/mode ({img.format}, {img.size}, {img.mode})')
        pixels = np.asarray(img, dtype=np.uint8)
        return {'file': str(file), 'format': img.format, 'width': img.width, 'height': img.height, 'channels': img.mode,
                'bytes': file.stat().st_size, 'sha256': hashlib.sha256(file.read_bytes()).hexdigest(),
                'raw_rgb_sha256': hashlib.sha256(pixels.tobytes()).hexdigest()}, pixels

native, native_px = describe(source, (256, 256))
x4, x4_px = describe(restored, (1024, 1024))
if native['sha256'] != '016bfcf6dc90525808fe6c81bb62fb237c7fcfc40aa3977a4296755b77652835':
    raise ValueError('Input changed from recorded crop SHA-256')
with Image.open(source) as img:
    baseline = np.asarray(img.resize((1024, 1024), Image.Resampling.BICUBIC), dtype=np.int16)
a = x4_px.astype(np.int16)
# Internal tile join is at x=512 and y=512. Compare adjacent-column/row absolute
# differences around the join; real ink edges also cause jumps, so this is diagnostic only.
def seam_stat(axis, im):
    d = np.abs(np.diff(im, axis=axis)).mean(axis=(1-axis, 2))
    return {str(pos): float(d[pos-1]) for pos in range(509, 516)}

def paper_stat(array, rect):
    # A known empty paper region below the steps, normalized to x4 coordinates.
    x, y, w, h = rect
    p = array[y:y+h, x:x+w, :].astype(np.float32).mean(axis=2)
    return {'mean_intensity_0_255': float(p.mean()), 'stdev_intensity_0_255': float(p.std()),
            'mean_neighbour_difference_0_255': float((np.abs(np.diff(p, axis=0)).mean() + np.abs(np.diff(p, axis=1)).mean()) / 2)}

rect = (280, 756, 400, 184)
print(json.dumps({'native': native, 'real_esrgan_x4': x4, 'mean_abs_rgb_difference_from_bicubic_0_255': float(np.mean(np.abs(a-baseline))),
                  'x4_seams': {'vertical_by_left_column_transition': seam_stat(1, a), 'horizontal_by_upper_row_transition': seam_stat(0, a)},
                  'bicubic_diagnostic_seams': {'vertical_by_left_column_transition': seam_stat(1, baseline), 'horizontal_by_upper_row_transition': seam_stat(0, baseline)},
                  'paper_region_x4_xywh': rect, 'paper_real_esrgan': paper_stat(a, rect), 'paper_bicubic_diagnostic': paper_stat(baseline, rect)}, indent=2))
