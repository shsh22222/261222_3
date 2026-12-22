"""使う字だけを入れた、小さな書体を作る。文章を足したり直したりしたら、もう一度動かす。
使い方: python3 tools/build.py <BIZUDPGothic-Regular.ttf と -Bold.ttf のあるフォルダ>
fonttools と brotli が必要。書体は Google Fonts の BIZ UDPGothic（SIL Open Font License 1.1）。"""
import glob, subprocess, sys

src, root = sys.argv[1], __file__.rsplit('/tools/', 1)[0]
text = ''.join(open(f, encoding='utf8').read() for f in [f'{root}/index.html', *glob.glob(f'{root}/js/*.js')])
level1 = ''.join(bytes([r, c]).decode('euc_jp', 'ignore') for r in range(0xB0, 0xD0) for c in range(0xA1, 0xFF))
base = ''.join(sorted(set(text) | set(map(chr, range(32, 127))) | set(map(chr, range(0x3041, 0x30ff))) | set('、。「」『』！？￥…・〇％：（）０１２３４５６７８９ー〜々')))
# 物の名前は自由に書けるので、細いほうには、よく使う漢字（JIS第一水準）も全部入れる
for w, keep in [('Regular', base + level1), ('Bold', base)]:
    subprocess.run(['pyftsubset', f'{src}/BIZUDPGothic-{w}.ttf', f'--text={keep}', '--flavor=woff2', '--layout-features=kern,palt', f'--output-file={root}/fonts/BIZUDPGothic-{w}.woff2'], check=True)
