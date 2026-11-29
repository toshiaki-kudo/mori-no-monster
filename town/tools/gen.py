"""ミドリバタウンの素材を生成する：tileset.png / player.png / npc.png / map.json（Tiled形式）"""
from PIL import Image, ImageDraw
import json, random, os, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets'
os.makedirs(OUT, exist_ok=True)

def c(r, g, b, a=255): return (r, g, b, a)
C = dict(
    g0=c(64, 136, 72), g1=c(112, 200, 104), g2=c(80, 168, 80), g3=c(160, 224, 128),
    p1=c(232, 216, 160), p2=c(208, 184, 120), p3=c(176, 148, 96), p4=c(248, 236, 192),
    w0=c(48, 104, 184), w1=c(80, 152, 232), w2=c(128, 192, 248), w3=c(208, 236, 255),
    rim=c(176, 160, 128), rimd=c(120, 108, 88),
    t0=c(32, 80, 48), t1=c(48, 120, 64), t2=c(80, 168, 80), t3=c(144, 216, 112),
    bark=c(144, 96, 56), barkd=c(88, 56, 32),
    k=c(48, 40, 56), wood=c(208, 160, 96), woodd=c(112, 76, 44),
)
NONE = (0, 0, 0, 0)

tiles, idx = [], {}
def add(name, im):
    idx[name] = len(tiles); tiles.append(im); return idx[name]
def px(im, x, y, col):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), col)
def rect(im, x0, y0, x1, y1, col):
    ImageDraw.Draw(im).rectangle([x0, y0, x1, y1], fill=col)
def box(im, x0, y0, x1, y1, fill, line):
    ImageDraw.Draw(im).rectangle([x0, y0, x1, y1], fill=fill, outline=line)
def stamp(im, ox, oy, rows, pal, wrap=False):
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in pal:
                xx = (ox + x) % im.width if wrap else ox + x
                px(im, xx, oy + y, pal[ch])

# ---------- 草 ----------
def grass(var=0):
    im = Image.new('RGBA', (16, 16), C['g1'])
    spots = [(2, 4), (10, 9), (5, 13)] if var == 0 else [(1, 10), (9, 2), (12, 13), (6, 7)]
    for x, y in spots:
        px(im, x, y, C['g2']); px(im, x + 1, y + 1, C['g2']); px(im, x + 2, y, C['g2'])
        px(im, x + 1, y - 1, C['g3'])
    return im
add('grass', grass(0)); add('grass2', grass(1))

# ---------- 縁の重ね（上辺を描いて回転で4方向） ----------
def edge_variants(base_fn, top_edge):
    out = []
    rots = {1: None, 2: Image.Transpose.ROTATE_270, 4: Image.Transpose.ROTATE_180, 8: Image.Transpose.ROTATE_90}
    for mask in range(16):
        im = base_fn()
        for bit, tr in rots.items():
            if mask & bit:
                e = top_edge if tr is None else top_edge.transpose(tr)
                im.alpha_composite(e)
        out.append(im)
    return out

def path_base():
    im = Image.new('RGBA', (16, 16), C['p1'])
    for x, y in [(3, 3), (11, 6), (6, 11), (13, 13), (1, 8)]: px(im, x, y, C['p2'])
    for x, y in [(8, 2), (2, 13), (12, 10)]: px(im, x, y, C['p4'])
    return im
pe = Image.new('RGBA', (16, 16), NONE)
for x in range(16):
    px(pe, x, 0, C['g1'])
    px(pe, x, 1, C['g1'] if (x // 2) % 2 == 0 else C['p3'])
    if (x // 2) % 2 == 0: px(pe, x, 2, C['p3'])
for i, im in enumerate(edge_variants(path_base, pe)): add(f'path{i}', im)

def water_base(frame):
    def f():
        im = Image.new('RGBA', (16, 16), C['w1'])
        for x, y in [(2, 4), (9, 9), (4, 13), (12, 2)]:
            xx = (x + frame * 2) % 16
            for d in range(3): px(im, (xx + d) % 16, y, C['w2'])
            px(im, (xx + 1) % 16, y - 1, C['w3'])
        return im
    return f
we = Image.new('RGBA', (16, 16), NONE)
for x in range(16):
    px(we, x, 0, C['rimd']); px(we, x, 1, C['rim'] if x % 3 else C['rimd']); px(we, x, 2, C['w0'])
for fr in (0, 1):
    for i, im in enumerate(edge_variants(water_base(fr), we)): add(f'water{fr}_{i}', im)

# ---------- 背の高い草 ----------
TUFT = ["...a...", "..aba..", ".abcba.", "abcbcba", "abbbbba"]
tp = {'a': C['t0'], 'b': C['t1'], 'c': C['t3']}
im = Image.new('RGBA', (16, 16), C['t2'])
for ox, oy in [(0, 0), (8, 0), (4, 5), (12, 5), (0, 10), (8, 10)]: stamp(im, ox, oy, TUFT, tp, wrap=True)
add('tall', im)
im = Image.new('RGBA', (16, 16), NONE)
for ox, oy in [(0, 10), (8, 10)]: stamp(im, ox, oy, TUFT, tp, wrap=True)
add('tall_top', im)

# ---------- 花（2コマ） ----------
def flowers(col, frame):
    im = grass(1)
    for cx, cy, sway in [(4, 4, 1), (11, 10, -1)]:
        x = cx + (sway if frame else 0)
        px(im, cx, cy + 3, C['g0']); px(im, cx, cy + 2, C['g0']); px(im, cx - 1, cy + 3, C['g2'])
        for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1)]: px(im, x + dx, cy + dy, col)
        px(im, x, cy, c(248, 216, 64))
    return im
for name, col in [('fred', c(232, 72, 72)), ('fwhite', c(248, 248, 240))]:
    add(name + '0', flowers(col, 0)); add(name + '1', flowers(col, 1))

# ---------- 柵・看板・ポスト ----------
im = grass(0)
for ry in (5, 10):
    rect(im, 0, ry, 15, ry + 1, C['wood']); rect(im, 0, ry + 2, 15, ry + 2, C['woodd'])
for x in (2, 11):
    box(im, x, 2, x + 2, 13, C['wood'], C['woodd']); px(im, x + 1, 3, c(240, 200, 140))
rect(im, 0, 14, 15, 14, C['g0'])
add('fence', im)
im = grass(0)
rect(im, 6, 13, 9, 14, C['g0']); rect(im, 7, 9, 8, 13, C['barkd'])
box(im, 1, 2, 14, 10, C['wood'], C['woodd'])
rect(im, 3, 5, 12, 5, C['woodd']); rect(im, 3, 7, 9, 7, C['woodd']); rect(im, 2, 3, 13, 3, c(232, 192, 128))
add('sign', im)
im = grass(0)
rect(im, 6, 13, 9, 14, C['g0']); rect(im, 7, 9, 8, 13, C['k'])
box(im, 3, 3, 12, 9, c(216, 72, 64), C['k']); rect(im, 4, 8, 11, 8, c(160, 48, 48)); rect(im, 4, 4, 11, 4, c(240, 128, 112))
rect(im, 5, 6, 10, 6, C['k']); rect(im, 13, 2, 13, 6, C['k']); rect(im, 14, 2, 15, 3, c(248, 216, 64))
add('mailbox', im)

# ---------- 大物（グリッドに切り出す） ----------
def grass_field(w, h):
    im = Image.new('RGBA', (w, h))
    for y in range(0, h, 16):
        for x in range(0, w, 16): im.paste(grass(((x + y) // 16) % 2), (x, y))
    return im
def cut(name, im):
    for ty in range(im.height // 16):
        for tx in range(im.width // 16):
            add(f'{name}_{tx}_{ty}', im.crop((tx * 16, ty * 16, tx * 16 + 16, ty * 16 + 16)))

im = grass_field(32, 32); d = ImageDraw.Draw(im)
d.ellipse([8, 25, 23, 31], fill=C['g0'])
rect(im, 13, 21, 18, 28, C['bark']); rect(im, 13, 21, 13, 28, C['barkd']); rect(im, 18, 21, 18, 28, C['barkd'])
rect(im, 12, 28, 19, 28, C['barkd'])
d.ellipse([1, 1, 30, 25], fill=C['t0']); d.ellipse([2, 2, 29, 24], fill=C['t1'])
for e in ([4, 4, 17, 15], [14, 6, 27, 18], [6, 12, 19, 22]): d.ellipse(e, fill=C['t2'])
for e in ([6, 5, 11, 9], [17, 8, 21, 11], [9, 14, 12, 17]): d.ellipse(e, fill=C['t3'])
for x, y in [(23, 19), (5, 18), (25, 12), (13, 20)]: px(im, x, y, C['t0'])
cut('tree', im)

def building(name, wt, roof, roofd, roofl, wall, walld, lab=False):
    W = wt * 16
    im = grass_field(W, 64); d = ImageDraw.Draw(im)
    k = C['k']
    rect(im, 5, 62, W - 6, 63, C['g0'])
    box(im, 5, 30, W - 6, 61, wall, k)
    rect(im, 6, 31, W - 7, 33, walld)
    box(im, 5, 56, W - 6, 61, c(176, 128, 88), k); rect(im, 6, 57, W - 7, 57, c(208, 160, 112))
    if not lab:
        box(im, W - 20, 0, W - 13, 10, c(184, 96, 72), k); rect(im, W - 19, 1, W - 14, 1, c(224, 140, 110))
    box(im, 1, 3, W - 2, 31, roof, k)
    rect(im, 2, 4, W - 3, 5, roofl)
    for r, y in enumerate(range(9, 30, 4)):
        rect(im, 2, y, W - 3, y, roofd)
        for x in range(4 + (r % 2) * 4, W - 3, 8): px(im, x, y - 1, roofd); px(im, x, y - 2, roofd)
    rect(im, 2, 29, W - 3, 30, roofd)
    if lab:
        box(im, W // 2 - 20, 8, W // 2 + 19, 20, c(160, 208, 240), k)
        for x in range(W // 2 - 19, W // 2 + 19, 6): rect(im, x, 9, x, 19, c(96, 144, 184))
        rect(im, W // 2 - 19, 9, W // 2 + 18, 10, c(232, 248, 255))
    def window(x0, y0, w=14, h=11):
        box(im, x0, y0, x0 + w, y0 + h, c(248, 248, 240), k)
        rect(im, x0 + 2, y0 + 2, x0 + w - 2, y0 + h - 2, c(112, 168, 224))
        rect(im, x0 + w // 2, y0 + 2, x0 + w // 2, y0 + h - 2, c(248, 248, 240))
        rect(im, x0 + 2, y0 + h // 2, x0 + w - 2, y0 + h // 2, c(248, 248, 240))
        px(im, x0 + 3, y0 + 3, c(216, 240, 255)); px(im, x0 + 4, y0 + 3, c(216, 240, 255)); px(im, x0 + 3, y0 + 4, c(216, 240, 255))
    door_x = (wt // 2) * 16 + 1
    if lab:
        for x0 in (8, 26, W - 41, W - 23): window(x0, 37)
        box(im, door_x, 40, door_x + 13, 61, c(144, 152, 168), k)
        rect(im, door_x + 2, 42, door_x + 5, 61, c(120, 176, 232)); rect(im, door_x + 8, 42, door_x + 11, 61, c(120, 176, 232))
        rect(im, door_x + 2, 43, door_x + 3, 46, c(216, 240, 255)); rect(im, door_x + 8, 43, door_x + 9, 46, c(216, 240, 255))
        box(im, door_x - 2, 34, door_x + 15, 38, c(64, 96, 136), k)
        for x in range(door_x, door_x + 14, 3): px(im, x, 36, c(232, 248, 255))
    else:
        window(10, 37); window(W - 25, 37)
        box(im, door_x, 41, door_x + 13, 61, c(160, 100, 56), k)
        box(im, door_x + 3, 44, door_x + 10, 52, c(128, 76, 40), c(112, 64, 32))
        px(im, door_x + 11, 53, c(248, 216, 96))
    rect(im, door_x - 1, 62, door_x + 14, 63, c(200, 196, 188))
    cut(name, im)
    return (wt // 2, 3)

DOOR_HOUSE = building('hred', 5, c(216, 72, 64), c(168, 48, 48), c(240, 128, 112), c(248, 236, 208), c(208, 192, 160))
building('hblue', 5, c(72, 120, 200), c(48, 88, 160), c(128, 168, 232), c(248, 236, 208), c(208, 192, 160))
DOOR_LAB = building('lab', 7, c(120, 144, 168), c(88, 108, 132), c(168, 188, 208), c(236, 236, 228), c(200, 200, 192), lab=True)

# ---------- タイルセット書き出し ----------
COLS = 16
rows = (len(tiles) + COLS - 1) // COLS
sheet = Image.new('RGBA', (COLS * 16, rows * 16), NONE)
for i, t in enumerate(tiles): sheet.paste(t, ((i % COLS) * 16, (i // COLS) * 16))
sheet.save(f'{OUT}/tileset.png')

# ---------- キャラクター ----------
HEAD = {
 'down': [".....KKKKKK.....", "....KRRRRRRK....", "...KRRRRRRRRK...", "...KRRWWWWRRK...", "..KrrrrrrrrrrK..",
          "..KHSSSSSSSSHK..", "..KHSKSSSSKSHK..", "...KSSSSSSSSK...", "...KsSSSSSSsK...", "....KKSSSSKK...."],
 'up':   [".....KKKKKK.....", "....KRRRRRRK....", "...KRRRRRRRRK...", "...KRRRRRRRRK...", "..KrrrrrrrrrrK..",
          "..KHHHHHHHHHHK..", "..KHHHHHHHHHHK..", "...KHHHHHHHHK...", "...KsHHHHHHsK...", "....KKSSSSKK...."],
 'left': [".....KKKKKK.....", "....KRRRRRRK....", "...KRRRRRRRRK...", "...KRRRRRRRRK...", ".KrrrrrrrRRRK...",
          "..KSSSSSHHHHK...", "..KSKSSSHHHHK...", "..KSSSSSSHHK....", "...KsSSSSsK.....", "....KKSSKK......"],
}
BODY = {
 'down': ["...KKBBBBBBKK...", "..KBBBBWWBBBBK..", "..KBKBBBBBBKBK..", "..KSKbBBBBbKSK..", "...KKPPPPPPKK...", "....KPPPPPPK...."],
 'up':   ["...KKBBBBBBKK...", "..KBBBBBBBBBBK..", "..KBKBBBBBBKBK..", "..KSKbBBBBbKSK..", "...KKPPPPPPKK...", "....KPPPPPPK...."],
 'left': ["....KKBBBBK.....", "...KBBBBBBBK....", "...KBBBKBBBK....", "...KBBKSKBBK....", "....KPPPPPPK....", "....KPPPPPPK...."],
}
LEGS = {
 'stand': ["....KPPKKPPK....", "....KPPKKPPK....", "....KOOKKOOK....", ".....KK..KK....."],
 'walk':  ["....KPPKKPPK....", "....KOOKKPPK....", ".....KK.KOOK....", ".........KK....."],
 'sstand':[".....KPPPPK.....", ".....KPPPPK.....", "....KOOKOOK.....", "....KKK.KKK....."],
 'swalkA':["....KPPKKppK....", "...KPPK..KppK...", "..KOOK....KOOK..", "..KKK......KKK.."],
 'swalkB':["....KppKKPPK....", "...KppK..KPPK...", "..KOOK....KOOK..", "..KKK......KKK.."],
}
def frame(dirn, legs, pal, bob=0, mirror=False):
    im = Image.new('RGBA', (16, 24), NONE)
    stamp(im, 0, 2 - bob, HEAD[dirn] + BODY[dirn] + LEGS[legs], pal)
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if mirror else im
def sheet_for(pal, path):
    fr = [frame('down', 'stand', pal), frame('down', 'walk', pal, 1), frame('down', 'walk', pal, 1, True),
          frame('up', 'stand', pal), frame('up', 'walk', pal, 1), frame('up', 'walk', pal, 1, True),
          frame('left', 'sstand', pal), frame('left', 'swalkA', pal, 1), frame('left', 'swalkB', pal, 1)]
    s = Image.new('RGBA', (16 * len(fr), 24), NONE)
    for i, f in enumerate(fr): s.paste(f, (i * 16, 0))
    s.save(path)
base = dict(K=C['k'], W=c(248, 248, 248), S=c(248, 200, 160), s=c(216, 152, 112), O=c(96, 64, 48))
sheet_for({**base, 'R': c(216, 64, 64), 'r': c(160, 40, 48), 'H': c(96, 64, 48), 'B': c(64, 152, 176), 'b': c(40, 104, 128),
           'P': c(56, 72, 120), 'p': c(40, 48, 88)}, f'{OUT}/handmade_player.png')  # v0.3からはPixelLab製を使う
sheet_for({**base, 'R': c(248, 216, 96), 'r': c(200, 160, 56), 'H': c(200, 120, 64), 'B': c(232, 120, 152), 'b': c(184, 80, 112),
           'P': c(248, 248, 240), 'p': c(200, 200, 200)}, f'{OUT}/handmade_npc.png')

# ---------- マップ ----------
MW, MH = 30, 26
rnd = random.Random(7)
ground = [['grass' if rnd.random() > .25 else 'grass2' for _ in range(MW)] for _ in range(MH)]
obj = [[None] * MW for _ in range(MH)]
above = [[None] * MW for _ in range(MH)]
def fill(x0, y0, x1, y1, name):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): ground[y][x] = name
def place(name, x0, y0, w, h):
    for ty in range(h):
        for tx in range(w): obj[y0 + ty][x0 + tx] = f'{name}_{tx}_{ty}'

fill(10, 0, 13, 4, 'tall'); fill(16, 0, 19, 4, 'tall')
for y in range(0, 5):
    for x in list(range(10, 14)) + list(range(16, 20)): above[y][x] = 'tall_top'
for a, b, cc, dd in [(14, 0, 15, 14), (5, 13, 23, 14), (8, 15, 9, 20), (8, 19, 20, 20)]: fill(a, b, cc, dd, 'PATH')
fill(21, 16, 26, 21, 'WATER')
fill(3, 16, 5, 18, 'fred0'); fill(24, 13, 26, 14, 'fwhite0')
fill(11, 21, 12, 21, 'fred0'); fill(16, 21, 17, 21, 'fred0')

for y in range(0, MH, 2):
    place('tree', 0, y, 2, 2); place('tree', 28, y, 2, 2)
for y in range(0, 8, 2):
    for x in list(range(2, 10, 2)) + list(range(20, 28, 2)): place('tree', x, y, 2, 2)
for x in range(2, 28, 2): place('tree', x, 24, 2, 2)
place('hred', 4, 9, 5, 4); place('hblue', 19, 9, 5, 4); place('lab', 11, 15, 7, 4)
for x in list(range(2, 10)) + list(range(20, 28)): obj[8][x] = 'fence'
obj[12][13] = 'sign'; obj[6][16] = 'sign'; obj[12][9] = 'mailbox'; obj[12][18] = 'mailbox'

src = [row[:] for row in ground]
def kind(x, y):
    if 0 <= x < MW and 0 <= y < MH: return src[y][x]
    return None
for y in range(MH):
    for x in range(MW):
        g = ground[y][x]
        if g in ('PATH', 'WATER'):
            m = 0
            for bit, (dx, dy) in [(1, (0, -1)), (2, (1, 0)), (4, (0, 1)), (8, (-1, 0))]:
                n = kind(x + dx, y + dy)
                if n is not None and n != g: m |= bit
            ground[y][x] = f'path{m}' if g == 'PATH' else f'water0_{m}'

gid = lambda n: 0 if n is None else idx[n] + 1
layer = lambda grid: [gid(grid[y][x]) for y in range(MH) for x in range(MW)]
def ev(oid, kind_, x, y, text):
    return dict(id=oid, name=kind_, type=kind_, x=x * 16, y=y * 16, width=16, height=16, rotation=0, visible=True,
                properties=[dict(name='text', type='string', value=text)])
events = [
    ev(1, 'door', 4 + DOOR_HOUSE[0], 9 + DOOR_HOUSE[1], 'じぶんの いえだ。\n（なかは まだ つくっていません）'),
    ev(2, 'door', 19 + DOOR_HOUSE[0], 9 + DOOR_HOUSE[1], 'となりの いえ。\nいまは るすの ようだ。'),
    ev(3, 'door', 11 + DOOR_LAB[0], 15 + DOOR_LAB[1], 'モンスター研究所。\nきょうは おやすみ らしい。'),
    ev(4, 'sign', 13, 12, 'ミドリバタウン\nみどりの かぜが ふく ちいさな まち'),
    ev(5, 'sign', 16, 6, '↑ この さき みどりのこみち\nくさむらには モンスターが いるぞ！'),
    ev(6, 'sign', 9, 12, 'ポストには なにも はいっていない。'),
    ev(7, 'sign', 18, 12, 'となりの いえの ポストだ。'),
    dict(id=8, name='player', type='spawn', x=6 * 16, y=13 * 16, width=16, height=16, rotation=0, visible=True, point=False, properties=[]),
    dict(id=9, name='npc', type='spawn', x=17 * 16, y=22 * 16, width=16, height=16, rotation=0, visible=True, point=False,
         properties=[dict(name='text', type='string', value='みて！ はなが かぜに ゆれてるよ。\nこの まち、すきなんだ。')]),
]
anim = [[idx[f'water0_{m}'] + 1, idx[f'water1_{m}'] + 1] for m in range(16)] + \
       [[idx['fred0'] + 1, idx['fred1'] + 1], [idx['fwhite0'] + 1, idx['fwhite1'] + 1]]
water = [idx[f'water{f}_{m}'] + 1 for f in (0, 1) for m in range(16)]
tmj = dict(
    compressionlevel=-1, width=MW, height=MH, infinite=False, orientation='orthogonal', renderorder='right-down',
    tiledversion='1.10.2', version='1.10', type='map', tilewidth=16, tileheight=16, nextlayerid=5, nextobjectid=10,
    properties=[dict(name='anim', type='string', value=json.dumps(anim)), dict(name='water', type='string', value=json.dumps(water))],
    tilesets=[dict(firstgid=1, name='tileset', image='tileset.png', imagewidth=sheet.width, imageheight=sheet.height,
                   tilewidth=16, tileheight=16, tilecount=len(tiles), columns=COLS, margin=0, spacing=0)],
    layers=[
        dict(id=1, name='ground', type='tilelayer', width=MW, height=MH, x=0, y=0, opacity=1, visible=True, data=layer(ground)),
        dict(id=2, name='objects', type='tilelayer', width=MW, height=MH, x=0, y=0, opacity=1, visible=True, data=layer(obj)),
        dict(id=3, name='above', type='tilelayer', width=MW, height=MH, x=0, y=0, opacity=1, visible=True, data=layer(above)),
        dict(id=4, name='events', type='objectgroup', x=0, y=0, opacity=1, visible=True, draworder='topdown', objects=events),
    ])
with open(f'{OUT}/map.json', 'w', encoding='utf-8') as f: json.dump(tmj, f, ensure_ascii=False)
print('tiles', len(tiles), 'sheet', sheet.size)
