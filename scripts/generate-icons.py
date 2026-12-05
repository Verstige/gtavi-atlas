#!/usr/bin/env python3
"""Generate the PWA icon set.

A dark coastal tile with a bold landmass silhouette and a single high-contrast
pin. Contrast is deliberately pushed up so the shape still reads at 48px on a
home screen, where subtle cartographic detail turns to mush.
"""

import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "public", "icons")

BG = (11, 16, 22, 255)
SEA = (22, 39, 54, 255)
LAND = (43, 68, 86, 255)
LAND_HI = (58, 89, 110, 255)
ROAD = (146, 168, 186, 255)
PIN = (240, 79, 118, 255)


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), BG)
    d = ImageDraw.Draw(img)
    s = size / 512.0

    pad = 88 * s if maskable else 60 * s

    # Sea field.
    d.rounded_rectangle(
        [pad, pad, size - pad, size - pad],
        radius=int(46 * s),
        fill=SEA,
    )

    # Landmass: a chunky diagonal wedge, the way Leonida sits between the
    # bay and the keys.
    land_pts = [
        (pad + 18 * s, pad + 96 * s),
        (pad + 150 * s, pad + 40 * s),
        (size - pad - 54 * s, pad + 74 * s),
        (size - pad - 18 * s, pad + 190 * s),
        (size - pad - 70 * s, size - pad - 116 * s),
        (pad + 92 * s, size - pad - 40 * s),
        (pad + 6 * s, size - pad - 150 * s),
    ]
    d.polygon(land_pts, fill=LAND)

    # A lighter inland band, giving the landmass two-tone depth.
    d.polygon(
        [
            (pad + 30 * s, pad + 150 * s),
            (pad + 200 * s, pad + 84 * s),
            (size - pad - 60 * s, pad + 120 * s),
            (size - pad - 96 * s, size - pad - 150 * s),
            (pad + 110 * s, size - pad - 72 * s),
        ],
        fill=LAND_HI,
    )

    # Road network across the land.
    d.line(
        [(pad + 20 * s, pad + 190 * s), (size - pad - 40 * s, pad + 150 * s)],
        fill=ROAD,
        width=int(9 * s),
    )
    d.line(
        [(pad + 40 * s, size - pad - 90 * s), (size - pad - 30 * s, pad + 210 * s)],
        fill=ROAD,
        width=int(9 * s),
    )
    d.line(
        [(pad + 96 * s, pad + 120 * s), (pad + 210 * s, size - pad - 120 * s)],
        fill=ROAD,
        width=int(7 * s),
    )

    # Pin: a solid teardrop with a punched centre.
    cx = size * 0.60
    cy = size * 0.44
    r = 62 * s
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PIN)
    d.polygon(
        [
            (cx - r * 0.56, cy + r * 0.68),
            (cx + r * 0.56, cy + r * 0.68),
            (cx, cy + r * 2.05),
        ],
        fill=PIN,
    )
    d.ellipse(
        [cx - r * 0.40, cy - r * 0.40, cx + r * 0.40, cy + r * 0.40], fill=SEA
    )

    return img


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)

    specs = [
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("apple-touch-icon.png", 180, True),
    ]

    for name, size, maskable in specs:
        img = draw_icon(size, maskable)
        path = os.path.join(OUT_DIR, name)
        img.save(path, "PNG")
        print(f"wrote {path} ({size}x{size})")


if __name__ == "__main__":
    main()
