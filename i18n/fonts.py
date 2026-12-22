# python fonts.py <folder with Kreon-wght.ttf, SHS-Medium.otf, SHS-Bold.otf, NSJP-Regular.otf, NSJP-Bold.otf>
# Cuts the fonts the game itself uses down to the letters this page shows, and writes them to fix/font/.
# Run again after changing tr.txt (after build.py).
import json, os, re, sys
from fontTools import subset
here = os.path.dirname(os.path.abspath(__file__)); fix = os.path.join(here, '..', 'site'); src = sys.argv[1]
d = json.loads(open(os.path.join(fix, 'i18n-dict.js'), encoding='utf-8').read().split('const I18N_DICT = ', 1)[1].rstrip().rstrip(';'))
strip = lambda s: re.sub(r'<[^>]+>', '', s)
ascii_ = ''.join(chr(c) for c in range(0x20, 0x7f))
en = set(ascii_ + ''.join(strip(v[0]) for v in d.values()) + '\u00b7\u2026\u2192\u2190\u2014\u2013\u2018\u2019\u201c\u201d\u00d7\u2713')
zh = set(ascii_ + ''.join(strip(v[1]) for v in d.values()) + '\u00b7\u2026\u2192\u2190\u2014\u2713\u7b80\u4f53\u4e2d\u6587')
ja = set(ascii_ + ''.join(strip(v[2]) for v in d.values()) + '\u00b7\u2026\u2192\u2190\u2014\u2713\u65e5\u672c\u8a9e')
def cut(name, out, chars):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'liga', 'locl']; o.name_IDs = [1, 2]; o.notdef_outline = True
    f = subset.load_font(os.path.join(src, name), o); s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f)
    p = os.path.join(fix, 'font', out); subset.save_font(f, p, o)
    have = set(f.getBestCmap()); miss = ''.join(sorted(c for c in chars if ord(c) not in have and c.strip()))
    sys.stdout.buffer.write(f'{out} {os.path.getsize(p)} bytes, {len(chars)} letters, not in the font: {miss!r}\n'.encode('utf-8'))
cut('Kreon-wght.ttf', 'kreon.woff2', en)
cut('SHS-Medium.otf', 'source-han-serif-sc-500.woff2', zh)
cut('SHS-Bold.otf', 'source-han-serif-sc-700.woff2', zh)
cut('NSJP-Regular.otf', 'noto-sans-jp-400.woff2', ja)
cut('NSJP-Bold.otf', 'noto-sans-jp-700.woff2', ja)
