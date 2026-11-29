"""AI生成スプライトをGBA第3世代の描き方に寄せる仕上げ処理
1) 外周の黒い輪郭 → 接している色を暗くした色（色付き輪郭）
2) 周囲から浮いた1ドットのノイズを除去
3) 色数を上限までまとめる
使い方: python3 gen3_finish.py in.png out.png [max_colors]
"""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
maxc = int(sys.argv[3]) if len(sys.argv) > 3 else 15
im = Image.open(src).convert('RGBA')
W, H = im.size
px = im.load()
lum = lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
dist = lambda a, b: sum((a[i] - b[i]) ** 2 for i in range(3)) ** .5
N4 = [(1, 0), (-1, 0), (0, 1), (0, -1)]

def at(x, y):
    return px[x, y] if 0 <= x < W and 0 <= y < H else (0, 0, 0, 0)

# 2) ノイズ除去（外周の処理より先に）
for _ in range(2):
    changes = []
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if c[3] == 0: continue
            ns = [at(x + dx, y + dy) for dx, dy in N4]
            if any(n[3] == 0 for n in ns): continue
            same = [n for n in ns if n[:3] == c[:3]]
            if same: continue
            counts = {}
            for n in ns: counts[n] = counts.get(n, 0) + 1
            major, k = max(counts.items(), key=lambda t: t[1])
            # 似た系統の色の中に1点だけ違う色 = ノイズ。目のハイライトのような強いコントラストは残す
            if k >= 3 and dist(major, c) < 70:
                changes.append((x, y, major))
    for x, y, c in changes: px[x, y] = c

# 3) 先に色数をまとめる（輪郭用の2色ぶんを空けておく）
alpha = im.getchannel('A')
im = im.convert('RGB').quantize(colors=maxc - 2, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
im.putalpha(alpha.point(lambda a: 255 if a > 127 else 0))
px = im.load()

# 1) 外周の輪郭を色付きに
dark = lambda c: lum(c) < 60
outer = []
for y in range(H):
    for x in range(W):
        c = px[x, y]
        if c[3] == 0 or not dark(c): continue
        if any(at(x + dx, y + dy)[3] == 0 for dx, dy in N4 + [(1, 1), (-1, -1), (1, -1), (-1, 1)]):
            outer.append((x, y))
newc = {}
for x, y in outer:
    inner = [at(x + dx * k, y + dy * k) for k in (1, 2, 3) for dx, dy in N4]
    inner = [n for n in inner if n[3] and not dark(n)]
    if not inner: continue
    r, g, b = inner[0][:3]  # いちばん近い内側の色
    # 色付き輪郭は2色だけに絞る：暖色系→焦げ茶、それ以外→こげ茶寄りのグレー
    newc[(x, y)] = (120, 44, 32, 255) if r > g + 20 else (104, 76, 64, 255)
for (x, y), c in newc.items(): px[x, y] = c

im.save(dst)
print('colors', len({p for p in im.getdata() if p[3]}), 'outline px recolored', len(newc))
