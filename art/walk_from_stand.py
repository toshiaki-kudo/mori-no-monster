"""AIの立ち絵を原本にして、足だけ描き直し・足だけ動かして歩きのコマを作る（ルビサファと同じ作り方）
- 上半身は全コマ同じドット → 歩いてもざわつかない、伸び縮みしない
- 足は左右対称に描き直す（AIの立ち絵は足が1ドット幅で左右非対称だった）
- 手も足と反対側を前に振る（顔と体は固定のまま）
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
    FRONT = {  # x=9〜15（中心12＝体の中心）。女の子と同じく足の間はすき間を作らず輪郭線で埋める
        'stand': ["asaaasa", "awaaawa", "aoaaaoa", "aaaaaaa"],
        'stepA': ["awaaasa", "aoaaawa", "aaaaaoa", "...aaaa"],   # 左足を上げる
    }
    FX = 9
    BACK, BX = FRONT, FX   # 背中も正面と同じ12列目が中心なので、足は正面とまったく同じ形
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
    BACK, BX = FRONT, FX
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

def is_skin(p):
    r, g, b, a = p
    return a and r > 200 and 130 <= g <= 225 and 100 <= b <= 195 and r > g > b

def swing_front(im, side):
    """正面・背中：片方の手（腕の外側2列）を1ドット上げる。side='L' か 'R'（画像の左右）"""
    im = im.copy(); px = im.load()
    moved = []
    for y in range(15, 19):
        xs = [x for x in range(S) if px[x, y][3]]
        if not xs: continue
        cols = (xs[0], xs[0] + 1) if side == 'L' else (xs[-1] - 1, xs[-1])
        for x in cols: moved.append((x, y, px[x, y]))
    for x, y, _ in moved: px[x, y] = (0, 0, 0, 0)
    for x, y, col in moved: px[x, y - 1] = col
    return im

def swing_side(im, dx):
    """横向き：体の中の手（肌色）を前後に1ドットずらす。空いた所は服の色で埋める"""
    im = im.copy(); px = im.load(); src = im.copy().load()
    hand = [(x, y) for y in range(14, Y0) for x in range(S) if is_skin(src[x, y])]
    for x, y in hand:
        back = src[x - dx, y]
        px[x, y] = back if (back[3] and not is_skin(back)) else src[x, y - 1]
    for x, y in hand: px[x + dx, y] = src[x, y]
    return im

def symmetrize(im, axis2=23, narrow_rows=(), narrow=0, rows=range(24)):
    """左半分を反転して右半分に写す（axis2 = 中心線×2。12列目なら24）。後ろ姿の左右のずれ・右側の重さを解消
    narrow_rows の行は、左半分を narrow ドット内側に寄せてから反転（体の幅を正面にそろえる）"""
    src = im.copy().load(); im = im.copy(); px = im.load()
    for y in rows:
        if y in narrow_rows:
            for x in range(axis2 // 2):   # 左半分を内側に寄せる
                px[x, y] = src[x - narrow, y] if x - narrow >= 0 else (0, 0, 0, 0)
        for x in range(S):
            if 2 * x > axis2 and 0 <= axis2 - x < S: px[x, y] = px[axis2 - x, y]
    return im

frames = []
for c, L, X in ((0, FRONT, FX), (5, BACK, BX)):   # 正面・背中
    st = cell(c)
    if c == 0 and who == 'hero':   # 主人公の正面：頭（0〜11行）を12列目で左右対称に（右側の髪が欠けていた・頭が半ドット左にずれていた）
        st = symmetrize(st, 24, rows=range(0, 12))
        p = st.load()   # 横の髪の房を、後ろ姿と同じ髪の色（茶色）に
        for y in range(6, 11):
            for x in list(range(0, 9)) + list(range(16, S)):
                if p[x, y][:3] in ((98, 23, 46), (87, 16, 39)): p[x, y] = (126, 54, 41, 255)
    if c == 5 and who == 'hero':   # 主人公の後ろ姿：正面と同じ12列目を中心に左右対称。体（11〜18行）は1ドットずつ内側に寄せて正面と同じ幅に
        st = symmetrize(st, 24, narrow_rows=range(11, 19), narrow=1)
    stand = put_legs(st, L['stand'], X)
    a = swing_front(put_legs(st, L['stepA'], X), 'R')               # 左足を上げる＋反対の手を前へ
    b = swing_front(put_legs(st, L['stepA'], X, mirror=True), 'L')  # 右足を上げる＋反対の手を前へ
    frames += [stand, a, stand, b, stand]
st = cell(10)                          # 横（左向き）
stand = put_legs(st, SIDE['stand'], SX)
frames += [stand, swing_side(put_legs(st, SIDE['stepA'], SX), -1), stand, swing_side(put_legs(st, SIDE['stepB'], SX), 1), stand]  # 手を前後に振る

out = Image.new('RGBA', (S * 15, S), (0, 0, 0, 0))
for i, f in enumerate(frames): out.alpha_composite(f, (i * S, 0))
out.save(dst)
print('saved', dst)
