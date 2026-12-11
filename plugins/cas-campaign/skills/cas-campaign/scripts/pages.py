#!/usr/bin/env python3
"""Render a brochure PDF's pages, for picking and cropping photos. Runs in Cowork's sandbox.

    pages.py <pdf> <outdir>                    every page at 500 px + contact sheets sheet1.jpg … + text.txt
    pages.py <pdf> <outdir> --big 3 35 43      those pages at 5000 px on the long side, as PNG (to crop from)

Uses PyMuPDF (fitz) when it is installed, else poppler's pdftoppm / pdftotext. Needs Pillow for
the contact sheets. If neither renderer is there: pip install pymupdf
"""
import glob
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None


def count(pdf):
    if fitz:
        return fitz.open(pdf).page_count
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    return int(next(l.split()[-1] for l in out.splitlines() if l.startswith("Pages:")))


def render(pdf, n, longside, path):
    """Page n (1-based) to path, longside px on its long edge."""
    if fitz:
        page = fitz.open(pdf)[n - 1]
        z = longside / max(page.rect.width, page.rect.height)
        page.get_pixmap(matrix=fitz.Matrix(z, z), alpha=False).save(path)
        return
    stem, ext = os.path.splitext(path)
    fmt = "-png" if ext == ".png" else "-jpeg"
    subprocess.run(["pdftoppm", fmt, "-f", str(n), "-l", str(n), "-scale-to", str(longside),
                    "-singlefile", pdf, stem], check=True)


def text(pdf, path):
    if fitz:
        with open(path, "w", encoding="utf-8") as f:
            for i, page in enumerate(fitz.open(pdf)):
                f.write("=== page %d\n%s\n" % (i + 1, page.get_text()))
    elif shutil.which("pdftotext"):
        subprocess.run(["pdftotext", "-layout", pdf, path], check=True)


def sheets(out, n):
    W, H, lab, cols, per = 500, 300, 26, 4, 20
    made = []
    for k in range(0, n, per):
        chunk = list(range(k + 1, min(k + per, n) + 1))
        rows = (len(chunk) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * W, rows * (H + lab)), "white")
        d = ImageDraw.Draw(sheet)
        for j, p in enumerate(chunk):
            im = Image.open(os.path.join(out, "p%02d.jpg" % p))
            im.thumbnail((W - 8, H))
            x, y = (j % cols) * W, (j // cols) * (H + lab)
            sheet.paste(im, (x + 4, y + lab))
            d.text((x + 6, y + 6), "p%d" % p, fill="black")
        f = os.path.join(out, "sheet%d.jpg" % (k // per + 1))
        sheet.save(f, quality=82)
        made.append(f)
    return made


def main(a):
    if len(a) < 3:
        print(__doc__)
        return 2
    if not fitz and not shutil.which("pdftoppm"):
        print("No PDF renderer: run  pip install pymupdf  and try again.")
        return 1
    pdf, out = a[1], a[2]
    os.makedirs(out, exist_ok=True)
    n = count(pdf)
    if "--big" in a:
        for p in a[a.index("--big") + 1:]:
            f = os.path.join(out, "p%02d.png" % int(p))
            render(pdf, int(p), 5000, f)
            print(f)
        return 0
    print("pages", n, "· renderer", "pymupdf" if fitz else "poppler")
    for p in range(1, n + 1):
        render(pdf, p, 500, os.path.join(out, "p%02d.jpg" % p))
    text(pdf, os.path.join(out, "text.txt"))
    for f in sheets(out, n):
        print(f)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
