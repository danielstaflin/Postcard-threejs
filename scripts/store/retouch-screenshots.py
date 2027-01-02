"""Update two App Store screenshots without redoing the whole set.

01: new headline. 03: new picture of the dove taking the letter, made with
    node scripts/store/capture-scene.mjs send 530 1150 <dir> --from 10.4 --to 11.6 --every 6

Usage: python3 scripts/store/retouch-screenshots.py <dove.png>
Needs: pip install pillow fonttools brotli
"""
import io, sys
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

DIR = 'store/apple/screenshot/en-US/APP_IPHONE_67/'
PAPER = (243, 238, 230)
INK = (38, 35, 34)

font = TTFont('web/letter/fonts/YoungSerif_400Regular.woff2')
font.flavor = None
buf = io.BytesIO()
font.save(buf)
buf.seek(0)
serif = ImageFont.truetype(buf, 104)

# 01: same baseline (y 266) and size as before
im = Image.open(DIR + '01-s_slide.png').convert('RGB')
d = ImageDraw.Draw(im)
d.rectangle((60, 150, 1260, 300), fill=PAPER)
d.text((660, 266), 'Send a letter by dove', font=serif, fill=INK, anchor='ms')
im.save(DIR + '01-s_slide.png', optimize=True)

# 03: the picture sits at x 130-1190, y 470-2771, with rounded corners
im = Image.open(DIR + '03-o_landed.png').convert('RGB')
box = (130, 470, 1190, 2771)
# take the frame and shadow from 01, so no blue sky is left along the edge
im.paste(Image.open(DIR + '01-s_slide.png').convert('RGB').crop((0, 420, 1320, 2868)), (0, 420))
size = (box[2] - box[0], box[3] - box[1])
shot = Image.open(sys.argv[1]).convert('RGB').resize(size, Image.LANCZOS)
mask = Image.new('L', (size[0] * 4, size[1] * 4), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), 4 * 72, fill=255)
im.paste(shot, box[:2], mask.resize(size, Image.LANCZOS))
im.save(DIR + '03-o_landed.png', optimize=True)
