"""字の形（当たり判定と、部品の色の分かれ目）と、使う字だけの書体を作る。
使い方: python3 tools/build.py <書体のあるフォルダ>   （dela.ttf / zmr.ttf）
文章や字を足したら、もう一度動かす。fonttools brotli pillow numpy が必要。"""
import glob, json, re, subprocess, sys
import numpy as np
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from PIL import Image, ImageDraw, ImageFont

src = sys.argv[1]
root = __file__.rsplit('/tools/', 1)[0]
text = ''.join(open(f, encoding='utf8').read() for f in [f'{root}/index.html', *glob.glob(f'{root}/js/*.js')] if not f.endswith('glyphs.js'))
chars = ''.join(sorted(set(text) | set(map(chr, range(32, 127))) | set(map(chr, range(0x3041, 0x30ff))) | set('、。「」！？￥…・〇％：（）０１２３４５６７８９')))
for name, out, only in [('dela', 'DelaGothicOne', None), ('zmr', 'ZenMaruGothic-Bold', None)]:
    subprocess.run(['pyftsubset', f'{src}/{name}.ttf', f'--text={chars}', '--flavor=woff2', '--layout-features=palt,kern,vert', f'--output-file={root}/fonts/{out}.woff2'], check=True)

data = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import * as d from 'file://{root}/js/data.js';console.log(JSON.stringify({{r:d.RECIPES.map(r=>[r.k,r.a,r.b]),m:d.MATERIALS.flatMap(g=>g[1].map(x=>x[0])),g:[...d.GOLD]}}))"], capture_output=True, text=True, check=True).stdout)
chars = sorted({c for r in data['r'] for c in r} | set(data['m']) | set(data['g']) | set('日月雲猫春夏秋冬ヨシネ！'))
font = TTFont(f'{src}/dela.ttf'); gs = font.getGlyphSet(); cmap = font.getBestCmap(); upm = font['head'].unitsPerEm
N = 200; pil = ImageFont.truetype(f'{src}/dela.ttf', N)

def points(c):
    pen = DecomposingRecordingPen(gs); gs[cmap[ord(c)]].draw(pen); pts = []; cur = None
    for op, a in pen.value:
        if op in ('moveTo', 'lineTo'): cur = a[0]; pts.append(cur)
        elif op == 'qCurveTo':
            a = [p for p in a if p]; ctrl = list(a[:-1]); end = a[-1]
            for i, q in enumerate(ctrl):
                e = end if i == len(ctrl) - 1 else ((q[0] + ctrl[i + 1][0]) / 2, (q[1] + ctrl[i + 1][1]) / 2)
                for t in (.33, .66, 1): pts.append(((1-t)**2*cur[0] + 2*t*(1-t)*q[0] + t*t*e[0], (1-t)**2*cur[1] + 2*t*(1-t)*q[1] + t*t*e[1]))
                cur = e
    return pts

def hull(pts):
    pts = sorted(set(pts)); cross = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    def half(ps):
        h = []
        for p in ps:
            while len(h) > 1 and cross(h[-2], h[-1], p) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    h = half(pts) + half(pts[::-1])
    while len(h) > 10:  # 角がいちばん目立たない点から間引く
        i = min(range(len(h)), key=lambda i: abs(cross(h[i-1], h[i], h[(i+1) % len(h)]))); h.pop(i)
    return h

def ink(c):
    im = Image.new('L', (N, N)); ImageDraw.Draw(im).text((0, -pil.getbbox('国')[1] + 10), c, 255, font=pil); return np.asarray(im) > 128

ids = {}
for l in open(f'{src}/../ids/ids.txt', encoding='utf8'):
    if l.startswith('U+'): p = l.rstrip('\n').split('\t'); ids[p[1]] = p[2]
out = {}
box = {}
for c in chars:
    pts = points(c); xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    # 字の外接箱の中心を原点に、1em=1、下向きが正
    h = [round(v, 3) for x, y in hull(pts) for v in ((x - cx) / upm, -(y - cy) / upm)]
    out[c] = {'h': h, 'w': round((max(xs) - min(xs)) / upm, 3), 't': round((max(ys) - min(ys)) / upm, 3)}
for k, a, b in data['r']:
    d = ids.get(k, ''); m = ink(k); rows, cols = np.where(m); x0, x1, y0, y1 = cols.min(), cols.max(), rows.min(), rows.max(); m = m[y0:y1+1, x0:x1+1]
    H, W = m.shape
    if d[0] == '⿰':
        s = m.sum(0); lo, hi = int(W*.24), int(W*.62); i = lo + int(np.argmin(s[lo:hi])); out[k]['s'] = ['x', round(i / W, 3)]
    elif d[0] == '⿱':
        s = m.sum(1); lo, hi = int(H*.22), int(H*.72); i = lo + int(np.argmin(s[lo:hi])); out[k]['s'] = ['y', round(i / H, 3)]
    elif d[0] in '⿴⿵': out[k]['s'] = ['in', .2 if d[0] == '⿴' else .24, .2 if d[0] == '⿴' else .47]
open(f'{root}/js/glyphs.js', 'w', encoding='utf8').write('// tools/build.py が作る。手で直さない。\n// h: 凸包の点列(em) w,t: 幅と高さ s: 部品の色の分かれ目\nexport const GLYPHS = {\n' + ',\n'.join(f"'{c}':{json.dumps(v, separators=(',', ':'))}" for c, v in out.items()) + '\n};\n')
print(len(out), '字の形,', len(set(text)), '種の文字')
