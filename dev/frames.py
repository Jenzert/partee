# Puts screenshots in simple phone frames side by side, with a caption under each.
import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; items = [a.split("=", 1) for a in sys.argv[2:]]
S = 780; H = 1688; pad = 28; bez = 22; cap = 120
font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
W = len(items) * (S + 2 * bez) + (len(items) + 1) * pad
canvas = Image.new("RGB", (W, H + 2 * bez + 2 * pad + cap), (255, 246, 230))
d = ImageDraw.Draw(canvas)
for k, (f, label) in enumerate(items):
    im = Image.open(f).convert("RGB").crop((0, 0, S, H))
    x = pad + k * (S + 2 * bez + pad); y = pad
    d.rounded_rectangle([x, y, x + S + 2 * bez, y + H + 2 * bez], radius=90, fill=(34, 24, 59))
    m = Image.new("L", (S, H), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, S, H], radius=70, fill=255)
    canvas.paste(im, (x + bez, y + bez), m)
    tw = d.textlength(label, font=font)
    d.text((x + (S + 2 * bez - tw) / 2, y + H + 2 * bez + 36), label, fill=(34, 24, 59), font=font)
canvas.save(out, optimize=True)
print(canvas.size)
