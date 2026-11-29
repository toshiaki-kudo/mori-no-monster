"""GBA第3世代の作法に寄せたバトル画面の見本（240x160）"""
from PIL import Image, ImageDraw, ImageFont

W, H = 240, 160
F = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 11, index=0)  # JP
FS = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 9, index=0)
im = Image.new('RGBA', (W, H))
d = ImageDraw.Draw(im); d.fontmode = '1'

# 背景：空のグラデーション帯と草原
bands = [(216, 240, 248), (200, 232, 248), (184, 224, 240)]
for i, c in enumerate(bands): d.rectangle([0, i * 16, W, i * 16 + 15], fill=c)
d.rectangle([0, 48, W, 112], fill=(176, 224, 144))
for y, c in [(48, (152, 208, 120)), (49, (152, 208, 120))]: d.line([(0, y), (W, y)], fill=c)
# 足場（2トーンの楕円）
def plate(x0, y0, x1, y1):
    d.ellipse([x0, y0, x1, y1], fill=(120, 184, 96))
    d.ellipse([x0 + 4, y0 + 2, x1 - 4, y1 - 3], fill=(144, 208, 112))
    d.ellipse([x0 + 16, y0 + 4, x1 - 24, y1 - 8], fill=(160, 216, 128))
plate(130, 60, 230, 84)
plate(0, 100, 116, 128)

front = Image.open('hinokoro2_front.png').convert('RGBA')
back = Image.open('hinokoro2_back.png').convert('RGBA')
im.alpha_composite(front, (148, 12))
im.alpha_composite(back, (26, 56))   # 下は窓で隠れる（GBA版の作法）

def box(x0, y0, x1, y1):
    d.rounded_rectangle([x0, y0, x1, y1], radius=5, fill=(56, 64, 80))
    d.rounded_rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], radius=4, fill=(248, 248, 232))
    d.rounded_rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], radius=3, outline=(216, 216, 192))

def hpbar(x, y, w, ratio):
    d.rectangle([x, y, x + w, y + 4], fill=(64, 72, 88))
    d.text((x + 2, y - 3), 'HP', font=FS, fill=(248, 176, 48))
    d.rectangle([x + 14, y + 1, x + w - 1, y + 3], fill=(80, 88, 104))
    col = (88, 208, 128) if ratio > .5 else (248, 200, 40) if ratio > .2 else (232, 72, 72)
    d.rectangle([x + 14, y + 1, x + 14 + int((w - 15) * ratio), y + 3], fill=col)

# 相手のHP窓（左上）
box(6, 8, 110, 36)
d.text((12, 9), 'ヒノコロ', font=F, fill=(56, 56, 56)); d.text((84, 10), 'Lv5', font=FS, fill=(56, 56, 56))
hpbar(38, 26, 66, .55)
# 自分のHP窓（右下）
box(126, 74, 236, 114)
d.text((132, 75), 'ヒノコロ', font=F, fill=(56, 56, 56)); d.text((210, 76), 'Lv7', font=FS, fill=(56, 56, 56))
hpbar(160, 92, 70, 1.0)
d.text((190, 96), '24/ 24', font=FS, fill=(56, 56, 56))
d.rectangle([150, 110, 230, 111], fill=(80, 88, 104)); d.rectangle([150, 110, 150 + 46, 111], fill=(88, 160, 240))

# 下部：メッセージ窓とコマンド窓
d.rectangle([0, 116, W, H], fill=(40, 48, 64))
d.rounded_rectangle([2, 118, 128, 157], radius=4, fill=(48, 96, 128), outline=(200, 160, 88))
d.text((10, 124), 'ヒノコロは', font=F, fill=(248, 248, 248)); d.text((10, 139), 'どうする？', font=F, fill=(248, 248, 248))
box(130, 118, 237, 157)
for (t, x, y) in [('たたかう', 146, 122), ('バッグ', 196, 122), ('なかま', 146, 139), ('にげる', 196, 139)]:
    d.text((x, y), t, font=F, fill=(56, 56, 56))
d.polygon([(138, 127), (138, 133), (142, 130)], fill=(56, 56, 56))

im.save('battle_mock2.png')
im.resize((W * 3, H * 3), Image.NEAREST).save('battle_mock2_x3.png')
