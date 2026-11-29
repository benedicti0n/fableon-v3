from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

ROOT = Path('reports/phase6c3')
S = ROOT / 'sheets'
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 14)
small = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 12)
TW, TH = 240, 427

def grid(out, rows, cols=3):
    img = Image.new('RGB', (cols*TW, len(rows)*(TH+20)), 'white')
    d = ImageDraw.Draw(img)
    for r, row in enumerate(rows):
        for c, (label, path) in enumerate(row):
            im = Image.open(path).resize((TW, TH))
            x, y = c*TW, r*(TH+20)
            img.paste(im, (x, y+20))
            d.text((x+4, y+3), label, fill='black', font=font)
    img.save(out, quality=86)
    print(out, img.size)

grid(ROOT/'states.jpg', [
    [('intact', S/'240.jpg'), ('crack zips (f351)', S/'351.jpg'), ('north wall detaches (f692)', S/'692.jpg')],
    [('stepped collapse (f793)', S/'793.jpg'), ('rubble (f826)', S/'826.jpg'), ('rebuilt (f881)', S/'881.jpg')],
])
grid(ROOT/'poses.jpg', [
    [('cat sit', S/'900.jpg'), ('cat front', S/'920.jpg'), ('cat dazed + stars/halo', S/'120.jpg')],
    [('official no-danger wave', S/'380.jpg'), ('official shock hop', S/'440.jpg'), ('couple + kid point up', S/'284.jpg')],
    [('crowd cheer', S/'881.jpg'), ('pigeon peck', S/'30.jpg'), ('pigeon takeoff', S/'520.jpg')],
])
grid(ROOT/'staging-fx.jpg', [
    [('crowd watches collapse', S/'75.jpg'), ('stars + halo pop', S/'140.jpg'), ('falling brick', S/'400.jpg')],
    [('pigeons take off', S/'520.jpg'), ('crowd evacuates', S/'530.jpg'), ('detach dust', S/'692.jpg')],
    [('collapse dust', S/'810.jpg'), ('rubble settle', S/'826.jpg'), ('cheer + rebuilt', S/'881.jpg')],
])

# oracle vs Pisa: 5 pairs
pisa = Path('engine/tests/golden/pisa')
pf = [30, 160, 240, 395, 840]
of = [30, 240, 380, 692, 881]
img = Image.new('RGB', (5*216, 2*(384+20)), 'white')
d = ImageDraw.Draw(img)
for c, (a, b) in enumerate(zip(pf, of)):
    x, y = c*216, 0
    img.paste(Image.open(pisa/f'f{a}.jpg').resize((216,384)), (x, y+20))
    d.text((x+4, y+3), f'Pisa golden f{a}', fill='black', font=small)
    y = 404
    img.paste(Image.open(S/f'{b}.jpg').resize((216,384)), (x, y+20))
    d.text((x+4, y+3), f'Venice oracle f{b}', fill='black', font=small)
img.save(ROOT/'oracle-vs-pisa.jpg', quality=86)
print(ROOT/'oracle-vs-pisa.jpg', img.size)
