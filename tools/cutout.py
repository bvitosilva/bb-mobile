#!/usr/bin/env python3
"""Cut a plain-white-background art object out into a transparent, cropped PNG.

    python3 tools/cutout.py <in.png> <out.png> [max_px]

White (and the soft grey contact shadow, kept as a translucent shadow) connected to the image
border becomes transparent. White inside the object (clock faces, highlights) stays opaque.
Needs Pillow, numpy and scipy.
"""
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def cutout(src: str, dst: str, max_px: int = 512) -> None:
    im = Image.open(src).convert('RGB')
    rgb = np.asarray(im).astype(np.float32)
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    neutral = ((mx - mn) < 14) & (mn > 150)  # white or grey, not coloured plastic
    labels, _ = ndimage.label(neutral)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    background = np.isin(labels, border[border > 0])
    solid = ~background
    solid = ndimage.binary_erosion(solid, iterations=1)  # drop the light fringe of anti-aliasing
    alpha = np.where(solid, 1.0, 0.0)
    shadow = np.clip((255 - mn) / 255 * 0.95, 0, 1) * background  # soft contact shadow stays, translucent
    shadow = np.where(solid, 0, shadow)
    soft = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32) / 255
    a = np.clip(np.maximum(soft, shadow), 0, 1)
    out = np.dstack([np.where(solid | (soft > 0.01), rgb[..., c], 0) for c in range(3)])
    rgba = np.dstack([out, a * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    box = img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    if box:
        img = img.crop(box)
    img.thumbnail((max_px, max_px), Image.LANCZOS)
    img.save(dst, optimize=True)


if __name__ == '__main__':
    cutout(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 512)
