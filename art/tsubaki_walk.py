"""ツバキの歩き：AIの立ち絵（4方向）を原本に、足だけをコードで動かす（主人公と同じ考え方）
出力：town/assets/tsubaki.png（24×24 × 15コマ：下5・上5・左5。右は左の反転）"""
from PIL import Image
sp = Image.open('tsubaki/rot_recolor.png').convert('RGBA')
cell = lambda k: sp.crop((k * 24, 0, k * 24 + 24, 24))
def lift(im, x0, x1):          # 正面・背面：片足（x0〜x1列）を1ドット持ち上げる
    out = im.copy(); src = im.load(); o = out.load()
    for x in range(x0, x1 + 1):
        for y in range(19, 23): o[x, y] = src[x, y + 1] if y + 1 < 24 else (0, 0, 0, 0)
    return out
def stride(im, dx):            # 横向き：足先（下3行）を前後に1ドットずらす
    out = im.copy(); src = im.load(); o = out.load()
    for y in range(20, 23):
        for x in range(24): o[x, y] = (0, 0, 0, 0)
        for x in range(24):
            if src[x, y][3] and 0 <= x + dx < 24: o[x + dx, y] = src[x, y]
    return out
frames = []
for k in (0, 2):               # 下（south）、上（north）
    st = cell(k); a = lift(st, 8, 11); b = lift(st, 12, 15)
    frames += [st, a, st, b, st]
st = cell(3); frames += [st, stride(st, -1), st, stride(st, 1), st]   # 左（west）
sheet = Image.new('RGBA', (24 * 15, 24), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.alpha_composite(f, (i * 24, 0))
sheet.save('../town/assets/tsubaki.png'); sheet.save('tsubaki/tsubaki_sheet.png')
bg = Image.new('RGBA', sheet.size, (120, 200, 88, 255)); bg.alpha_composite(sheet)
bg.resize((sheet.width * 4, 96), Image.NEAREST).save('tsubaki/tsubaki_strip.png')
