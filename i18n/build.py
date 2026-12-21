# Builds fix/i18n-dict.js from i18n/tr.txt. "@N" = piece number N of fix/index.html (see pieces.py), "@= text" = a
# text made by the page's script. Each is followed by one English line and one Chinese line.
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieces import pieces
here = os.path.dirname(os.path.abspath(__file__)); fix = os.path.join(here, '..', 'site')
ps = pieces(open(os.path.join(fix, 'index.html'), encoding='utf-8').read())
lines = open(os.path.join(here, 'tr.txt'), encoding='utf-8').read().split('\n')
nl = lambda s: s.replace('\\n   ', '\n   ')
d = {}; i = 0
while i < len(lines):
    l = lines[i]
    if not l.startswith('@'): i += 1; continue
    key = nl(l[3:]) if l.startswith('@= ') else ps[int(l[1:])]
    en, zh = nl(lines[i + 1]), nl(lines[i + 2])
    assert not en.startswith('@') and not zh.startswith('@') and en.strip() and zh.strip(), l
    assert key not in d or d[key] == [en, zh], 'two translations for: ' + key
    d[key] = [en, zh]; i += 3
missing = [f'#{n} {p[:60]}' for n, p in enumerate(ps) if p not in d]
open(os.path.join(fix, 'i18n-dict.js'), 'w', encoding='utf-8', newline='\n').write(
    '/* Made by i18n/build.py from i18n/tr.txt. Korean piece -> [English, Chinese]. */\nconst I18N_DICT = ' + json.dumps(d, ensure_ascii=False, indent=0) + ';\n')
sys.stdout.buffer.write((f'{len(d)} entries, {len(ps)} pieces, missing {len(missing)}\n' + '\n'.join(missing) + '\n').encode('utf-8'))
