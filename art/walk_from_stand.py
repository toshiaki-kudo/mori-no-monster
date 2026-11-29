"""AIの立ち絵を原本にして、足だけ描き直し・足だけ動かして歩きのコマを作る（ルビサファと同じ作り方）
- 上半身は全コマ同じドット → 歩いてもざわつかない、伸び縮みしない
- 足は左右対称に描き直す（AIの立ち絵は足が1ドット幅で左右非対称だった）
使い方: python3 walk_from_stand.py in_sheet.png out_sheet.png hero|girl
  in_sheet … build_walker.py の出力（各向き [立ち, 歩き×4]、立ちは 0・5・10 番）
出力：同じ並び（各向き [立ち, 歩きA, 立ち, 歩きB, 立ち]）
"""
import sys
from PIL import Image

src, dst, who = sys.argv[1], sys.argv[2], sys.argv[3]
sheet = Image.open(src).convert('RGBA')
S = 24
cell = lambda c: sheet.crop((c * S, 0, c * S + S, S))

if who == 'hero':
    PAL = {'a': (0, 0, 18), 's': (241, 166, 138), 'w': (255, 255, 252), 'o': (223, 96, 64), 'O': (179, 61, 62)}
    Y0 = 19  # 足が始まる行
    FRONT = {  # x=8〜16
        'stand': ["assa.assa", "awwa.awwa", "aooa.aOoa", "aaaa.aaaa"],
        'stepA': ["assa.assa", "aooa.awwa", "aaaa.aOoa", ".....aaaa"],   # 左足を上げる
    }
    FX = 8
    SIDE = {  # x=7〜15、左向き（左が前）
        'stand': ["...assa..", "...awwa..", "..aoooa..", "..aaaaa.."],
        'stepA': ["...asssa.", "..awaawa.", ".aooaaOOa", ".aaaaaaaa"],
        'stepB': ["...asssa.", "..awaawa.", ".aOOaaooa", ".aaaaaaaa"],
    }
    SX = 7
else:
    PAL = {'a': (9, 11, 23), 's': (226, 151, 127), 'w': (243, 246, 245), 'o': (30, 17, 8), 'O': (30, 17, 8)}
    Y0 = 20
    FRONT = {  # x=9〜14（女の子の足は元から左右対称なので形は同じ）
        'stand': ["asaasa", "awaawa", "aoaaoa"],
        'stepA': ["awaasa", "aoaawa", "...aoa"],
    }
    FX = 9
    SIDE = {  # x=7〜15
        'stand': ["..aassa..", "...awwa..", "..aoooa.."],
        'stepA': ["...assa..", "..awaawa.", ".aooaaooa"],
        'stepB': ["...assa..", "..awaawa.", ".aooaaooa"],
    }
    SX = 7

def put_legs(base, rows, x0, mirror=False):
    im = base.copy(); px = im.load()
    for y in range(Y0, S):            # 元の足を消す
        for x in range(S): px[x, y] = (0, 0, 0, 0)
    for dy, row in enumerate(rows):
        if mirror: row = row[::-1]
        for dx, ch in enumerate(row):
            if ch in PAL: px[x0 + dx, Y0 + dy] = PAL[ch] + (255,)
    return im

frames = []
for c in (0, 5):                       # 正面・背中
    st = cell(c)
    stand = put_legs(st, FRONT['stand'], FX)
    a = put_legs(st, FRONT['stepA'], FX)
    b = put_legs(st, FRONT['stepA'], FX, mirror=True)   # 右足を上げる＝左足版の反転
    frames += [stand, a, stand, b, stand]
st = cell(10)                          # 横（左向き）
stand = put_legs(st, SIDE['stand'], SX)
frames += [stand, put_legs(st, SIDE['stepA'], SX), stand, put_legs(st, SIDE['stepB'], SX), stand]

out = Image.new('RGBA', (S * 15, S), (0, 0, 0, 0))
for i, f in enumerate(frames): out.alpha_composite(f, (i * S, 0))
out.save(dst)
print('saved', dst)
