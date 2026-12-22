# Writes the three "how it works" views into fix/index.html: why (cause, with diagrams), how (site recovery, head only), mod.
import io, os, re
here = os.path.dirname(os.path.abspath(__file__)); f = os.path.join(here, '..', 'site', 'index.html')
def t(x, y, s, cls='', anchor='', w=None):
    a = f' text-anchor="{anchor}"' if anchor else ''
    return f'<text x="{x}" y="{y}" class="dg-t {cls}"{a}' + (f' data-w="{w}"' if w else '') + f'>{s}</text>'
def node(x, y, w, h, name, cls='dg-node', tcls='dg-b', sub=None):
    o = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" class="dg-mask"/><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" class="{cls}"/>'
    o += t(x + w / 2, y + h / 2 + (5 if not sub else -3), name, tcls, 'middle', w - 16)
    if sub: o += f'<text x="{x + w / 2}" y="{y + h / 2 + 17}" class="dg-c" text-anchor="middle">{sub}</text>'
    return o
def zone(x, y, w, h, title, code):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" class="dg-zone"/>' + t(x + 20, y + 30, title, 'dg-b', '', w - 190) + f'<text x="{x + w - 20}" y="{y + 30}" class="dg-c" text-anchor="end">{code}</text>'
def svg(slug, w, h, title, desc, body, defs=''):
    return f'''<div class="scroll dg"><svg viewBox="0 0 {w} {h}" style="min-width:{w}px" role="img" aria-labelledby="{slug}-title {slug}-desc">
<title id="{slug}-title">{title}</title>
<desc id="{slug}-desc">{desc}</desc>
<defs><marker id="{slug}-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto"><polygon points="0 0, 8 3, 0 6" class="dg-head"/></marker>{defs}</defs>
{body}
</svg></div>'''

# 1. one player, two folders
L1, L2 = 120, 256; X = [240, 424, 696, 880, 976]
b = t(240, 36, '시간 →', 'dg-m')
b += f'<line x1="{X[0]}" y1="{L1}" x2="{X[4]}" y2="{L1}" class="dg-idle"/><line x1="{X[1]}" y1="{L2}" x2="{X[4]}" y2="{L2}" class="dg-idle"/>'
for x, (a, c) in zip(X[1:4], ((L1, L2), (L2, L1), (L1, L2))): b += f'<line x1="{x}" y1="{a}" x2="{x}" y2="{c}" class="dg-hop"/>'
for (x1, x2, y) in ((X[0], X[1], L1), (X[1], X[2], L2), (X[2], X[3], L1), (X[3], X[4], L2)): b += f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" class="dg-on"/>'
for x in X[1:4]:
    for y in (L1, L2): b += f'<circle cx="{x}" cy="{y}" r="7" class="dg-ring"/>'
b += f'<circle cx="{X[0]}" cy="{L1}" r="7" class="dg-dot"/><circle cx="{X[4]}" cy="{L2}" r="7" class="dg-dot"/>'
b += f'<text x="24" y="{L1 + 4}" class="dg-c dg-cb">profile1</text>' + t(24, L1 + 26, '모드 없이 플레이', 'dg-m', '', 190)
b += f'<text x="24" y="{L2 + 4}" class="dg-c dg-cb">modded/profile1</text>' + t(24, L2 + 26, '모드 켜고 플레이', 'dg-m', '', 190)
for x, lab in ((X[1], '모드를 처음 켬'), (X[2], '모드를 끔'), (X[3], '모드를 다시 켬')): b += t(x, L1 - 50, lab, 'dg-b', 'middle', 176)
b += t(X[1] - 16, L1 - 16, '30승', 'dg-m', 'end', 150) + t(X[2] - 16, L1 - 16, '30승 그대로', 'dg-m', 'end', 150) + t(X[3] - 16, L1 - 16, '34승', 'dg-m', 'end', 150) + t(X[4] + 40, L1 - 16, '34승 그대로', 'dg-m', 'end', 130)
b += t(X[1] + 16, L2 + 30, '복제본, 30승', 'dg-g', '', 150) + t(X[2] - 16, L2 + 30, '41승', 'dg-m', 'end', 100) + t(X[3] - 16, L2 + 30, '41승 그대로', 'dg-m', 'end', 150) + t(X[4] + 40, L2 + 30, '45승', 'dg-m', 'end', 100)
b += '<line x1="24" y1="320" x2="1016" y2="320" class="dg-rule"/>'
b += '<line x1="24" y1="346" x2="56" y2="346" class="dg-on"/>' + t(68, 351, '지금 기록이 쌓이는 폴더', 'dg-m', '', 250)
b += '<line x1="344" y1="346" x2="376" y2="346" class="dg-idle"/>' + t(388, 351, '멈춰 있는 폴더', 'dg-m', '', 220)
b += '<line x1="632" y1="346" x2="664" y2="346" class="dg-hop"/>' + t(676, 351, '모드를 켜거나 꺼서 폴더가 바뀜', 'dg-m', '', 330)
f1 = svg('dg-split', 1040, 372, '한 플레이어가 두 프로필 폴더를 오가는 모습', '플레이어는 한 명이고, 모드를 켜고 끌 때마다 profile1과 modded/profile1 사이를 오가며 그때 쓰는 폴더에만 기록이 쌓인다.', b)

# 2. format 24 and 27, going up
b = zone(40, 24, 320, 232, '정식판이 쓴 파일', 'v0.111, format 24') + zone(520, 24, 400, 232, '베타판이 쓰는 파일', 'v0.115, format 27')
b += '<line x1="320" y1="112" x2="540" y2="112" class="dg-arrow dg-gold" marker-end="url(#dg-up-arrow)"/>'
b += '<rect x="364" y="80" width="152" height="20" rx="2" class="dg-mask"/>' + t(440, 95, '베타판을 켜면 옮김', 'dg-m', 'middle', 148)
b += node(80, 76, 240, 72, '78승 246패', 'dg-focal', 'dg-g', 'total_wins, total_losses')
b += t(200, 182, '캐릭터마다 승패 한 묶음', 'dg-b', 'middle', 290) + t(200, 206, '혼자, 멀티, 모든 모드가 합쳐짐', 'dg-m', 'middle', 290)
b += t(610, 76, '혼자', 'dg-m', 'middle', 130) + t(762, 76, '멀티', 'dg-m', 'middle', 130)
for r, (lab, y) in enumerate((('일반', 88), ('블리츠', 144), ('드레드', 200))):
    b += t(846, y + 30, lab, 'dg-m', '', 64)
    b += node(540, y, 140, 48, '78승 246패' if r == 0 else '0승 0패', 'dg-focal' if r == 0 else 'dg-node', 'dg-g' if r == 0 else 'dg-m') + node(692, y, 140, 48, '0승 0패', 'dg-node', 'dg-m')
f2 = svg('dg-up', 960, 280, '형식 24와 형식 27, 올라갈 때', '정식판 파일은 캐릭터마다 승패를 한 묶음으로 적고 베타판 파일은 여섯 칸으로 나눠 적으며, 올라갈 때 한 묶음이 일반 혼자 칸으로 옮겨진다.', b)

# 3. going down
b = zone(40, 24, 400, 232, '베타판이 쓴 파일', 'v0.115, format 27') + zone(600, 24, 320, 232, '정식판이 다시 쓴 파일', 'v0.111, format 24')
b += '<line x1="440" y1="112" x2="640" y2="112" class="dg-arrow dg-dash" marker-end="url(#dg-down-arrow)"/>'
b += '<line x1="240" y1="256" x2="240" y2="308" class="dg-arrow" marker-end="url(#dg-down-arrow)"/>'
b += '<rect x="452" y="76" width="136" height="20" rx="2" class="dg-mask"/>' + t(520, 91, '옮기는 기능 없음', 'dg-m', 'middle', 132)
b += '<g class="dg-x"><line x1="512" y1="104" x2="528" y2="120"/><line x1="528" y1="104" x2="512" y2="120"/></g>'
b += t(202, 76, '혼자', 'dg-m', 'middle', 130) + t(354, 76, '멀티', 'dg-m', 'middle', 130)
for r, (lab, a, c) in enumerate((('일반', '70승 200패', '12승 35패'), ('블리츠', '6승 14패', '0승 0패'), ('드레드', '4승 10패', '0승 0패'))):
    y = 88 + 56 * r
    b += t(60, y + 30, lab, 'dg-m', '', 64) + node(132, y, 140, 48, a) + node(284, y, 140, 48, c)
b += node(640, 76, 240, 72, '0승 0패', 'dg-focal', 'dg-g', 'total_wins, total_losses')
b += t(760, 182, '받은 값이 없어 0으로 채움', 'dg-m', 'middle', 290)
b += node(100, 308, 280, 48, '여섯 칸은 저장할 때 빠짐', 'dg-node dg-dashed')
f3 = svg('dg-down', 960, 376, '내려갈 때 승패가 0이 되는 과정', '베타판 파일의 여섯 칸은 정식판이 모르는 칸이라 저장할 때 빠지고, 정식판의 승패 자리는 받은 값이 없어 0승 0패가 된다.', b)

# 4. there and back: files are file icons, launches are the game picture
C = [96, 288, 480, 672, 864]
steps = [('file', '베타판 파일', '92승 259패', 0), ('game', '정식판 실행', '여섯 칸을 버리고 저장', 0), ('file', '정식판 파일', '0승 0패', 1), ('game', '베타판 실행', '0승 0패를 그대로 변환', 0), ('file', '베타판 파일', '0승 0패', 1)]
b = ''
for i in range(4): b += f'<line x1="{C[i] + 52}" y1="72" x2="{C[i + 1] - 52}" y2="72" class="dg-arrow" marker-end="url(#dg-trip-arrow)"/>'
for i, (kind, name, sub, foc) in enumerate(steps):
    x = C[i]
    if kind == 'file':
        b += f'<path d="M{x - 30},28 h40 l20,20 v72 h-60 z" class="{"dg-focal" if foc else "dg-file"}"/><path d="M{x + 10},28 v20 h20" class="dg-fold{" dg-goldline" if foc else ""}"/>'
        b += f'<line x1="{x - 18}" y1="68" x2="{x + 18}" y2="68" class="dg-fline"/><line x1="{x - 18}" y1="82" x2="{x + 18}" y2="82" class="dg-fline"/><line x1="{x - 18}" y1="96" x2="{x + 6}" y2="96" class="dg-fline"/>'
    else:
        b += f'<image href="img/spire.webp" x="{x - 40}" y="32" width="80" height="80" preserveAspectRatio="xMidYMid slice" clip-path="url(#dg-trip-clip{i})"/><rect x="{x - 40}" y="32" width="80" height="80" rx="16" class="dg-gameframe"/>'
    b += t(x, 150, name, 'dg-b', 'middle', 180) + t(x, 174, sub, 'dg-g' if foc else 'dg-m', 'middle', 184)
clips = ''.join(f'<clipPath id="dg-trip-clip{i}"><rect x="{C[i] - 40}" y="32" width="80" height="80" rx="16"/></clipPath>' for i in (1, 3))
f4 = svg('dg-trip', 960, 196, '버전을 내렸다 올렸을 때의 순서', '베타판 파일을 정식판이 읽어 0승 0패로 다시 저장하고, 베타판을 다시 켜면 그 0승 0패를 그대로 변환해 기록이 돌아오지 않는다.', b, clips)

# 5. the same round trip with the mod installed
b = ''
for i in range(4): b += f'<line x1="{C[i] + 52}" y1="72" x2="{C[i + 1] - 52}" y2="72" class="dg-arrow" marker-end="url(#dg-mod-arrow)"/>'
b += '<path d="M288,192 V248 H338" class="dg-arrow dg-dash" marker-end="url(#dg-mod-arrow)"/><path d="M620,248 H672 V194" class="dg-arrow dg-dash" marker-end="url(#dg-mod-arrow)"/>'
for i, (kind, name, sub, foc) in enumerate([('file', '베타판 파일', '92승 259패', 0), ('game', '정식판 실행', '모드가 먼저 형식을 바꿈', 0), ('file', '정식판 파일', '92승 259패', 1), ('game', '베타판 실행', '모드가 보관본을 되돌림', 0), ('file', '베타판 파일', '92승 259패', 1)]):
    x = C[i]
    if kind == 'file':
        b += f'<path d="M{x - 30},28 h40 l20,20 v72 h-60 z" class="{"dg-focal" if foc else "dg-file"}"/><path d="M{x + 10},28 v20 h20" class="dg-fold{" dg-goldline" if foc else ""}"/>'
        b += f'<line x1="{x - 18}" y1="68" x2="{x + 18}" y2="68" class="dg-fline"/><line x1="{x - 18}" y1="82" x2="{x + 18}" y2="82" class="dg-fline"/><line x1="{x - 18}" y1="96" x2="{x + 6}" y2="96" class="dg-fline"/>'
    else:
        b += f'<image href="img/spire.webp" x="{x - 40}" y="32" width="80" height="80" preserveAspectRatio="xMidYMid slice" clip-path="url(#dg-mod-clip{i})"/><rect x="{x - 40}" y="32" width="80" height="80" rx="16" class="dg-gameframe"/>'
    b += t(x, 150, name, 'dg-b', 'middle', 180) + t(x, 174, sub, 'dg-g' if foc else 'dg-m', 'middle', 184)
b += node(340, 224, 280, 48, '모드 보관함, 베타판 원본', 'dg-node dg-dashed')
b += t(276, 228, '원본을 보관', 'dg-m', 'end', 190) + t(684, 228, '나머지 칸을 되돌림', 'dg-m', '', 220)
f5 = svg('dg-mod', 960, 296, '모드가 있을 때 버전을 내렸다 올리는 순서', '정식판이 파일을 읽기 전에 모드가 베타판 원본을 보관하고 형식을 바꿔 승패가 유지되며, 베타판으로 돌아오면 보관한 칸을 되돌린다.', b, clips.replace('dg-trip-clip', 'dg-mod-clip'))

MOD = 'https://steamcommunity.com/sharedfiles/filedetails/?id=3860541919'
def trio(cur):
    a = lambda v, name: f'<a href="#{v}"' + (' aria-current="page"' if v == cur else '') + f'>{name}</a>'
    return '<nav class="trio" aria-label="복구원리">' + a('why', '사라지는 원인') + a('how', '사이트 복구 원리') + a('mod', '모드 원리') + '</nav>'
def fileicon(x, y, foc=False, cls=None):
    o = f'<path d="M{x - 30},{y} h40 l20,20 v72 h-60 z" class="{cls or ("dg-focal" if foc else "dg-file")}"/><path d="M{x + 10},{y} v20 h20" class="dg-fold{" dg-goldline" if foc else ""}"/>'
    return o + ''.join(f'<line x1="{x - 18}" y1="{y + dy}" x2="{x + w}" y2="{y + dy}" class="dg-fline"/>' for dy, w in ((40, 18), (54, 18), (68, 6)))
# 6. where the records are looked for
S = [144, 368, 592, 816]
b = ''
for x in S: b += f'<line x1="{x}" y1="184" x2="{x}" y2="212" class="dg-arrow"/>'
b += f'<line x1="{S[0]}" y1="212" x2="{S[3]}" y2="212" class="dg-arrow"/><line x1="480" y1="212" x2="480" y2="244" class="dg-arrow" marker-end="url(#dg-src-arrow)"/>'
b += fileicon(S[0], 20)
b += f'<path d="M{S[1] - 28},104 a20,20 0 0 1 4,-39 a26,26 0 0 1 49,-5 a22,22 0 0 1 3,44 z" class="dg-file"/>'
b += f'<path d="M{S[2] - 18},12 h40 l20,20 v72 h-60 z" class="dg-file"/>' + fileicon(S[2] - 8, 24, cls='dg-file dg-solid')
b += f'<path d="M{S[3] - 36},36 h26 l8,10 h38 v58 h-72 z" class="dg-file"/><line x1="{S[3] - 36}" y1="58" x2="{S[3] + 36}" y2="58" class="dg-fold"/>'
for x, (name, sub) in zip(S, (('게임 저장 폴더', '진행도 파일과 그 백업'), ('Steam 클라우드 폴더', '남아 있는 사본'), ('판 기록 파일', '판마다 한 개씩'), ('백업 폴더', '따로 복사해 둔 것'))):
    b += t(x, 142, name, 'dg-b', 'middle', 210) + t(x, 166, sub, 'dg-m', 'middle', 210)
b += node(340, 244, 280, 48, '모두 읽어서 비교', 'dg-focal', 'dg-g')
f6 = svg('dg-src', 960, 304, '기록을 찾는 네 곳', '게임 저장 폴더의 진행도 파일과 백업, Steam 클라우드 폴더의 사본, 판 기록 파일, 따로 복사해 둔 백업 폴더를 모두 읽어서 비교한다.', b)

# 7. how one character's record is put back together (an example)
b = '<rect x="24" y="12" width="456" height="212" rx="8" class="dg-zone"/>' + t(44, 40, '찾은 저장 파일', 'dg-b', '', 300)
b += '<line x1="492" y1="104" x2="584" y2="104" class="dg-arrow dg-gold" marker-end="url(#dg-weave-arrow)"/><line x1="696" y1="104" x2="808" y2="104" class="dg-arrow dg-gold" marker-end="url(#dg-weave-arrow)"/>'
for x, name, sub, foc in ((104, '지금 파일', '0승 0패', 0), (256, '클라우드 사본', '41승 120패', 0), (408, '백업 파일', '78승 246패', 1)):
    b += fileicon(x, 56, foc) + t(x, 178, name, 'dg-b', 'middle', 144) + t(x, 202, sub, 'dg-g' if foc else 'dg-m', 'middle', 144)
b += f'<path d="M622,48 h40 l20,20 v72 h-60 z" class="dg-file"/>' + fileicon(632, 60, cls='dg-file dg-solid')
b += t(640, 178, '그 뒤에 한 판', 'dg-b', 'middle', 200) + t(640, 202, '판 기록 27개, 14승 13패', 'dg-m', 'middle', 200)
b += fileicon(856, 56, True) + t(856, 178, '복구한 파일', 'dg-b', 'middle', 180) + t(856, 202, '92승 259패', 'dg-g', 'middle', 180)
b += t(538, 86, '가장 많은 파일', 'dg-m', 'middle', 92) + t(752, 86, '중복 제거 후 더함', 'dg-m', 'middle', 108)
f7 = svg('dg-weave', 960, 236, '한 캐릭터의 기록을 다시 맞추는 예', '찾은 저장 파일 가운데 기록이 가장 많이 남은 78승 246패 파일을 고르고, 그 뒤에 한 판 27개를 판 기록으로 더해 92승 259패로 복구한다.', b)

howview = f'''<section id="view-how" class="doc wide" hidden>
<a class="back" href="#home">← 처음으로</a>
{trio('how')}
<h2 tabindex="-1">사이트의 복구 원리</h2>
<p class="sub">사라진 기록을 어디서 찾아, 어떻게 다시 맞추는지 설명합니다.</p>
<h3>어디서 찾나요</h3>
{f6}
<p class="dg-p">승패가 0이 된 뒤에도 예전 기록은 컴퓨터 여러 곳에 남아 있습니다. 복구 도구는 네 곳을 모두 읽습니다. 파일은 이 컴퓨터 안에서만 읽고 어디로도 보내지 않습니다.</p>
<h3>어떻게 맞추나요</h3>
{f7}
<p class="dg-p">캐릭터마다 기록이 가장 많이 남은 파일을 고르고, 그 파일 이후에 한 판은 판 기록으로 더합니다. 여러 곳에서 같은 파일이나 같은 판 기록이 나오면 중복을 제거해 한 번만 셉니다.</p>
<h3>세부 규칙</h3>
<ul>
  <li>내용이 같은 파일은 하나로 묶고, 오래된 것부터 차례로 겹칩니다. 숫자는 큰 쪽을, 목록은 합친 것을 남깁니다.</li>
  <li>남은 파일의 기록이 판 기록을 합친 것의 절반도 안 되면, 판 기록만으로 처음부터 다시 셉니다.</li>
  <li>판을 셀 때는 게임과 같은 규칙을 씁니다. 일일 도전과 사용자 지정 게임은 세지 않습니다.</li>
  <li>옛 형식의 파일은 게임이 쓰는 변환 순서 그대로 새 형식으로 올립니다.</li>
</ul>
<h3>안전장치</h3>
<ul>
  <li>바꾸기 전 파일을 <code>문서\\슬더스2 복구 백업</code> 폴더에 먼저 복사합니다.</li>
  <li>도구가 모르는 새 게임 버전의 파일을 만나면 건드리지 않고 멈춥니다.</li>
  <li>바꿀 것이 없으면 아무것도 쓰지 않습니다.</li>
</ul>
<p><a class="btn ghostbtn" href="#home">복구하러 가기</a></p>
</section>

'''
modview = f'''<section id="view-mod" class="doc wide" hidden>
<a class="back" href="#home">← 처음으로</a>
{trio('mod')}
<h2 tabindex="-1">모드 원리</h2>
<p class="sub">버전 지킴이 모드가 버전을 오갈 때 승패 기록을 지키는 방법입니다.</p>
<h3>게임이 파일을 읽기 전에 먼저 움직입니다</h3>
{f5}
<p class="dg-p">모드는 게임이 저장 파일을 읽기 직전에 모든 프로필의 파일 형식을 확인합니다. 파일이 지금 켠 게임보다 새 형식이면 원본을 보관하고, 게임이 읽을 수 있는 형식으로 바꿔 둡니다. 그래서 정식판이 여섯 칸을 버려도 승패가 0이 되지 않습니다.</p>
<h3>모드가 하는 일</h3>
<ul>
  <li>베타판 파일로 정식판을 켜면, 원본을 보관한 뒤 일반 혼자 칸의 승패를 정식판 형식으로 옮겨 적습니다.</li>
  <li>베타판으로 돌아오면, 보관해 둔 멀티, 블리츠, 드레드 칸을 되돌리고 정식판에서 한 판을 더합니다.</li>
  <li>승패가 줄어든 파일을 만나면, 보관해 둔 기록과 합쳐 되돌립니다.</li>
</ul>
<h3>안전장치</h3>
<ul>
  <li>파일을 바꾸기 전에 원래 파일을 따로 남깁니다. 최근 20개까지 보관합니다.</li>
  <li>보관본은 <code>SlayTheSpire2\\VersionSaveKeeper</code> 폴더에 프로필별로 둡니다.</li>
  <li>플레이 시간이 보관본보다 적은 파일은 옛 사본으로 보고 건드리지 않습니다.</li>
  <li>모드가 모르는 새 형식은 보관만 하고 바꾸지 않습니다.</li>
</ul>
<h3>모드가 못 하는 일</h3>
<ul>
  <li>모드를 넣기 전에 이미 사라진 기록은 되살리지 못합니다. 먼저 <a href="#home">이 사이트에서 복구</a>한 뒤 쓰세요.</li>
  <li>정식판에는 칸이 하나뿐이라, 정식판에서 한 멀티 판은 베타판으로 돌아와도 일반 혼자 칸에 더해집니다.</li>
</ul>
<p><a class="btn ghostbtn" href="{MOD}" target="_blank" rel="noopener">버전 지킴이 모드 보기 (Steam 창작마당)</a></p>
</section>

'''
view = f'''<section id="view-why" class="doc wide" hidden>
<a class="back" href="#home">← 처음으로</a>
{trio('why')}
<h2 tabindex="-1">기록이 사라지는 원인</h2>
<p class="sub">모드와 게임 버전에 따라 프로필이 어디에, 어떤 모양으로 저장되는지 그림으로 설명합니다.</p>
<h3>모드를 처음 켜면 프로필이 둘로 나뉩니다</h3>
{f1}
<p class="dg-p">게임은 실행할 때마다 폴더 하나만 읽고 씁니다. 모드가 하나라도 켜져 있으면 <code>modded/profile1</code>, 아니면 <code>profile1</code>입니다. 플레이어는 한 명이지만 기록은 그때 쓰는 폴더에만 쌓입니다. 복제는 처음 한 번뿐이라, 한쪽에서 한 판은 다른 쪽에 반영되지 않습니다.</p>
<p class="dg-p small">프로필 2번과 3번도 같은 구조입니다.</p>
<h3>모드를 켰더니 전부 초기화됐다면</h3>
<p class="dg-p">게임은 모드를 처음 켜는 실행에서 한 번만 일반 프로필을 모드 프로필로 복사합니다. 이 복사가 빠지면 모드 프로필이 빈 상태로 시작해서 플레이 시간, 도감, 해금까지 모두 없어진 것처럼 보입니다. 일반 프로필은 지워지지 않고 <code>profile1</code> 폴더에 그대로 남아 있습니다.</p>
<p class="dg-p">복사가 빠지는 경우는 이렇습니다.</p>
<ul>
  <li><code>modded</code> 폴더가 이미 있을 때. 폴더가 비어 있어도 복사하지 않습니다.</li>
  <li>새 컴퓨터나 재설치 직후처럼 일반 프로필이 아직 이 컴퓨터에 없을 때. 복사가 Steam 클라우드에서 받아 오는 것보다 먼저 일어납니다.</li>
  <li>모드를 설치만 하고 켜지 않은 채 게임을 실행한 적이 있을 때. 그 뒤에 모드를 켜도 복사하지 않습니다.</li>
</ul>
<p class="dg-p">승패와 연승만 0이고 나머지는 그대로라면 이 경우가 아니고, 아래에서 설명하는 버전 문제입니다.</p>
<p class="dg-p small">게임 코드(v0.115)를 읽어 확인한 내용입니다.</p>
<h3>버전마다 파일 안의 모양이 다릅니다</h3>
{f2}
<p class="dg-p">정식판은 캐릭터마다 승패를 한 묶음으로 적습니다. 베타판은 같은 기록을 일반, 블리츠, 드레드와 혼자, 멀티로 나눠 여섯 칸에 적습니다. 정식판에서 베타판으로 올라가면 게임이 한 묶음을 일반 혼자 칸으로 옮겨 주기 때문에 잃는 기록이 없습니다.</p>
<h3>버전을 내리면 승패가 0이 됩니다</h3>
{f3}
<p class="dg-p">정식판에는 여섯 칸을 한 묶음으로 되돌리는 기능이 없습니다. 정식판은 모르는 칸을 버리고, 비어 있는 한 묶음 자리를 0으로 채워 다시 저장합니다. 판을 하지 않고 정식판을 한 번 켜기만 해도 일어납니다.</p>
<h3>베타판으로 돌아와도 기록은 돌아오지 않습니다</h3>
{f4}
<p class="dg-p">베타판은 0승 0패가 된 파일을 다시 올려 변환합니다. 사라진 승패는 판 기록 파일을 다시 세어야 되살릴 수 있고, 이 사이트의 복구가 그 일을 합니다.</p>
<h3>항목별로 보면</h3>
<div class="scroll"><table class="dg-table">
<thead><tr><th>항목</th><th>올라갈 때 (정식판에서 베타판)</th><th>내려갈 때 (베타판에서 정식판)</th></tr></thead>
<tbody>
<tr><td>승, 패, 연승, 최단 승리 시간, 배지</td><td><span class="pill mint">유지</span> 일반 혼자 칸으로 옮겨짐</td><td><span class="pill orange">0이 됨</span> 옮기는 기능이 없음</td></tr>
<tr><td>멀티, 블리츠, 드레드로 쌓은 승패</td><td>정식판 파일에는 구분이 없어 일반 혼자 칸에 섞여 들어감</td><td><span class="pill orange">버려짐</span> 정식판이 모르는 칸</td></tr>
<tr><td>최고 승리 승천</td><td>최고 승천 값으로 추정해 새로 채움</td><td><span class="pill orange">버려짐</span> 정식판에 없는 칸</td></tr>
<tr><td>해금, 도감, 카드와 전투 통계, 플레이 시간</td><td><span class="pill mint">유지</span></td><td><span class="pill mint">유지</span></td></tr>
<tr><td>판 기록 파일</td><td><span class="pill mint">그대로</span></td><td><span class="pill mint">그대로</span></td></tr>
</tbody></table></div>
<p class="dg-p">사라진 기록을 되찾는 방법은 <a href="#how">사이트 복구 원리</a>에, 다시 사라지지 않게 하는 방법은 <a href="#mod">모드 원리</a>에 있습니다.</p>
</section>

'''
css = '''  /* save view: diagrams */
  .wide .dg-p,.wide .sub,.wide>ul{max-width:var(--read)}
  .trio{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 16px}
  .trio a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:2px solid var(--line);border-radius:999px;color:var(--cream);font-weight:700;text-decoration:none}
  .trio a:hover{border-color:var(--cream)} .trio a[aria-current=page]{border-color:var(--gold);color:var(--gold)}
  .dg{margin:14px 0 6px;padding:0}
  .dg svg{display:block;width:100%;height:auto}
  .dg-t{font:400 14px var(--sans);fill:var(--text)} .dg-b{font-weight:700} .dg-m{fill:var(--dim)} .dg-g{fill:var(--gold);font-weight:700}
  .dg-c{font:12px Consolas,monospace;fill:var(--dim)} .dg-cb{font-size:14px;font-weight:700;fill:var(--text)}
  .dg-mask{fill:var(--bg)} .dg-zone{fill:var(--panel);stroke:var(--line)} .dg-node,.dg-file{fill:var(--panel-2);stroke:var(--dim);stroke-opacity:.6}
  .dg-focal{fill:#2a2a1c;stroke:var(--gold)} .dg-solid{fill:var(--panel-2);stroke-opacity:1} .dg-dashed{stroke-dasharray:4 3}
  .dg-idle{stroke:var(--dim);stroke-width:1.5;opacity:.55} .dg-on{stroke:var(--gold);stroke-width:5;stroke-linecap:round} .dg-hop{stroke:var(--gold);stroke-width:2;stroke-dasharray:5 4}
  .dg-ring{fill:var(--bg);stroke:var(--gold);stroke-width:2} .dg-dot{fill:var(--gold)} .dg-rule{stroke:var(--line)}
  .dg-arrow{stroke:var(--dim);stroke-width:1.5;fill:none} .dg-arrow.dg-gold{stroke:var(--gold)} .dg-arrow.dg-dash{stroke-dasharray:5 4} .dg-head{fill:var(--dim)}
  .dg-x line{stroke:var(--text);stroke-width:2;stroke-linecap:round}
  .dg-fold{fill:none;stroke:var(--dim);stroke-opacity:.6} .dg-fold.dg-goldline{stroke:var(--gold);stroke-opacity:1} .dg-fline{stroke:var(--dim);stroke-width:2;opacity:.45;stroke-linecap:round}
  .dg-gameframe{fill:none;stroke:var(--cream);stroke-width:2}
  table.dg-table{border-collapse:collapse;border-spacing:0;min-width:640px;max-width:920px}
  .dg-table th,.dg-table td{padding:12px 14px;height:auto;border-bottom:1px solid var(--line);vertical-align:top;white-space:normal;text-align:left}
  .dg-table td:first-child{font-weight:700}
'''
s = io.open(f, encoding='utf-8').read()
s = re.sub(r'<section id="view-(save|why|how|mod)".*?</section>\n+', '', s, flags=re.S)
s = re.sub(r'  /\* save view: diagrams \*/.*?(?=  @media \(max-width:760px\)\{\n)', '', s, count=1, flags=re.S)
i = s.index('<section id="view-source"'); s = s[:i] + view + howview + modview + s[i:]
i = s.index('  @media (max-width:760px){\n    header .in'); s = s[:i] + css + s[i:]
io.open(f, 'w', encoding='utf-8', newline='\n').write(s)
print('written', view.count('·'))
