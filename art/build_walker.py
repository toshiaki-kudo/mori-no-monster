"""PixelLabの出力（向き画像＋歩き4コマ）を、ゲーム用のスプライトシートにまとめる
出力の並び（24x24 × 9コマ）:
  0 下・立ち  1 下・歩きA  2 下・歩きB
  3 上・立ち  4 上・歩きA  5 上・歩きB
  6 左・立ち  7 左・歩きA  8 左・歩きB   （右は左を反転して使う）
使い方: python3 build_walker.py rot.png walk.png out.png [色数=16]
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
    """枠の外から背景色を塗りつぶして透明に"""
    im = im.copy(); px = im.load(); W, H = im.size
    bg = px[0, 0]
    if bg[3] == 0: return im
    stack = [(x, y) for x in range(W) for y in (0, H - 1)] + [(x, y) for y in range(H) for x in (0, W - 1)]
    seen = set()
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < W and 0 <= y < H): continue
        seen.add((x, y))
        if px[x, y][3] == 0 or max(abs(px[x, y][i] - bg[i]) for i in range(3)) > 6: continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return im

def denoise(im):
    im = im.copy(); px = im.load(); W, H = im.size
    N4 = [(1, 0), (-1, 0), (0, 1), (0, -1)]
    at = lambda x, y: px[x, y] if 0 <= x < W and 0 <= y < H else (0, 0, 0, 0)
    ch = []
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if c[3] == 0: continue
            ns = [at(x + dx, y + dy) for dx, dy in N4]
            if all(n[3] == 0 for n in ns): ch.append((x, y, (0, 0, 0, 0))); continue  # 浮いた1ドット
            if any(n[:3] == c[:3] for n in ns if n[3]): continue
            cnt = {}
            for n in ns:
                if n[3]: cnt[n] = cnt.get(n, 0) + 1
            m, k = max(cnt.items(), key=lambda t: t[1])
            if k >= 3: ch.append((x, y, m))
    for x, y, c in ch: px[x, y] = c
    return im

# 下=行0, 上=行1, 右=行2（左は右の反転）
stand = [cell(rot, 0, 0), cell(rot, 1, 0), flip(cell(rot, 3, 0))]  # 立ちは向き画像（止まっている姿）を使う
walks = [(cell(walk, 1, 0), cell(walk, 3, 0)), (cell(walk, 1, 1), cell(walk, 3, 1)),
         (flip(cell(walk, 1, 2)), flip(cell(walk, 3, 2)))]
frames = []
for s, (a, b) in zip(stand, walks): frames += [s, a, b]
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
# 全コマ共通の色数にまとめる（コマ間で色がちらつかないように）
alpha = sheet.getchannel('A').point(lambda a: 255 if a > 127 else 0)
q = sheet.convert('RGB').quantize(colors=int(sys.argv[4]) if len(sys.argv) > 4 else 16, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
q.putalpha(alpha)
q.save(sys.argv[3])
print('saved', sys.argv[3], q.size, 'colors', len({p for p in q.getdata() if p[3]}))
