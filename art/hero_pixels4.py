"""主人公のドット 第4版：俊晃さんが添付したルビサファの画面を参考に、バランスを作り直し
- 頭は全身の半分強。ただし帽子は低く平たく、つばが顔より横に張り出す（横に広い頭）
- 帽子のすぐ下に濃い前髪の帯。目は顔の低めの位置
- 体は短くずんぐり、肩幅は頭に近い。足は短く、ズボンと一体の濃いかたまり
- 頭11行・体6行・足3行 = 20行
- 正面：帽子と顔で1つの丸い頭。頭の幅は体より広い。左半分を描いて反転（左右対称）
- 横向き：頭の幅は正面とほぼ同じ（後頭部の髪が張り出し、つばが前に出る）＝平べったくしない
- 光は左上から（右側に影）
出力：hero_sheet_v5.png（24x24 × 9コマ。並びはこれまでと同じ）
"""
from PIL import Image

PAL = {
    'K': (40, 32, 56), 'R': (224, 64, 56), 'r': (168, 40, 48), 'L': (248, 136, 112), 'W': (248, 248, 248),
    'H': (96, 60, 40), 'h': (64, 40, 28), 'S': (248, 212, 172), 's': (216, 156, 116),
    'T': (64, 168, 176), 't': (40, 112, 128), 'B': (64, 72, 136), 'b': (44, 52, 104), 'O': (208, 56, 56),
}
mirror = lambda half: [r + r[::-1] for r in half]

# ---- 正面（左半分8列 → 16列） ----
FRONT_HEAD = mirror([
    "....KKKK",   # 0 帽子のてっぺん（低く平たい）
    "..KKRRRR",   # 1
    ".KRRLLRR",   # 2 ハイライト
    ".KRRRRRW",   # 3 マーク
    "Krrrrrrr",   # 4 つば：顔より横に張り出す
    "KHHHHHHH",   # 5 前髪の濃い帯
    ".KHSSSSS",   # 6
    ".KHSSKSS",   # 7 目（低めの位置、2ドットの縦長）
    ".KHSSKSS",   # 8
    ".KsSSSSS",   # 9 ほお（横に広い）
    "..KKsSSS",   # 10 あご
])
BACK_HEAD = mirror([
    "....KKKK", "..KKRRRR", ".KRRLLRR", ".KRRRRRR", "Krrrrrrr",
    "KHHHHHHH", ".KHHHHHH", ".KHHHHHH", ".KhHHHHH", ".KhHHHHH",
    "..KKhHHH",   # 10 えりあし
])
BODY_F = mirror([
    "...KKTTT",   # 11 えり
    "..KTTTTT",   # 12 肩（頭に近い幅）
    ".KTTKTTT",   # 13 腕
    ".KSKTTTT",   # 14 手
    "..KKBBBB",   # 15 ズボン
    "...KBBBB",   # 16
])
LEGS_FB = {  # 足は短く、ズボンと一体の濃い色
    'stand': ["...KBBK..KBBK...", "...KOOK..KOOK...", "...KKKK..KKKK..."],
    'walk':  ["...KBBK..KBBK...", "...KBBK..KOOK...", "...KOOK..KKKK...", "...KKKK........."],
}

# ---- 横向き（左向き、16列。右向きはゲーム側で反転） ----
SIDE_HEAD = [
    ".....KKKK.......",  # 0
    "...KKRRRRK......",  # 1
    "..KRRLLRRRK.....",  # 2
    "..KRRRRRRRRK....",  # 3
    "KKrrrrrrrRRRK...",  # 4 つばが前に出る
    ".KHHHHHHHHHHK...",  # 5 前髪の帯・後頭部の髪
    ".KSSSSHHHHHHK...",  # 6
    ".KSKSSSHsHHHK...",  # 7 目・耳
    "KSSKSSSsSHHHK...",  # 8 鼻先が前に
    ".KsSSSSSSHHK....",  # 9
    "..KKsSSSSKK.....",  # 10 あご
]
SIDE_BODY = [
    "...KTTTTTK......",  # 11
    "..KTTTTTTTK.....",  # 12
    "..KTTTtTTTK.....",  # 13 腕（そでの影）
    "..KTTKSKTTK.....",  # 14 手
    "..KBBBBBBBK.....",  # 15
    "...KBBBBBK......",  # 16
]
LEGS_SIDE = {
    'stand': ["...KBBBBK.......", "..KOOOOOK.......", "..KKKKKKK......."],
    'walkA': ["...KBBKKbK......", "..KBBK.KbK......", "..KOOK.KOOK.....", "..KKKK.KKKK....."],
    'walkB': ["...KbbKKBK......", "..KbbK.KBK......", "..KOOK.KOOK.....", "..KKKK.KKKK....."],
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
    frames += [shade_right(f, 16) for f in (stand, walk, flip(walk))]
frames += [shade_right(frame(SIDE_HEAD + SIDE_BODY + LEGS_SIDE[k]), 13) for k in ('stand', 'walkA', 'walkB')]

sheet = Image.new('RGBA', (24 * 9, 24), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.alpha_composite(f, (i * 24, 0))
sheet.save('hero_sheet_v5.png')
print('ok', len({p for p in sheet.getdata() if p[3]}), 'colors')
