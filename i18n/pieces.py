# Lists the Korean pieces of fix/index.html the same way fix/i18n.js collects them (element with Korean text of its own).
import re, sys, json
from html.parser import HTMLParser
VOID = {'img','br','input','source','meta','link','hr'}
ATTRS = ['alt','aria-label','title','download']
ko = re.compile('[가-힣]')
norm = lambda s: re.sub(r'\s+', ' ', s).strip()
def pieces(src):
    body = src[src.index('<body'):]
    lines = body.split('\n'); starts = [0]
    for l in lines: starts.append(starts[-1] + len(l) + 1)
    class P(HTMLParser):
        def __init__(s):
            super().__init__(convert_charrefs=False); s.stack = []; s.root = None; s.nodes = []
        def off(s): l, c = s.getpos(); return starts[l-1] + c
        def handle_starttag(s, tag, attrs):
            n = {'tag': tag, 'attrs': dict(attrs), 'kids': [], 'text': False, 'in0': s.off() + len(s.get_starttag_text()), 'in1': None}
            if s.stack: s.stack[-1]['kids'].append(n)
            s.nodes.append(n)
            if tag not in VOID: s.stack.append(n)
        def handle_endtag(s, tag):
            if tag in VOID: return
            while s.stack:
                n = s.stack.pop(); n['in1'] = s.off()
                if n['tag'] == tag: break
        def handle_data(s, d):
            if s.stack and ko.search(d): s.stack[-1]['text'] = True
    p = P(); p.feed(body); out = []
    def walk(n):
        if n['tag'] in ('script','style'): return
        for a in ATTRS:
            v = n['attrs'].get(a)
            if v and ko.search(v): out.append(v)
        if n['text']: out.append(norm(body[n['in0']:n['in1']])); return
        for k in n['kids']: walk(k)
    walk(p.nodes[0]); return out
if __name__ == '__main__':
    ps = pieces(open(sys.argv[1], encoding='utf-8').read())
    json.dump(ps, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    sys.stdout.buffer.write(('\n'.join(f'#{i} {p}' for i, p in enumerate(ps))).encode('utf-8'))
