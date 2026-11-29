"""v0.5 町のタイル：ルビサファの作法に寄せた描き方（gen.py から読み込む）
作法：
- 物（木・家・柵・看板）には濃い輪郭線。地面（草・道）には輪郭線なし
- 光は左上から。明るい面・中間・影の3段階＋差し色のハイライト
- 木は葉のかたまりの凹凸があるシルエット、幹と根元の影
- 家は屋根瓦の段、軒の影、窓の枠と映り込み、扉の段差、地面に落ちる影
- 草地は細かい模様を密に、花は大きめで2コマ揺れる
"""
from PIL import Image, ImageDraw

def c(r, g, b, a=255): return (r, g, b, a)
NONE = (0, 0, 0, 0)
C = dict(
    # 草地（明るい黄緑・ホウエン風）
    g0=c(72, 144, 64), g1=c(120, 200, 88), g2=c(88, 168, 72), g3=c(168, 224, 120), g4=c(200, 240, 152),
    # 道
    p1=c(232, 208, 152), p2=c(208, 176, 120), p3=c(176, 144, 96), p4=c(248, 232, 184),
    # 水
    w0=c(56, 112, 200), w1=c(88, 160, 240), w2=c(136, 200, 248), w3=c(216, 240, 255),
    rim=c(184, 168, 128), rimd=c(112, 100, 80),
    # 木
    t0=c(24, 64, 40), t1=c(40, 104, 56), t2=c(64, 144, 64), t3=c(104, 184, 80), t4=c(160, 216, 112),
    bark=c(152, 96, 56), barkd=c(104, 64, 40), barko=c(56, 36, 24),
    # 輪郭・木材
    k=c(48, 40, 56), wood=c(216, 168, 104), woodl=c(240, 200, 144), woodd=c(152, 104, 64), woodo=c(80, 52, 32),
)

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
                px(im, xx, (oy + y) % im.height if wrap else oy + y, pal[ch])

# ---------- 草地：細かい模様を密に ----------
TUFT = ["a.a", ".b."]          # 小さな「v」の草
def grass(var=0):
    im = Image.new('RGBA', (16, 16), C['g1'])
    spots = [(1, 2), (9, 1), (5, 6), (13, 7), (2, 11), (10, 12), (6, 14)] if var == 0 else \
            [(3, 1), (11, 3), (1, 7), (7, 8), (14, 11), (4, 13), (11, 14)]
    for x, y in spots:
        stamp(im, x, y, TUFT, {'a': C['g2'], 'b': C['g2']}, wrap=True)
        px(im, (x + 1) % 16, (y - 1) % 16, C['g3'])
    for x, y in ([(7, 3), (14, 14)] if var == 0 else [(8, 5), (0, 15)]):
        px(im, x, y, C['g4'])
    return im

# ---------- 縁の重ね（上辺を描いて回転で4方向） ----------
def edge_variants(base_fn, top_edge):
    out = []
    rots = {1: None, 2: Image.Transpose.ROTATE_270, 4: Image.Transpose.ROTATE_180, 8: Image.Transpose.ROTATE_90}
    for mask in range(16):
        im = base_fn()
        for bit, tr in rots.items():
            if mask & bit:
                im.alpha_composite(top_edge if tr is None else top_edge.transpose(tr))
        out.append(im)
    return out

def path_base():
    im = Image.new('RGBA', (16, 16), C['p1'])
    for x, y in [(3, 3), (11, 6), (6, 11), (13, 13), (1, 8), (9, 1)]:
        px(im, x, y, C['p2']); px(im, x + 1, y, C['p3'])   # 小石（影付き）
    for x, y in [(8, 4), (2, 13), (12, 10), (5, 7)]: px(im, x, y, C['p4'])
    return im
def path_edge():
    pe = Image.new('RGBA', (16, 16), NONE)
    for x in range(16):
        bump = (x * 5) % 7 < 3                              # 草のはみ出しを不規則に
        px(pe, x, 0, C['g1']); px(pe, x, 1, C['g1'] if bump else C['g2'])
        px(pe, x, 2 if bump else 1, C['p3'])                 # 草の下に落ちる影
    return pe

def water_base(frame):
    def f():
        im = Image.new('RGBA', (16, 16), C['w1'])
        for x, y in [(2, 4), (9, 9), (4, 13), (12, 2)]:
            xx = (x + frame * 2) % 16
            for d in range(4): px(im, (xx + d) % 16, y, C['w2'])
            px(im, (xx + 1) % 16, y - 1, C['w3']); px(im, (xx + 2) % 16, y - 1, C['w3'])
        return im
    return f
def water_edge():
    we = Image.new('RGBA', (16, 16), NONE)
    for x in range(16):
        px(we, x, 0, C['rimd']); px(we, x, 1, C['rim'] if x % 4 else C['rimd']); px(we, x, 2, C['rim'] if x % 4 else C['w0'])
        px(we, x, 3, C['w0'])
    return we

# ---------- 背の高い草：濃い輪郭の葉先が重なる ----------
TALL = ["...a...", "..aba..", ".abcba.", "abcbcba", "abbbbba"]
def tall_tiles():
    tp = {'a': C['t1'], 'b': C['t3'], 'c': C['t4']}
    im = Image.new('RGBA', (16, 16), C['t2'])   # ルビサファの背の高い草は明るめ
    for ox, oy in [(0, 0), (8, 0), (4, 5), (12, 5), (0, 10), (8, 10)]: stamp(im, ox, oy, TALL, tp, wrap=True)
    top = Image.new('RGBA', (16, 16), NONE)
    for ox, oy in [(0, 10), (8, 10)]: stamp(top, ox, oy, TALL, tp, wrap=True)
    return im, top

# ---------- 花：大きめ・2コマで揺れる ----------
FLOWER = [".pPp.", "pPcPp", "PcyCP", "pPCPp", ".pPp."]
def flowers(main, shade, frame):
    im = grass(1)
    for cx, cy, sway in [(1, 1, 1), (9, 8, -1)]:
        x = cx + (sway if frame else 0)
        px(im, cx + 2, cy + 5, C['g0']); px(im, cx + 2, cy + 6, C['g0']); px(im, cx + 1, cy + 6, C['g2'])  # 茎と葉
        stamp(im, x, cy, FLOWER, {'p': shade, 'P': main, 'c': c(248, 232, 120), 'C': c(232, 176, 48), 'y': c(248, 200, 48)})
    return im

# ---------- 柵・看板・ポスト：濃い輪郭 ----------
def fence():
    im = grass(0)
    for ry in (4, 9):
        rect(im, 0, ry, 15, ry + 2, C['woodo']); rect(im, 0, ry + 1, 15, ry + 1, C['wood'])
    for x in (1, 10):
        box(im, x, 1, x + 4, 13, C['wood'], C['woodo'])
        rect(im, x + 1, 2, x + 1, 12, C['woodl']); rect(im, x + 3, 2, x + 3, 12, C['woodd'])
        rect(im, x + 1, 14, x + 4, 14, C['g0'])          # 足元の影
    return im
def sign():
    im = grass(0)
    rect(im, 5, 14, 11, 15, C['g0'])
    box(im, 7, 9, 8, 14, C['woodd'], C['woodo'])
    box(im, 1, 1, 14, 10, C['wood'], C['woodo'])
    rect(im, 2, 2, 13, 2, C['woodl']); rect(im, 2, 9, 13, 9, C['woodd'])
    for y, w in ((4, 10), (6, 8)): rect(im, 3, y, 3 + w, y, C['woodo'])
    return im
def mailbox():
    im = grass(0)
    rect(im, 5, 14, 11, 15, C['g0'])
    box(im, 7, 9, 8, 14, C['k'], C['k'])
    box(im, 2, 2, 13, 10, c(216, 72, 64), C['k'])
    rect(im, 3, 3, 12, 3, c(248, 136, 120)); rect(im, 3, 9, 12, 9, c(152, 40, 48))
    rect(im, 4, 6, 11, 6, C['k'])
    box(im, 13, 1, 14, 6, c(248, 216, 64), C['k'])
    return im

# ---------- 大物 ----------
def grass_field(w, h):
    im = Image.new('RGBA', (w, h))
    for y in range(0, h, 16):
        for x in range(0, w, 16): im.paste(grass(((x + y) // 16) % 2), (x, y))
    return im

def tree():
    """葉のかたまりの凹凸があるシルエット、濃い輪郭、左上から光"""
    im = grass_field(32, 32)
    ImageDraw.Draw(im).ellipse([5, 25, 26, 31], fill=C['g0'])          # 根元の影
    box(im, 12, 20, 19, 28, C['bark'], C['barko'])                      # 幹
    rect(im, 13, 21, 14, 27, c(184, 128, 80)); rect(im, 17, 21, 18, 27, C['barkd'])
    px(im, 11, 28, C['barko']); px(im, 20, 28, C['barko']); px(im, 11, 27, C['barko']); px(im, 20, 27, C['barko'])
    blobs = [(16, 6, 7.5), (8, 10, 7.5), (24, 10, 7.5), (6, 17, 6.5), (26, 17, 6.5), (16, 14, 10), (11, 21, 5.5), (21, 21, 5.5)]  # 隣の木と葉が触れ合うくらい大きく
    inside = lambda x, y: any((x - cx) ** 2 + (y - cy) ** 2 <= r * r for cx, cy, r in blobs)
    M = {(x, y) for x in range(32) for y in range(32) if inside(x + .5, y + .5)}
    for (x, y) in M:
        edge = any((x + dx, y + dy) not in M for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if edge: col = C['t0']
        elif (x + 2, y + 2) not in M: col = C['t1']                     # 右下は影
        elif (x - 2, y - 2) not in M: col = C['t3']                     # 左上は光
        else: col = C['t2']
        if col == C['t2'] and (x * 3 + y * 5) % 11 == 0: col = C['t1']   # 葉の模様
        if col in (C['t2'], C['t3']) and x + y < 26 and (x * 7 + y * 3) % 13 == 0: col = C['t4']
        px(im, x, y, col)
    return im

def building(wt, roof, roofd, roofl, wall, walld, lab=False):
    W = wt * 16
    im = grass_field(W, 64)
    k = C['k']
    # 地面の影（右と下）
    rect(im, 6, 62, W - 2, 63, C['g0']); rect(im, W - 4, 34, W - 2, 63, C['g0'])
    # 壁：縦板＋土台
    box(im, 4, 30, W - 5, 61, wall, k)
    for x in range(8, W - 6, 6): rect(im, x, 34, x, 55, walld)
    box(im, 4, 55, W - 5, 61, c(168, 152, 136), k)
    for x in range(8, W - 6, 8): rect(im, x, 56, x, 60, c(136, 120, 108))
    rect(im, 5, 56, W - 6, 56, c(200, 188, 172))
    rect(im, 5, 31, W - 6, 33, walld)                                # 軒の影
    # 屋根
    if not lab:
        box(im, W - 20, 0, W - 12, 10, c(176, 96, 72), k); rect(im, W - 19, 1, W - 13, 2, c(216, 136, 104))
    box(im, 1, 3, W - 2, 30, roof, k)
    rect(im, 2, 4, W - 3, 5, roofl)
    for r, y in enumerate(range(8, 28, 4)):                           # 瓦の段
        rect(im, 2, y, W - 3, y, roofd)
        rect(im, 2, y + 1, W - 3, y + 1, roofl if r % 2 == 0 else roof)
        for x in range(3 + (r % 2) * 4, W - 3, 8): rect(im, x, y - 3, x, y - 1, roofd)
    rect(im, 2, 27, W - 3, 29, roofd); rect(im, 1, 30, W - 2, 30, k)   # 軒先
    if lab:
        box(im, W // 2 - 22, 7, W // 2 + 21, 21, c(168, 216, 248), k)
        for x in range(W // 2 - 21, W // 2 + 21, 6): rect(im, x, 8, x, 20, c(104, 152, 200))
        rect(im, W // 2 - 21, 8, W // 2 + 20, 9, c(232, 248, 255))
        rect(im, W // 2 - 21, 20, W // 2 + 20, 20, c(88, 128, 176))
    def window(x0, y0, w=14, h=12):
        box(im, x0, y0, x0 + w, y0 + h, c(248, 248, 240), k)
        rect(im, x0 + 2, y0 + 2, x0 + w - 2, y0 + h - 2, c(96, 152, 216))
        rect(im, x0 + 2, y0 + 2, x0 + w - 2, y0 + 4, c(136, 192, 240))
        rect(im, x0 + w // 2, y0 + 2, x0 + w // 2, y0 + h - 2, c(248, 248, 240))
        for d in range(3): px(im, x0 + 3 + d, y0 + 5 - d, c(224, 244, 255))   # 映り込み
        box(im, x0 - 1, y0 + h + 1, x0 + w + 1, y0 + h + 2, c(200, 192, 176), k)  # 窓台
    door_x = (wt // 2) * 16 + 1
    if lab:
        for x0 in (8, 26, W - 41, W - 23): window(x0, 36)
        box(im, door_x, 39, door_x + 13, 61, c(136, 144, 160), k)
        for dx in (2, 8):
            rect(im, door_x + dx, 41, door_x + dx + 3, 60, c(112, 168, 224)); rect(im, door_x + dx, 42, door_x + dx, 47, c(224, 244, 255))
        box(im, door_x - 3, 33, door_x + 16, 37, c(56, 88, 128), k)
        for x in range(door_x - 1, door_x + 15, 3): px(im, x, 35, c(232, 248, 255))
    else:
        window(9, 36); window(W - 24, 36)
        box(im, door_x, 40, door_x + 13, 61, c(168, 104, 56), k)
        box(im, door_x + 2, 42, door_x + 11, 50, c(136, 80, 40), c(112, 64, 32))
        box(im, door_x + 2, 52, door_x + 11, 59, c(136, 80, 40), c(112, 64, 32))
        px(im, door_x + 11, 51, c(248, 216, 96)); px(im, door_x + 10, 51, c(184, 144, 48))
    box(im, door_x - 2, 62, door_x + 15, 63, c(208, 200, 184), k)      # 玄関の段
    return im

# ---------- 段差（v1.0.5）：上から下へ飛び降りるだけの一方通行 ----------
# 上の縁は草（少し垂れ下がる）、側面は土の茶色に縦すじ、下にこげ茶の輪郭と草の影。左右の端は丸める
DIRT = dict(d0=(96, 64, 40, 255), d1=(136, 96, 60, 255), d2=(176, 132, 84, 255), d3=(208, 168, 112, 255))
def ledge(part='mid'):
    im = grass(0)
    drip = [0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0]          # 草の縁が垂れる位置（16列でつながる）
    crack = {2: 10, 6: 12, 11: 9, 14: 11}                            # 側面のすじ：列 → 下端の行（長さを不ぞろいに）
    for x in range(16):
        px(im, x, 4, C['g4']); px(im, x, 5, C['g3'])                # 段差の上の縁（明るい草）
        px(im, x, 6, C['g2'] if drip[x] else DIRT['d1'])             # 縁の影：垂れた草 or 側面の一番上（濃い土）
        if drip[x]: px(im, x, 7, C['g0'])
        for y in range(7 + drip[x], 13):                             # 側面：土の色。上は明るく、下ほど暗く
            px(im, x, y, DIRT['d3'] if y <= 8 else DIRT['d2'])
        if x in crack:
            for y in range(8, crack[x]): px(im, x, y, DIRT['d1'])   # 不ぞろいなすじ
        px(im, x, 13, DIRT['d0'])                                    # 下端の輪郭
        px(im, x, 14, C['g0'] if x % 2 else C['g2']); px(im, x, 15, C['g2'])   # 足元の影
    if part in ('left', 'right'):                                   # 端は斜めに落として丸める
        keep = grass(0)
        for i in range(4):
            x = i if part == 'left' else 15 - i
            top = 4 + (4 - i) * 2
            for y in range(4, min(top, 16)): px(im, x, y, keep.getpixel((x, y)))
            if top < 16: px(im, x, top, C['g4'])
            if top + 1 < 14: px(im, x, top + 1, DIRT['d0'])
    return im
