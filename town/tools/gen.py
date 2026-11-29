"""ミドリバタウンの素材を生成する：tileset.png / player.png / npc.png / map.json（Tiled形式）"""
from PIL import Image, ImageDraw
import json, random, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets'
os.makedirs(OUT, exist_ok=True)

from tiles_rs import *   # v0.5：ルビサファの作法に寄せたタイルの描き方

tiles, idx = [], {}
def add(name, im):
    idx[name] = len(tiles); tiles.append(im); return idx[name]
def cut(name, im):
    for ty in range(im.height // 16):
        for tx in range(im.width // 16):
            add(f'{name}_{tx}_{ty}', im.crop((tx * 16, ty * 16, tx * 16 + 16, ty * 16 + 16)))

add('grass', grass(0)); add('grass2', grass(1))
for i, im in enumerate(edge_variants(path_base, path_edge())): add(f'path{i}', im)
for fr in (0, 1):
    for i, im in enumerate(edge_variants(water_base(fr), water_edge())): add(f'water{fr}_{i}', im)
t, tt = tall_tiles(); add('tall', t); add('tall_top', tt)
add('fred0', flowers(c(232, 64, 64), c(168, 32, 48), 0)); add('fred1', flowers(c(232, 64, 64), c(168, 32, 48), 1))
add('fwhite0', flowers(c(248, 248, 248), c(184, 192, 208), 0)); add('fwhite1', flowers(c(248, 248, 248), c(184, 192, 208), 1))
add('ledge', ledge()); add('ledgeL', ledge('left')); add('ledgeR', ledge('right'))
add('fence', fence()); add('sign', sign()); add('mailbox', mailbox())
cut('tree', tree())
cut('hred', building(5, c(216, 64, 56), c(160, 40, 48), c(240, 120, 104), c(248, 236, 208), c(216, 200, 168)))
cut('hblue', building(5, c(64, 112, 200), c(40, 72, 152), c(120, 168, 232), c(248, 236, 208), c(216, 200, 168)))
cut('lab', building(7, c(112, 136, 160), c(80, 100, 124), c(160, 184, 208), c(240, 240, 232), c(208, 208, 200), lab=True))
DOOR_HOUSE, DOOR_LAB = (2, 3), (3, 3)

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
# v1.0：北へ14マス広げて「みどりのこみち」を追加。町は14マス下へずらした（OFF）
MW, MH, OFF = 30, 40, 14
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
def tall(x0, y0, x1, y1):
    fill(x0, y0, x1, y1, 'tall')
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): above[y][x] = 'tall_top'

# --- 町（もとの配置を OFF だけ下へ） ---
o = OFF
tall(10, o, 13, o + 4); tall(16, o, 19, o + 4)
for a, b, cc, dd in [(14, o, 15, o + 14), (5, o + 13, 23, o + 14), (8, o + 15, 9, o + 20), (8, o + 19, 20, o + 20)]: fill(a, b, cc, dd, 'PATH')
fill(21, o + 16, 26, o + 21, 'WATER')
fill(3, o + 16, 5, o + 18, 'fred0'); fill(24, o + 13, 26, o + 14, 'fwhite0')
fill(11, o + 21, 12, o + 21, 'fred0'); fill(16, o + 21, 17, o + 21, 'fred0')
for y in range(0, MH, 2):
    place('tree', 0, y, 2, 2); place('tree', 28, y, 2, 2)
for y in range(o, o + 8, 2):
    for x in list(range(2, 10, 2)) + list(range(20, 28, 2)): place('tree', x, y, 2, 2)
for x in range(2, 28, 2): place('tree', x, o + 24, 2, 2)
place('hred', 4, o + 9, 5, 4); place('hblue', 19, o + 9, 5, 4); place('lab', 11, o + 15, 7, 4)
for x in list(range(2, 10)) + list(range(20, 28)): obj[o + 8][x] = 'fence'
obj[o + 12][13] = 'sign'; obj[o + 6][16] = 'sign'; obj[o + 12][9] = 'mailbox'; obj[o + 12][18] = 'mailbox'

# --- みどりのこみち（北の道） ---
for x in list(range(2, 14, 2)) + list(range(16, 28, 2)): place('tree', x, 0, 2, 2)   # 森の木々。真ん中（14〜15列）だけ入口
fill(14, 0, 15, o - 1, 'PATH')                       # 町から森の入口まで続く道
tall(3, 3, 9, 7); tall(20, 3, 26, 7)                  # 左右の草むら
for x in range(2, 13): obj[10][x] = 'ledge'           # 段差：左は 2〜12列、右は 17〜27列（道の上にはない）
for x in range(17, 28): obj[10][x] = 'ledge'
obj[10][2] = 'ledgeL'; obj[10][12] = 'ledgeR'; obj[10][17] = 'ledgeL'; obj[10][27] = 'ledgeR'
place('tree', 4, 11, 2, 2); place('tree', 24, 11, 2, 2)
fill(6, 12, 8, 12, 'fred0'); fill(21, 12, 23, 12, 'fwhite0')
obj[2][16] = 'sign'                                   # 森の入口の看板（ツバキの右どなり）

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
    ev(1, 'door', 4 + DOOR_HOUSE[0], o + 9 + DOOR_HOUSE[1], 'じぶんの いえだ。\n（なかは まだ つくっていません）'),
    ev(2, 'door', 19 + DOOR_HOUSE[0], o + 9 + DOOR_HOUSE[1], 'となりの いえ。\nいまは るすの ようだ。'),
    ev(3, 'door', 11 + DOOR_LAB[0], o + 15 + DOOR_LAB[1], 'モンスター研究所。\nきょうは おやすみ らしい。'),
    ev(4, 'sign', 13, o + 12, 'ミドリバタウン\nみどりの かぜが ふく ちいさな まち'),
    ev(5, 'sign', 16, o + 6, '↑ この さき みどりのこみち\nくさむらには モンスターが いるぞ！'),
    ev(6, 'sign', 9, o + 12, 'ポストには なにも はいっていない。'),
    ev(7, 'sign', 18, o + 12, 'となりの いえの ポストだ。'),
    dict(id=8, name='player', type='spawn', x=6 * 16, y=(o + 13) * 16, width=16, height=16, rotation=0, visible=True, point=False, properties=[]),
    dict(id=9, name='npc', type='spawn', x=17 * 16, y=(o + 22) * 16, width=16, height=16, rotation=0, visible=True, point=False,
         properties=[dict(name='text', type='string', value='みて！ はなが かぜに ゆれてるよ。\nこの まち、すきなんだ。')]),
    ev(10, 'sign', 16, 2, '↑ この さき みどりの もり\fもりの ばんにんに\nみとめられた ものだけ とおれる'),
    dict(id=11, name='trainer', type='spawn', x=14 * 16, y=2 * 16, width=16, height=16, rotation=0, visible=True, point=False, properties=[]),
    ev(12, 'forest', 14, 0, ''), ev(13, 'forest', 15, 0, ''),
]
anim = [[idx[f'water0_{m}'] + 1, idx[f'water1_{m}'] + 1] for m in range(16)] + \
       [[idx['fred0'] + 1, idx['fred1'] + 1], [idx['fwhite0'] + 1, idx['fwhite1'] + 1]]
water = [idx[f'water{f}_{m}'] + 1 for f in (0, 1) for m in range(16)]
ledges = [idx[k] + 1 for k in ('ledge', 'ledgeL', 'ledgeR')]   # 段差：上から下へだけ飛び降りられる
tmj = dict(
    compressionlevel=-1, width=MW, height=MH, infinite=False, orientation='orthogonal', renderorder='right-down',
    tiledversion='1.10.2', version='1.10', type='map', tilewidth=16, tileheight=16, nextlayerid=5, nextobjectid=14,
    properties=[dict(name='anim', type='string', value=json.dumps(anim)), dict(name='water', type='string', value=json.dumps(water)),
                dict(name='ledge', type='string', value=json.dumps(ledges))],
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
