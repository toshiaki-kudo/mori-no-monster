"""主人公のドットをコードで打ち直す（AI版のデザインを下敷きに）
ルール：正面・背中は左半分だけ描いて反転（必ず左右対称）／歩きは上半身共通で足だけ変える／色は固定パレット
出力：hero_sheet_v2.png（24x24 × 9コマ。並びは build_walker.py と同じ）
"""
from PIL import Image

PAL = {
    'K': (40, 32, 48), 'R': (224, 64, 56), 'r': (168, 40, 48), 'L': (248, 128, 104), 'W': (248, 248, 248),
    'H': (120, 76, 48), 'h': (84, 52, 36), 'S': (248, 208, 168), 's': (216, 156, 116),
    'T': (64, 168, 176), 't': (40, 112, 128), 'B': (64, 72, 136), 'b': (44, 52, 104), 'O': (208, 56, 56),
}
mirror = lambda half: [r + r[::-1] for r in half]

# 正面（左半分7列 → 反転で14列）
FRONT_TOP = mirror([
    "...KKKK", "..KRRRR", ".KRLRRR", ".KRRRWW", ".KRRRRR", "KKrrrrr",
    ".KHHHSS", ".KHSSSS", ".KHSKSS", ".KHSKSS", ".KhsSSS", "...KKSS",
    "..KTTTT", ".KTTtTT", "KTKTTTT", "KSKtTTT", ".KKBBBB", "..KBBBB",
])
BACK_TOP = mirror([
    "...KKKK", "..KRRRR", ".KRLRRR", ".KRRRRR", ".KRRRRR", ".Krrrrr",
    ".KHHHHH", ".KHHHHH", ".KHHHHH", ".KhHHHH", "..KhHHH", "...KKSS",
    "..KTTTT", ".KTTTTT", "KTKTTTT", "KSKtTTT", ".KKBBBB", "..KBBBB",
])
LEGS_FB = {
    'stand': ["..KSSK..KSSK..", "..KOOK..KOOK..", "..KKKK..KKKK.."],
    'walk':  ["..KSSK..KSSK..", "..KSSK..KOOK..", "..KOOK..KKKK..", "..KKKK........"],
}
# 横向き（左向き16列。右向きはゲーム側で反転）
SIDE_TOP = [
    "....KKKKK.......", "...KRRRRRK......", "..KRLRRRRRK.....", "..KRRRRRRRK.....", "..KRRRRRRRK.....",
    "KKrrrrrrrrK.....", "..KSSSHHHHK.....", "..KSKSSHHHK.....", "..KSKSSHHHK.....", "..KSSSSHhK......",
    "...KsSSShK......", "....KKSSK.......", "....KTTTTK......", "...KTTTTTK......", "...KTTKTTK......",
    "...KTKSSK.......", "....KBBBBK......", "....KBBBBK......",
]
LEGS_SIDE = {
    'stand': ["....KSSSK.......", "....KOOOK.......", "....KKKKK......."],
    'walkA': ["...KSSK.KsK.....", "..KSSK...KsK....", "..KOOK...KOOK...", "..KKKK...KKKK..."],
    'walkB': ["...KssK.KSK.....", "..KssK...KSK....", "..KOOK...KOOK...", "..KKKK...KKKK..."],
}

def frame(rows, x0, bob):
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    top = 23 - len(rows) + (0 if bob else 0)  # 足元を一番下の行にそろえる
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in PAL: im.putpixel((x0 + x, top + y), PAL[ch] + (255,))
    return im
flip = lambda im: im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

# 光は左上から：右側の列に影色を入れる（立体感）
SHADE = {PAL[a] + (255,): PAL[b] + (255,) for a, b in [('R', 'r'), ('T', 't'), ('S', 's'), ('H', 'h'), ('B', 'b')]}
def shade_right(im, x_from):
    px = im.load()
    for y in range(24):
        for x in range(x_from, 24):
            if px[x, y] in SHADE: px[x, y] = SHADE[px[x, y]]
    return im

frames = []
for top in (FRONT_TOP, BACK_TOP):
    stand = frame(top + LEGS_FB['stand'], 5, False)
    walk = frame(top + LEGS_FB['walk'], 5, True)       # 足が1行長い＝体が1ドット浮く
    walk_b = flip(walk)                                # 歩きBは歩きAの反転（形は左右対称なので崩れない）
    frames += [shade_right(f, 15) for f in (stand, walk, walk_b)]  # 影は反転のあとに入れて向きをそろえる
frames += [shade_right(frame(SIDE_TOP + LEGS_SIDE[k], 4, k != 'stand'), 12) for k in ('stand', 'walkA', 'walkB')]

sheet = Image.new('RGBA', (24 * 9, 24), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.alpha_composite(f, (i * 24, 0))
sheet.save('hero_sheet_v2.png')
print('ok', len({p for p in sheet.getdata() if p[3]}), 'colors')
