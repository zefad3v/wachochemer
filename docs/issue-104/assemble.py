import json
import os
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFont

out = Path(os.environ.get('REVIEW_OUT', Path(__file__).resolve().parent))
measurements = json.loads((out / 'measurements.json').read_text())
variants = [('ist', 'Ist'), ('soll', 'Freigegebenes Soll'), ('vorschlag-scrim', 'Vorschlag mit Abdunklung')]
tones = [
    ('hell', 'Weiss, Extremtest'),
    ('dunkel', 'Fast schwarz, Extremtest'),
    ('foto-hell', 'Helles synthetisches Rezeptbild'),
    ('foto-dunkel', 'Dunkles synthetisches Rezeptbild'),
]

def luminance(rgb):
    def linear(channel):
        value = channel / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
    return sum(weight * linear(channel) for weight, channel in zip([0.2126, 0.7152, 0.0722], rgb))

def contrast(a, b):
    light, dark = sorted([luminance(a), luminance(b)], reverse=True)
    return round((light + 0.05) / (dark + 0.05), 2)

def face_sample(image, rect):
    x, y, w, _ = rect
    patch = image.crop((round(x + w / 2) - 5, round(y) + 8, round(x + w / 2) + 5, round(y) + 12))
    return tuple(round(median(pixel[c] for pixel in list(patch.getdata()))) for c in range(3))

def get_buttons(viewport, variant, state='Wochenplan'):
    return next(item['values'] for item in measurements['results']
                if (item['name'], item['variant'], item['state']) == (viewport, variant, state))

font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
large = ImageFont.truetype(font_path, 25)
small = ImageFont.truetype(font_path, 17)
canvas = Image.new('RGB', (1044, 838), '#f4f1e9')
draw = ImageDraw.Draw(canvas)
draw.text((25, 20), 'Navigation · Vergleich in Chromium 390 × 844', fill='#172119', font=large)
draw.text((25, 56), 'Kalender aktiv · synthetischer Haushalt · 6746f3a', fill='#172119', font=small)
photo_values = []
for col, (variant, label) in enumerate(variants):
    x = 25 + col * 342
    draw.text((x, 106), label, fill='#172119', font=small)
    active, inactive = get_buttons('portrait', variant)
    rects = [active['rect'], inactive['rect']]
    cx, cy = round(rects[0][0] - 30), round(rects[0][1] - 18)
    for row, (tone, tone_label) in enumerate(tones):
        im = Image.open(out / f'portrait-{variant}-Wochenplan-{tone}.png').convert('RGB')
        colors = [face_sample(im, rect) for rect in rects]
        ratios = [contrast(color, (242, 238, 228)) for color in colors]
        photo_values.append(dict(variant=variant, tone=tone, colors=colors, icon_ratios=ratios,
                                 surface_ratio=contrast(*colors)))
        panel = im.crop((cx, cy, cx + 176, cy + 80)).resize((306, 139))
        y = 146 + row * 169
        draw.text((x, y - 23), tone_label, fill='#172119', font=small)
        canvas.paste(panel, (x, y))
canvas.save(out / 'vergleich-kontrast.png', optimize=True)
(out / 'contrast-samples.json').write_text(json.dumps(photo_values, indent=2) + '\n')

canvas = Image.new('RGB', (1044, 636), '#f4f1e9')
draw = ImageDraw.Draw(canvas)
draw.text((25, 20), 'Navigation · Position, Zustand und Tastaturfokus', fill='#172119', font=large)
for col, (variant, label) in enumerate(variants):
    x = 25 + col * 342
    draw.text((x, 63), label, fill='#172119', font=small)
    for row, (viewport, state, suffix, label) in enumerate([
        ('portrait', 'Wochenplan', '', '390 × 844 · Wochenplan'),
        ('landscape', 'Kochbuch', '', '844 × 390 · Kochbuch'),
        ('desktop', 'Wochenplan', '-fokus', '1280 × 800 · Tastaturfokus'),
    ]):
        im = Image.open(out / f'{viewport}-{variant}-{state}{suffix}.png').convert('RGB')
        buttons = get_buttons(viewport, variant, state)
        l = round(buttons[0]['rect'][0] - 32)
        t = round(buttons[0]['rect'][1] - 11)
        l = min(max(l, 0), im.width - 179)
        t = min(max(t, 0), im.height - 72)
        panel = im.crop((l, t, l + 179, t + 72)).resize((306, 123))
        y = 120 + row * 168
        draw.text((x, y - 23), label, fill='#172119', font=small)
        canvas.paste(panel, (x, y))
canvas.save(out / 'vergleich-layout.png', optimize=True)
