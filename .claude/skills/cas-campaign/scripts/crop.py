#!/usr/bin/env python3
"""Cut one photo out of a rendered brochure page, ready for a CAS photo slot.

    crop.py <page.png> <out.jpg> [--half left|right] [--box x0,y0,x1,y1] [--top N] [--trim]

--half    keep the left or right half of a spread
--box     an explicit box, in the page's pixels (after --half)
--top N   drop N px from the top: brochure pages put small section labels there
          ("CHAVELLE | INTRODUCTION"); look at the result, the label must be gone
--trim    cut away white page margins and the white strip under a full-bleed photo
The result is a JPG at most 2400 px on the long side. Needs Pillow (the Homebrew/pip python3).
"""
import sys
from PIL import Image


def trim(im, thr=238, frac=0.6):
    """The box of the photo: rows and columns that are mostly not page-white."""
    g = im.convert("L")
    w, h = g.size
    step = max(1, min(w, h) // 400)

    def dark(xs, ys):
        px = [g.getpixel((x, y)) for x in xs for y in ys]
        return sum(p < thr for p in px) / len(px) >= frac

    xs = range(0, w, step * 5)
    rows = [y for y in range(0, h, step) if dark(xs, [y])]
    if not rows:
        return im
    ys = range(rows[0], rows[-1], step * 5)
    cols = [x for x in range(0, w, step) if dark([x], ys)]
    inset = 4  # stay clear of the antialiased edge
    return im.crop((cols[0] + inset, rows[0] + inset, cols[-1] - inset, rows[-1] - inset))


def main(a):
    if len(a) < 3:
        print(__doc__)
        return 2
    im = Image.open(a[1]).convert("RGB")
    opts, flags, rest = {}, set(), a[3:]
    while rest:
        k = rest.pop(0)
        if k == "--trim":
            flags.add(k)
        else:
            opts[k] = rest.pop(0)
    if "--half" in opts:
        w, h = im.size
        im = im.crop((0, 0, w // 2, h) if opts["--half"] == "left" else (w // 2, 0, w, h))
    if "--trim" in flags:
        im = trim(im)
    if "--box" in opts:
        im = im.crop(tuple(int(v) for v in opts["--box"].split(",")))
    if "--top" in opts:
        im = im.crop((0, int(opts["--top"]), im.width, im.height))
    im.thumbnail((2400, 2400), Image.LANCZOS)
    im.save(a[2], quality=90)
    print(a[2], im.size)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
