#!/usr/bin/env python3
"""An app's tile, from two colours and a drawing.

    pip install cairosvg pillow
    python3 tools/icon.py 2456b8 12306f drawing.svg apps/my-app/icon.png
    python3 tools/icon.py --sheet apps overview.png      all tiles side by side

The drawing is an SVG with viewBox="0 0 1040 640" and nothing behind it. Keep
it in the middle, between 300 and 740 across and 110 and 530 down, simple and
mostly white. The background, the shadow, the round corners and the thin edge
come from here. A tile of your own design: no logo, no known character.
"""
import io
import sys
from pathlib import Path

import cairosvg
from PIL import Image, ImageDraw, ImageFilter

W, H, R = 1040, 640, 132


def svg(text):
    return Image.open(io.BytesIO(cairosvg.svg2png(text.encode(), output_width=W, output_height=H))).convert("RGBA")


def tile(top, bottom, drawing):
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">'
    fade = lambda i, a, b: f'<linearGradient id="{i}" x1="0" y1="0" x2="0" y2="1">{a}{b}</linearGradient>'
    stop = lambda at, colour, much=1: f'<stop offset="{at}" stop-color="#{colour}" stop-opacity="{much}"/>'
    img = svg(f'{head}<defs>{fade("g", stop(0, top), stop(1, bottom))}</defs><rect width="{W}" height="{H}" fill="url(#g)"/></svg>')
    front = svg(Path(drawing).read_text())
    shadow = Image.new("RGBA", (W, H))
    shadow.putalpha(front.getchannel("A").point(lambda a: a // 2))
    shadow = shadow.transform((W, H), Image.AFFINE, (1, 0, 0, 0, 1, -14)).filter(ImageFilter.GaussianBlur(14))
    img = Image.alpha_composite(Image.alpha_composite(img, shadow), front)
    img = Image.alpha_composite(img, svg(
        f'{head}<defs>{fade("e", stop(0, "fff", .16), stop(1, "fff", .08))}</defs><rect x="2" y="2" width="{W - 4}" height="{H - 4}" '
        f'rx="{R - 2}" fill="none" stroke="url(#e)" stroke-width="4"/></svg>'))
    img.putalpha(svg(f'{head}<rect width="{W}" height="{H}" rx="{R}" fill="#fff"/></svg>').getchannel("A"))
    return img


def sheet(folder):
    icons = sorted(Path(folder).glob("*/icon.png"))
    rows = (len(icons) + 5) // 6
    out = Image.new("RGB", (40 + 6 * 300, 40 + rows * 230), "#0b0c0f")
    draw = ImageDraw.Draw(out)
    for i, path in enumerate(icons):
        x, y = 40 + i % 6 * 300, 40 + i // 6 * 230
        small = Image.open(path).convert("RGBA").resize((260, 160), Image.LANCZOS)
        out.paste(small, (x, y), small)
        draw.text((x + 130, y + 184), path.parent.name, fill="#f2f2f4", anchor="mm", font_size=22)
    return out


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--sheet":
        sheet(sys.argv[2]).save(sys.argv[3])
    elif len(sys.argv) == 5:
        tile(*sys.argv[1:4]).save(sys.argv[4])
    else:
        sys.exit(__doc__)
