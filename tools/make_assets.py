# Builds the pictures and fonts of the recovery page (profile-drop/fix/img, profile-drop/fix/font).
#   python make_assets.py <SlayTheSpire2.pck> <folder with the downloaded font files>
# Pictures come out of the game's own data file; fonts are cut down to the letters the page can show.
import io, os, re, struct, sys
from PIL import Image
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FIX = os.path.join(HERE, '..', 'fix')
pck, fonts = sys.argv[1], sys.argv[2]

# ---- pictures ------------------------------------------------------------------------------------------------
f = open(pck, 'rb')
magic, ver, _, _, _ = struct.unpack('<4sIIII', f.read(20)); assert magic == b'GDPC' and ver == 3, (magic, ver)
_, base = struct.unpack('<IQ', f.read(12)); diroff, = struct.unpack('<Q', f.read(8))
f.seek(diroff); n, = struct.unpack('<I', f.read(4)); files = {}
for _ in range(n):
    ln, = struct.unpack('<I', f.read(4)); path = f.read(ln).rstrip(b'\0').decode('utf-8')
    off, size = struct.unpack('<QQ', f.read(16)); f.read(20); files[path] = (off + base, size)
def read(p): off, size = files[p]; f.seek(off); return f.read(size)
def texture(res):
    """The imported form of an image: a WebP/PNG inside, or block-compressed pixels."""
    imp = read(res + '.import').decode('utf-8', 'replace')
    d = read(re.search(r'path(?:\.\w+)?="res://([^"]+\.ctex)"', imp).group(1)); assert d[:4] == b'GST2'
    p = 36; df, w, h, _, fmt = struct.unpack('<IHHII', d[p:p + 16]); p += 16
    if df in (1, 2):
        sz, = struct.unpack('<I', d[p:p + 4]); return Image.open(io.BytesIO(d[p + 4:p + 4 + sz])).convert('RGBA')
    kind = {17: 1, 18: 2, 19: 3, 22: 7}[fmt]
    size = ((w + 3) // 4) * ((h + 3) // 4) * (8 if kind == 1 else 16)
    return Image.frombytes('RGBA', ((w + 3) // 4 * 4, (h + 3) // 4 * 4), d[p:p + size], 'bcn', kind).crop((0, 0, w, h))

CHARS = ['ironclad', 'silent', 'regent', 'necrobinder', 'defect', 'fool']
PICS = {}
for c in CHARS:
    PICS['char_' + c] = ('images/packed/character_select/char_select_%s.png' % c, None)
    PICS['icon_' + c] = ('images/ui/top_panel/character_icon_%s.png' % c, 88)
for name, src in [('trophy', 'stats_trophy'), ('cards', 'stats_cards'), ('swords', 'stats_swords'), ('clock', 'stats_clock'), ('chest', 'stats_chest')]:
    PICS['stat_' + name] = ('images/packed/statistics_screen/%s.png' % src, 96)
PICS['way_auto'] = ('images/ui/main_menu/submenu_compendium_relic_collection.png', None)
PICS['way_manual'] = ('images/ui/main_menu/submenu_custom.png', None)
PICS['way_remote'] = ('images/ui/main_menu/submenu_load.png', None)
PICS['history'] = ('images/packed/main_menu/submenu_history_icon.png', 160)
PICS['spire'] = ('images/ui/main_menu/submenu_standard.png', None)
out = os.path.join(FIX, 'img'); os.makedirs(out, exist_ok=True)
for name, (res, width) in PICS.items():
    im = texture(res)
    if width and im.width > width: im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=88, method=6)
    print('img', name, im.size, os.path.getsize(os.path.join(out, name + '.webp')))

# ---- fonts ---------------------------------------------------------------------------------------------------
page = open(os.path.join(FIX, 'index.html'), encoding='utf-8').read() + open(os.path.join(FIX, 'engine.js'), encoding='utf-8').read()
used = {ord(c) for c in page if ord(c) > 0x20}
# the 2,350 everyday Hangul syllables, so text that comes from data (names, messages) still has its letters
common = set()
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try: common.add(ord(bytes([hi, lo]).decode('euc-kr')))
        except UnicodeDecodeError: pass
basic = set(range(0x20, 0x7F)) | {0x00B7, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2190, 0x2192, 0x2713, 0x25A0}
fout = os.path.join(FIX, 'font'); os.makedirs(fout, exist_ok=True)
def cut(src, dst, codes):
    font = TTFont(os.path.join(fonts, src))
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.notdef_outline = True
    s = subset.Subsetter(opt); s.populate(unicodes=sorted(codes)); s.subset(font)
    font.flavor = 'woff2'; font.save(os.path.join(fout, dst)); print('font', dst, os.path.getsize(os.path.join(fout, dst)))
cut('GyeonggiBatang-Regular.woff2', 'gyeonggi-batang-400.woff2', used | common | basic)
cut('GyeonggiBatang-Bold.woff2', 'gyeonggi-batang-700.woff2', used | common | basic)
