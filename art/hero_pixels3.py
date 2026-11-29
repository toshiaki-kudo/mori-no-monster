"""主人公のドット 第3版：頭を小さく（第2版は頭が全身の57%で大きすぎた）
- 頭（帽子込み）11行・幅12／体7行／足3行 = 21行。頭の割合 約52%
- 正面：帽子と顔で1つの丸い頭。頭の幅は体より広い。左半分を描いて反転（左右対称）
- 横向き：頭の幅は正面とほぼ同じ（後頭部の髪が張り出し、つばが前に出る）＝平べったくしない
- 光は左上から（右側に影）
出力：hero_sheet_v4.png（24x24 × 9コマ。並びはこれまでと同じ）
"""
from PIL import Image

PAL = {
    'K': (40, 32, 56), 'R': (224, 64, 56), 'r': (168, 40, 48), 'L': (248, 136, 112), 'W': (248, 248, 248),
    'H': (120, 76, 48), 'h': (84, 52, 36), 'S': (248, 212, 172), 's': (216, 156, 116),
    'T': (64, 168, 176), 't': (40, 112, 128), 'B': (64, 72, 136), 'b': (44, 52, 104), 'O': (208, 56, 56),
}
mirror = lambda half: [r + r[::-1] for r in half]

# ---- 正面（左半分8列 → 16列） ----
FRONT_HEAD = mirror([
    "......KK",   # 0 帽子のてっぺん
    "....KKRR",   # 1
    "...KRLLR",   # 2 ハイライト
    "..KRRLRR",   # 3
    "..KRRRRW",   # 4 マーク
    "..Krrrrr",   # 5 つばの影
    "..KHSSSS",   # 6 おでこ、横に髪
    "..KHSKSS",   # 7 目（2ドットの縦長）
    "..KHSKSS",   # 8
    "..KsSSSS",   # 9 ほお
    "...KKsSS",   # 10 あご
])
BACK_HEAD = mirror([
    "......KK", "....KKRR", "...KRLLR", "..KRRLRR", "..KRRRRR", "..Krrrrr",
    "..KHHHHH", "..KHHHHH", "..KhHHHH", "...KhHHH",
    "...KKsSS",   # 10 首
])
BODY_F = mirror([
    "....KTTT",   # 11 えり
    "...KTTTT",   # 12
    "..KTKTTT",   # 13 そで
    "..KTKTTT",   # 14
    "..KSKTTT",   # 15 手
    "...KBBBB",   # 16 半ズボン
    "...KBBBB",   # 17
])
LEGS_FB = {
    'stand': ["...KSSK..KSSK...", "...KOOK..KOOK...", "...KKKK..KKKK..."],
    'walk':  ["...KSSK..KSSK...", "...KSSK..KOOK...", "...KOOK..KKKK...", "...KKKK........."],
}

# ---- 横向き（左向き、16列。右向きはゲーム側で反転） ----
SIDE_HEAD = [
    "......KKK.......",  # 0
    "....KKRRRK......",  # 1
    "...KRLLRRRK.....",  # 2
    "..KRRLRRRRRK....",  # 3
    "..KRRRRRRRRK....",  # 4
    "KKrrrrrrRRRK....",  # 5 つばが前に出る
    "..KSSSHHHHHK....",  # 6 後頭部の髪が後ろに張り出す
    "..KSKSSHsHHK....",  # 7 目・耳
    ".KSSKSSsSHK.....",  # 8 鼻先が少し前に
    "..KsSSSSHHK.....",  # 9
    "...KKsSSKK......",  # 10 あご
]
SIDE_BODY = [
    "...KTTTTTK......",  # 11 肩
    "..KTTTTTTTK.....",  # 12 正面との厚みの差を小さく（9ドット幅）
    "..KTTTtTTTK.....",  # 13 腕（そでの影）
    "..KTTTtTTTK.....",  # 14
    "..KTTKSKTTK.....",  # 15 手
    "..KBBBBBBBK.....",  # 16
    "..KBBBBBBBK.....",  # 17
]
LEGS_SIDE = {
    'stand': ["...KSSSSK.......", "..KOOOOOK.......", "..KKKKKKK......."],
    'walkA': ["...KSSKKsK......", "..KSSK.KsK......", "..KOOK.KOOK.....", "..KKKK.KKKK....."],
    'walkB': ["...KssKKSK......", "..KssK.KSK......", "..KOOK.KOOK.....", "..KKKK.KKKK....."],
}

def frame(rows):
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    top = 23 - len(rows)  # 足元を一番下の行にそろえる（歩きは足が1行長い＝体が1ドット浮く）
    for y, row in enumerate(rows):
        assert len(row) == 16, (y, row)
        for x, ch in enumerate(row):
            if ch in PAL: im.putpixel((4 + x, top + y), PAL[ch] + (255,))
    return im
flip = lambda im: im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
SHADE = {PAL[a] + (255,): PAL[b] + (255,) for a, b in [('R', 'r'), ('T', 't'), ('S', 's'), ('H', 'h'), ('B', 'b')]}
def shade_right(im, x_from):
    px = im.load()
    for y in range(24):
        for x in range(x_from, 24):
            if px[x, y] in SHADE: px[x, y] = SHADE[px[x, y]]
    return im

frames = []
for head in (FRONT_HEAD, BACK_HEAD):
    top = head + BODY_F
    stand, walk = frame(top + LEGS_FB['stand']), frame(top + LEGS_FB['walk'])
    frames += [shade_right(f, 15) for f in (stand, walk, flip(walk))]
frames += [shade_right(frame(SIDE_HEAD + SIDE_BODY + LEGS_SIDE[k]), 13) for k in ('stand', 'walkA', 'walkB')]

sheet = Image.new('RGBA', (24 * 9, 24), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.alpha_composite(f, (i * 24, 0))
sheet.save('hero_sheet_v4.png')
print('ok', len({p for p in sheet.getdata() if p[3]}), 'colors')
