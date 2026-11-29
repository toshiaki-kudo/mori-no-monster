"""PixelLabの出力（向き画像＋歩き4コマ）を、ゲーム用のスプライトシートにまとめる
出力の並び（24x24 × 15コマ）:
  0 下・立ち  1-4 下・歩き4コマ
  5 上・立ち  6-9 上・歩き4コマ
  10 左・立ち 11-14 左・歩き4コマ   （右は左を反転して使う）
歩いている間は歩きの4コマだけで回し、立ち絵は止まった時だけ使う（立ち絵と歩きは大きさが1〜2ドット違うため、混ぜると伸び縮みして見える）
使い方: python3 build_walker.py rot.png walk.png out.png
  rot.png  … 24x24の向き画像を 下・上・左・右 の順に横並び（96x24）
  walk.png … 歩き4コマを1行ずつ 下・上・右 の順（96x72）
"""
import sys
from PIL import Image

rot = Image.open(sys.argv[1]).convert('RGBA')
walk = Image.open(sys.argv[2]).convert('RGBA')
S = 24
cell = lambda im, c, r: im.crop((c * S, r * S, c * S + S, r * S + S))
flip = lambda im: im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

def key_bg(im):
    """背景色（隅の色）と同じピクセルを、囲まれた部分（足の間・腕と体の隙間）も含めてすべて透明に"""
    im = im.copy(); px = im.load(); W, H = im.size
    bg = px[0, 0]
    if bg[3] == 0: return im
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if p[3] and max(abs(p[i] - bg[i]) for i in range(3)) <= 6: px[x, y] = (0, 0, 0, 0)
    return im

def denoise(im):
    """完全に浮いた1ドット（上下左右に何もない）だけ消す。目のような1ドットの描き込みは残す"""
    im = im.copy(); px = im.load(); W, H = im.size
    at = lambda x, y: px[x, y] if 0 <= x < W and 0 <= y < H else (0, 0, 0, 0)
    for y in range(H):
        for x in range(W):
            if px[x, y][3] and all(at(x + dx, y + dy)[3] == 0 for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]):
                px[x, y] = (0, 0, 0, 0)
    return im

# 下=行0, 上=行1, 右=行2（左は右の反転）
stand = [cell(rot, 0, 0), cell(rot, 1, 0), flip(cell(rot, 3, 0))]  # 立ちは向き画像（止まっている姿）を使う
walks = [[cell(walk, c, 0) for c in range(4)], [cell(walk, c, 1) for c in range(4)],
         [flip(cell(walk, c, 2)) for c in range(4)]]
frames = []
for st, ws in zip(stand, walks): frames += [st] + ws
frames = [denoise(key_bg(f)) for f in frames]

def align_feet(im, base=22):
    """足元（絵のいちばん下の行）を全コマ同じ高さにそろえる。立ち⇔歩きで足元が上下しないように"""
    box = im.getbbox()
    if not box: return im
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.alpha_composite(im, (0, base - (box[3] - 1)))
    return out
frames = [align_feet(f) for f in frames]

sheet = Image.new('RGBA', (S * len(frames), S), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.alpha_composite(f, (i * S, 0))
# 色数はまとめない（まとめると目やシャツの色が崩れたため。AIの出力の色をそのまま使う）
sheet.save(sys.argv[3])
q = sheet
print('saved', sys.argv[3], q.size, 'colors', len({p for p in q.getdata() if p[3]}))
