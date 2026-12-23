// Private drop box for Slay the Spire 2 profile folders.
// The page packs the chosen folder in the browser (one gzip blob) and posts it here; it is kept in KV.
// How long things stay before the store removes them by itself, in seconds.
const KEEP_UPLOAD = 7 * 86400;   // received save folders, the answers sent with them, and the claim on a code
const KEEP_MSG = 30 * 86400;     // messages from the contact page
const KEEP_REPAIR = 86400;       // a repaired file waiting to be downloaded
const MAX_BYTES = 24 * 1024 * 1024; // KV value limit is 25 MiB

const PAGE = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>슬더스2 프로필 보내기</title>
<style>
  @font-face{font-family:"HS Hyosung";font-weight:300;font-display:swap;src:local("HSHyosung-Light"),url("/font/HSHyosung-Light.woff2") format("woff2")}
  @font-face{font-family:"HS Hyosung";font-weight:700;font-display:swap;src:local("HSHyosung-Bold"),url("/font/HSHyosung-Bold.woff2") format("woff2")}
  :root{color-scheme:dark}
  body{margin:0;background:#14171c;color:#e9e3d2;font:300 16px/1.65 "HS Hyosung","Malgun Gothic",system-ui,sans-serif}
  h1,b,strong,#go{font-weight:700}
  main{max-width:640px;margin:0 auto;padding:32px 20px 60px}
  h1{font-size:22px;color:#e0b85a;margin:0 0 6px}
  .sub{color:#a9a393;margin:0 0 22px}
  ol{padding-left:22px} li{margin:8px 0}
  code{background:#232830;border:1px solid #39404b;border-radius:5px;padding:2px 7px;font:14px Consolas,monospace;color:#f3e6bf;user-select:all}
  button{font:inherit;cursor:pointer;border-radius:8px;border:1px solid #e0b85a;background:#e0b85a;color:#1a1405;font-weight:700;padding:13px 20px;width:100%;margin-top:8px}
  button.ghost{background:transparent;color:#e0b85a;font-weight:300;padding:8px 12px;width:auto;margin:0 0 0 6px}
  button:disabled{opacity:.45;cursor:default}
  input[type=text]{font:inherit;width:100%;box-sizing:border-box;background:#1c2027;border:1px solid #39404b;border-radius:8px;color:inherit;padding:10px 12px}
  .box{background:#1a1e25;border:1px solid #2f3540;border-radius:10px;padding:16px 18px;margin:16px 0}
  .warn{border-color:#8a4b3c;background:#2a1b18}
  .fill p{margin:10px 0;line-height:2.1}
  select,.fill input[type=text]{font:inherit;background:#1c2027;border:0;border-bottom:2px solid #e0b85a;border-radius:4px 4px 0 0;color:#f3e6bf;padding:3px 8px;margin:0 2px;box-sizing:border-box}
  .log{white-space:pre-wrap;color:#a9a393;font-size:14px;min-height:22px;margin-top:12px}
  #log{white-space:pre-wrap;color:#a9a393;font-size:14px;min-height:22px;margin-top:12px}
  #done{display:none;border-color:#4f8a56;background:#17261a}
  #done b{font-size:20px;color:#8fe39a;letter-spacing:1px}
  progress{width:100%;height:10px;margin-top:10px;display:none}
  small{color:#8b8678}
  a.dl{text-decoration:none;display:block}
  button.choose{text-align:center}
  #done b#code{font-size:34px;letter-spacing:4px}
  .keep{margin-top:10px;padding:10px 12px;border:1px solid #e0b85a;border-radius:8px;color:#f3e6bf}
  #hint{display:block;margin-top:8px}
  button.pick{background:#232830;color:#e9e3d2;border-color:#e0b85a;font-weight:300;text-align:left;margin:10px 0 0}
  button.pick b{color:#e0b85a} button.pick span{font-size:14px;color:#a9a393}
  form button{margin-top:12px}
  input[type=email],textarea{font:inherit;width:100%;box-sizing:border-box;background:#1c2027;border:1px solid #39404b;border-radius:8px;color:inherit;padding:10px 12px;margin-top:8px}
  textarea{min-height:96px;resize:vertical}
  .tick{display:block;margin-top:8px;color:#a9a393} .tick input{margin-right:6px}
</style></head><body><main>
<h1>슬더스2 프로필 보내기</h1>
<p class="sub">기록이 사라진 프로필을 살릴 수 있는지 확인하기 위한 페이지입니다.</p>

<div class="box warn"><b>먼저 게임을 꺼 주세요.</b> 보내기 전까지 게임을 다시 켜지 마세요. 켤 때마다 남아 있는 백업이 덮어쓰일 수 있습니다.</div>

<div class="box">
<b>1. 게임 저장 폴더 보내기</b>
<ol>
  <li>아래 경로를 복사합니다. <code id="p1">%APPDATA%\\SlayTheSpire2</code><button class="ghost" data-copy="p1">복사</button></li>
  <li>아래 버튼을 누르면 폴더 선택 창이 뜹니다. 창 맨 위 주소 칸에 붙여 넣고 Enter를 누른 뒤 <b>폴더 선택</b>(또는 업로드)을 누릅니다.</li>
  <li>브라우저가 "파일 N개를 업로드할까요?"라고 물으면 <b>업로드</b>를 누릅니다. (폴더를 고르는 단계이고, 아직 전송되지 않습니다.)</li>
</ol>
<button class="choose pick" data-slot="0">저장 폴더 고르기</button>
<div class="log" id="log0"></div>
</div>

<div class="box">
<b>2. Steam 클라우드 폴더 보내기</b>
<p style="margin:8px 0 0">덮어쓰이지 않은 예전 기록이 여기에 남아 있는 경우가 많습니다. 같은 방법으로 한 번 더 보내 주세요.</p>
<ol>
  <li>경로: <code id="p2">C:\\Program Files (x86)\\Steam\\userdata</code><button class="ghost" data-copy="p2">복사</button><br><small>Steam을 다른 곳에 설치했다면 그 위치의 userdata 폴더입니다.</small></li>
</ol>
<button class="choose pick" data-slot="1">Steam 폴더 고르기</button>
<div class="log" id="log1"></div>
</div>

<div class="box">
<b>3. 모드 폴더 보내기</b> <small>(모드를 직접 넣어 쓰는 경우)</small>
<p style="margin:8px 0 0">어떤 모드를 쓰는지 확인하는 용도입니다. 모드 설명 파일(작은 글자 파일)만 전송되고, 모드 프로그램 자체는 보내지 않습니다.</p>
<ol>
  <li>Steam 라이브러리에서 Slay the Spire 2 오른쪽 클릭 → <b>관리</b> → <b>로컬 파일 보기</b>를 누르면 게임 폴더가 열립니다.</li>
  <li>그 안의 <code>mods</code> 폴더를 아래 버튼으로 골라 보냅니다. <code>mods</code> 폴더가 없으면 이 단계는 건너뛰세요.</li>
</ol>
<button class="choose pick" data-slot="2">모드 폴더 고르기</button>
<div class="log" id="log2"></div>
</div>

<div class="box">
<b>4. 보내기</b>
<p style="margin:8px 0 0">위에서 폴더를 다 고른 뒤 아래 버튼을 누르면 한 번에 전송됩니다.</p>
<label for="f_code" style="display:block;margin-top:12px"><b>복구 코드 정하기</b> (숫자 6자리)</label>
<input type="text" id="f_code" maxlength="6" inputmode="numeric" pattern="[0-9]{6}" autocomplete="off" placeholder="예: 482913"
  style="text-align:center;letter-spacing:4px;font-weight:700;font-size:20px">
<small>직접 정한 이 숫자로 나중에 복구 파일을 내려받습니다. 생일이나 123456처럼 남이 맞히기 쉬운 숫자는 피해 주세요.</small>
<input type="text" id="f_nick" maxlength="30" placeholder="닉네임 (누구 것인지 구분용, 선택)" style="margin-top:12px">
<input type="email" id="f_mail" maxlength="100" autocomplete="email" placeholder="연락받으실 이메일 (특이사항 발생 시 문의용, 선택)">
<label for="f_tell" class="tick"><input type="checkbox" id="f_tell"> 복구가 끝나면 이 이메일로 알림 받기</label>
<label for="f_sym" style="display:block;margin-top:12px"><b>증상 설명</b> (선택)</label>
<textarea id="f_sym" maxlength="1000" placeholder="언제부터, 무엇을 한 뒤에, 무엇이 안 보이는지 적어 주세요. 예: 어제 베타에서 정식 버전으로 바꾼 뒤 승패 기록이 0으로 나옵니다."></textarea>
<div id="ts" style="margin-top:10px"></div>
<button id="send" disabled>보내기</button>
<small id="hint"></small>
<progress id="bar" max="1" value="0"></progress>
<div id="log"></div>
</div>

<div class="box">
<b>이미 보내셨나요?</b>
<p style="margin:8px 0 0">복구가 끝났다는 답을 받았다면, 보낼 때 정한 복구 코드로 고친 파일을 내려받습니다.</p>
<a href="/r" style="text-decoration:none"><button type="button" class="pick">복구 파일 내려받기</button></a>
</div>

<div class="box" id="done">전송 완료. 내 복구 코드<br><b id="code"></b><button class="ghost" id="copycode">복사</button>
<div class="keep"><b>이 코드를 잊지 마세요.</b> 글이나 쪽지로 이 코드를 알려 주세요. 보낸 파일은 7일 뒤 자동으로 삭제됩니다. 복구가 끝나면 <a id="rlink" href="/r" style="color:inherit">복구 파일 받기</a> 페이지에서 같은 코드로 내려받습니다. 복구 파일은 준비된 때부터 24시간 동안만 받을 수 있습니다.</div></div>

<div class="box"><small>
<b>무엇이 전송되나요?</b> 보내기를 누르기 전에는 아무것도 전송되지 않습니다. 고른 폴더 안의 슬더스2 저장 파일(진행도, 판별 기록, 설정)과 게임 로그, 모드 설명 파일만 전송됩니다. 다른 게임의 파일과 스크린샷은 보내지 않습니다. 폴더 이름에는 Steam 계정 번호(숫자)가, 로그에는 Windows 사용자 이름이 들어 있을 수 있습니다. 비밀번호나 결제 정보는 이 폴더들에 없습니다. 이메일과 증상 설명은 적은 경우에만 함께 전송됩니다.<br>
<b>어떻게 쓰이나요?</b> 관리자만 내려받을 수 있고, 복구에 씁니다. 이메일은 문의와 완료 알림에만 쓰고, 보낸 때부터 7일 뒤 삭제됩니다. 복구가 확인되면 Steam 계정 번호처럼 누구인지 알 수 있는 정보를 지운 사본만 남기고 삭제하며, 남긴 사본은 도구의 버그를 고칠 때 참고할 수 있습니다. 다른 폴더를 잘못 골랐다면 전송 전에 창을 닫으면 됩니다.
</small></div>

<input type="file" id="pick0" webkitdirectory multiple hidden>
<input type="file" id="pick1" webkitdirectory multiple hidden>
<input type="file" id="pick2" webkitdirectory multiple hidden>
<script>
const KEY = new URLSearchParams(location.search).get('k') || '';
const $ = id => document.getElementById(id);
const LABEL = ['저장 폴더', 'Steam 폴더', '모드 폴더'];
const picked = [null, null, null];
let group = '', busy = false, human = '', pass = '';
const SITEKEY = '__SITEKEY__';
const OWN = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const codeOk = () => /^[0-9]{6}$/.test($('f_code').value);
document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
  try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); b.textContent = '복사됨'; } catch { b.textContent = '직접 복사해 주세요'; }
});
// The mods folder contributes its small description files only (two levels deep), never the mods themselves.
const keep = (slot, all) => slot === 2
  ? all.filter(f => f.size <= 200 * 1024 && /\\.(json|cfg|txt)$/i.test(f.name) && /^mods\\//i.test(f.webkitRelativePath)
      && f.webkitRelativePath.split('/').length <= 3)
  : all.filter(f => f.size <= 8 * 1024 * 1024 && !/\\.(exe|dll|tmp|jpg|jpeg|png|mcr)$/i.test(f.name)
      && !/shader_cache/i.test(f.webkitRelativePath) && (/SlayTheSpire2|2868840/i.test(f.webkitRelativePath)));
function refresh() {
  const n = picked.filter(Boolean).length;
  $('send').disabled = busy || n === 0 || !codeOk() || (SITEKEY && !human && !pass);
  $('send').textContent = n ? '고른 폴더 ' + n + '개 보내기' : '보내기 (먼저 위에서 폴더를 골라 주세요)';
  $('hint').textContent = n && !codeOk() ? '복구 코드를 숫자 6자리로 정해 주세요.' : n && SITEKEY && !human && !pass ? '사람인지 확인하는 중입니다. 위에 확인 칸이 보이면 눌러 주세요.' : picked[0] && picked[1] ? '' : (picked[0] || picked[1] ? (picked[0] ? '2번 Steam 폴더도 고르면 복구 가능성이 높아집니다.' : '1번 저장 폴더도 골라 주세요.') : '');
}
document.querySelectorAll('button.choose').forEach(b => {
  const slot = Number(b.dataset.slot);
  b.onclick = () => { if (!busy) $('pick' + slot).click(); };
  $('pick' + slot).onchange = e => {
    const all = [...e.target.files];
    if (!all.length) return;
    const files = keep(slot, all);
    const total = files.reduce((s, f) => s + f.size, 0);
    const log = t => { $('log' + slot).textContent = t; };
    if (!files.length) { picked[slot] = null; b.textContent = LABEL[slot] + ' 고르기'; log(slot === 2 ? '이 폴더에서 모드 설명 파일을 찾지 못했습니다. mods 폴더를 골랐는지 확인해 주세요.' : '이 폴더에서 슬더스2 저장 파일을 찾지 못했습니다. 위에 적힌 폴더를 골랐는지 확인해 주세요.'); }
    else if (total > 200 * 1024 * 1024) { picked[slot] = null; log('파일이 너무 많습니다 (' + (total / 1048576).toFixed(0) + 'MB). 위에 적힌 폴더만 골라 주세요.'); }
    else { picked[slot] = files; b.textContent = '✓ ' + LABEL[slot] + ' 골랐습니다 (다시 고르기)'; log('파일 ' + files.length + '개, ' + (total / 1048576).toFixed(1) + 'MB. 아직 전송되지 않았습니다.'); }
    refresh();
  };
});
async function sendSlot(slot, files, onProgress) {
  const enc = new TextEncoder();
  const total = files.reduce((s, f) => s + f.size, 0);
  // Batches of at most ~45MB raw keep each compressed upload well under the server limit.
  const batches = [[]]; let acc = 0;
  for (const f of files) {
    if (acc + f.size > 45 * 1024 * 1024 && batches[batches.length - 1].length) { batches.push([]); acc = 0; }
    batches[batches.length - 1].push(f); acc += f.size;
  }
  let done = 0;
  for (let bi = 0; bi < batches.length; bi++) {
    const parts = [enc.encode('PDR1')];
    for (const f of batches[bi]) {
      const path = enc.encode(f.webkitRelativePath);
      const head = new DataView(new ArrayBuffer(16));
      head.setUint32(0, path.length, true);
      head.setFloat64(4, f.lastModified, true);
      head.setUint32(12, f.size, true);
      parts.push(new Uint8Array(head.buffer), path, new Uint8Array(await f.arrayBuffer()));
      done += f.size; onProgress(0.5 * done / Math.max(1, total));
    }
    const gz = await new Response(new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))).blob();
    if (gz.size > ${MAX_BYTES}) throw new Error('압축 후에도 너무 큽니다 (' + (gz.size / 1048576).toFixed(1) + 'MB)');
    // Each folder gets its own range of part numbers (1-, 41-, 81-) so one never replaces another.
    const r = await fetch('/up?k=' + encodeURIComponent(KEY), {
      method: 'POST', body: gz,
      headers: { 'content-type': 'application/octet-stream', 'x-files': String(batches[bi].length), 'x-group': group, 'x-own': OWN, 'x-pass': pass,
        'x-part': String(slot * 40 + bi + 1), 'x-note': encodeURIComponent($('f_nick').value || '') },
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('서버 오류 ' + r.status));
    group = j.id;
    onProgress(0.5 + 0.5 * (bi + 1) / batches.length);
  }
}
$('send').onclick = async () => {
  const slots = [0, 1, 2].filter(s => picked[s]);
  if (!slots.length || busy) return;
  group = $('f_code').value; $('f_code').readOnly = true;
  busy = true; refresh(); $('bar').style.display = 'block'; $('bar').value = 0;
  const sentNow = [];
  try {
    if (SITEKEY && !pass) {
      const r = await fetch('/gate?k=' + encodeURIComponent(KEY), { method: 'POST', body: human });
      const j = await r.json().catch(() => ({}));
      human = ''; try { turnstile.reset(); } catch {}
      if (!r.ok) throw new Error(j.error || ('서버 오류 ' + r.status));
      pass = j.pass;
    }
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      $('log').textContent = LABEL[s] + ' 보내는 중… (' + (i + 1) + '/' + slots.length + ')';
      await sendSlot(s, picked[s], p => { $('bar').value = (i + p) / slots.length; });
      sentNow.push(s); picked[s] = null;
      document.querySelector('button.choose[data-slot="' + s + '"]').textContent = '✓ ' + LABEL[s] + ' 보냈습니다';
      $('log' + s).textContent = '전송 완료.';
    }
    $('bar').value = 1; $('log').textContent = '전송이 끝났습니다.';
    // What the sender wrote goes separately from the files; a failure here does not undo the upload.
    const mail = $('f_mail').value.trim(), sym = $('f_sym').value.trim();
    if (mail || sym) {
      try {
        const r = await fetch('/info?k=' + encodeURIComponent(KEY), { method: 'POST', headers: { 'content-type': 'application/json', 'x-own': OWN, 'x-pass': pass },
          body: JSON.stringify({ id: group, answers: { email: mail, notify: mail && $('f_tell').checked ? 'yes' : 'no', symptom: sym } }) });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))).error) || ('서버 오류 ' + r.status));
      } catch (err) { $('log').textContent = '파일은 전송됐지만 이메일과 증상 설명은 전달되지 않았습니다: ' + err.message; }
    }
    $('code').textContent = group; $('rlink').href = '/r/' + group; $('done').style.display = 'block';
    $('done').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    $('log').textContent = '실패: ' + err.message + '\\n보내기를 다시 눌러 주세요. 그래도 안 되면 글로 알려 주세요.'
      + (sentNow.length ? '\\n(일부는 전송됐습니다. 복구 코드: ' + group + ')' : '');
    if (!sentNow.length) $('f_code').readOnly = false;
  } finally { busy = false; refresh(); }
};
$('copycode').onclick = async () => {
  try { await navigator.clipboard.writeText($('code').textContent); $('copycode').textContent = '복사됨'; } catch { $('copycode').textContent = '직접 적어 두세요'; }
};
$('f_code').oninput = () => { $('f_code').value = $('f_code').value.replace(/[^0-9]/g, ''); refresh(); };
refresh();
// The person check (Cloudflare Turnstile) runs only when the site has a key for it.
window.tsReady = () => turnstile.render('#ts', { sitekey: SITEKEY, theme: 'dark', language: 'ko',
  callback: t => { human = t; refresh(); }, 'expired-callback': () => { human = ''; refresh(); }, 'error-callback': () => { human = ''; refresh(); } });
if (SITEKEY) { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=tsReady'; sc.async = true; document.head.appendChild(sc); }
</script></main></body></html>`;

const STYLE = PAGE.slice(PAGE.indexOf('<style>'), PAGE.indexOf('</style>') + 8);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const head = title => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${title}</title>
${STYLE}</head><body><main>
<h1>${title}</h1>`;

const codePage = bad => `${head('슬더스2 복구 파일 받기')}
<p class="sub">보낼 때 정한 복구 코드(숫자 6자리)를 입력해 주세요.</p>
${bad === 'wait' ? '<div class="box warn">복구 코드를 여러 번 틀려 잠시 막혔습니다. 1시간 뒤에 다시 시도해 주세요.</div>' : bad ? '<div class="box warn">이 코드로 준비된 복구 파일이 아직 없습니다. 코드를 다시 확인하거나, 복구가 끝났다는 답을 받은 뒤 다시 와 주세요.</div>' : ''}
<div class="box">
<form onsubmit="event.preventDefault();var c=document.getElementById('c').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c)location.href='/r/'+c;">
<input type="text" id="c" placeholder="복구 코드" autocomplete="off" autocapitalize="characters" spellcheck="false" autofocus
  style="text-align:center;letter-spacing:2px;font-weight:700;font-size:18px">
<button id="go" type="submit">확인</button>
</form>
</div>
</main></body></html>`;

const VARIANTS = { beta: ['베타 버전용', '지금 베타 버전으로 플레이하는 경우'], release: ['정식 버전용', '정식 버전으로 플레이하는 경우'] };
const downloadPage = (code, files) => `${head('슬더스2 복구 파일 받기')}
<p class="sub">보내 주신 저장 파일로 만든 복구본입니다.</p>
<div class="box warn"><b>게임을 끈 상태에서 진행해 주세요.</b> 덮어쓰기 전에 지금 폴더를 꼭 백업해 두세요. 문제가 생기면 백업으로 되돌릴 수 있습니다.</div>
${files[0].note ? `<div class="box"><b>복구된 내용</b><br>${esc(files[0].note)}</div>` : ''}
<div class="box">
<b>1. 플레이할 버전에 맞는 파일을 받습니다</b>
${files.map(f => `<a class="dl" href="/r/${code}/${f.v}"><button class="pick"><b>${VARIANTS[f.v][0]}</b> 받기 (${(f.bytes / 1048576).toFixed(1)}MB)<br><span>${VARIANTS[f.v][1]}</span></button></a>`).join('\n')}
<small>베타용 파일을 넣은 뒤 정식 버전으로 내리면 승패 기록이 다시 사라집니다. 버전을 바꿀 생각이면 그 버전용 파일을 다시 넣어 주세요. 정식용 파일은 베타에서도 읽히지만, 멀티·블리츠 승패가 일반 승패에 합쳐져 보입니다.</small>
</div>
<div class="box">
<b>2. 넣는 방법</b>
<p style="margin:8px 0 0">게임은 켤 때마다 Steam 클라우드에 있는 예전 파일로 저장 폴더를 덮어씁니다. 그래서 <b>클라우드를 먼저 끄지 않으면 복구 파일이 사라집니다.</b></p>
<ol>
<li><b>클라우드 끄기</b>: 게임을 끈 상태에서 Steam 라이브러리의 Slay the Spire 2를 오른쪽 클릭 → <b>속성</b> → <b>일반</b> → <b>"Steam 클라우드에 게임 저장 유지"</b>를 끕니다.</li>
<li><b>백업</b>: 탐색기 주소 칸에 <code>%APPDATA%</code>를 넣고 Enter를 누른 뒤, <code>SlayTheSpire2</code> 폴더를 통째로 바탕화면 같은 곳에 복사해 둡니다.</li>
<li>받은 압축 파일을 풉니다. <code>modded</code>와 <code>profile1</code> 폴더 두 개가 나옵니다. (모드를 켰을 때와 껐을 때 쓰는 자리입니다. 내용은 같습니다.)</li>
<li><code>%APPDATA%\\SlayTheSpire2\\steam\\(숫자로 된 폴더)</code>를 엽니다. 그 안에 같은 이름의 폴더가 이미 있습니다.</li>
<li>푼 폴더 두 개를 그 자리에 끌어다 놓고 <b>덮어쓰기</b>(대상 폴더의 파일 덮어쓰기)를 고릅니다.</li>
<li>게임을 실행해서 통계와 백과사전을 확인합니다. 이때 게임이 복구된 파일을 클라우드 쪽에도 올려 둡니다.</li>
<li>기록이 맞게 보이면 게임을 끄고, 1번에서 끈 <b>Steam 클라우드를 다시 켭니다.</b> 이후 Steam이 클라우드와 다르다고 물으면 <b>로컬 파일(이 컴퓨터)</b>을 고릅니다.</li>
</ol>
</div>
<div class="box"><small><b>주의할 점</b> 세이브 병합 모드(Saves Merger)는 빼고 실행하는 것을 권합니다. 게임에서 기록이 이상하게 보이면 더 진행하지 말고 게임을 끈 뒤 알려 주세요.<br>
복구 파일은 준비된 때부터 24시간 동안만 받을 수 있고, 그 뒤에는 자동으로 삭제됩니다.</small></div>
</main></body></html>`;

// ---- The contact page: a message to the maintainer without signing in ----
// It is a page of its own, not a view of the recovery page: the recovery page is not allowed to send anything.
const CONTACT = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Contact us</title>
${STYLE}
<style>
  textarea{font:inherit;width:100%;box-sizing:border-box;min-height:170px;resize:vertical;background:#1c2027;border:1px solid #39404b;border-radius:8px;color:inherit;padding:10px 12px;margin-top:6px}
  label{display:block;margin-top:14px} label:first-child{margin-top:0}
  input[type=text]{margin-top:6px}
  a{color:#e0b85a}
  .langs{float:right} .langs button{width:auto;margin:0 0 0 4px;padding:4px 10px;background:transparent;color:#a9a393;border-color:#39404b;font-weight:300}
  .langs button[aria-pressed=true]{color:#e0b85a;border-color:#e0b85a}
  #done b#code{font-size:26px;letter-spacing:3px}
</style></head><body><main>
<div class="langs"><button data-lang="ko">한국어</button><button data-lang="en">English</button><button data-lang="zh">中文</button></div>
<h1 data-t="title"></h1>
<p class="sub" data-t="sub"></p>

<div class="box" id="form">
<label for="m_text"><b data-t="l_text"></b></label>
<textarea id="m_text" maxlength="5000"></textarea>
<label for="m_reply"><b data-t="l_reply"></b> <span data-t="optional"></span></label>
<input type="text" id="m_reply" maxlength="100" autocomplete="off">
<small data-t="h_reply"></small>
</div>

<div class="box" id="logbox">
<b data-t="l_log"></b> <span data-t="optional"></span>
<p style="margin:8px 0 0" data-t="h_log"></p>
<ol>
  <li><span data-t="s1"></span> <code id="p1">%APPDATA%\\SlayTheSpire2\\logs</code><button class="ghost" id="copy" data-t="copy"></button></li>
  <li data-t="s2"></li>
</ol>
<button class="pick" id="pick" style="text-align:center" data-t="pick"></button>
<div class="log" id="logname"></div>
<small data-t="h_mask"></small>
</div>

<div class="box" id="sendbox">
<div id="ts"></div>
<button id="send" data-t="send"></button>
<div id="log" role="status"></div>
</div>

<div class="box" id="done" role="status"><span data-t="done"></span><br><b id="code"></b>
<div class="keep" data-t="done2"></div></div>

<div class="box"><small data-t="what"></small></div>
<p><a href="/fix/" data-t="back"></a></p>
<input type="file" id="file" accept=".log,.txt,text/plain" multiple hidden>
<script>
'use strict';
const $ = id => document.getElementById(id);
const SITEKEY = '__SITEKEY__';
const L = {
ko: { title: '문의하기', sub: '로그인 없이 301STUDIO에 바로 글을 남길 수 있습니다.', l_text: '내용', l_reply: '답장받을 곳', optional: '(선택)',
  p_text: '어떤 일이 있었는지 적어 주세요. 게임 버전(정식/베타)과 쓰는 모드를 함께 적으면 도움이 됩니다.', p_reply: '이메일, 이름 혹은 닉네임',
  h_reply: '적지 않으면 답장을 드릴 수 없습니다.', l_log: '게임 로그 붙이기',
  h_log: '모드가 불러와지지 않거나 게임이 이상하게 동작할 때는 로그가 있으면 원인을 찾기 쉽습니다.',
  s1: '아래 경로를 복사합니다.', s2: '아래 버튼을 누르고, 창 맨 위 주소 칸에 붙여 넣은 뒤 Enter를 누릅니다. <b>godot.log</b> 파일을 고릅니다.',
  copy: '복사', copied: '복사됨', pick: '로그 파일 고르기', picked: '붙인 파일: {0} ({1}KB)', cut: ' · 너무 길어 앞과 뒤만 보냅니다',
  notext: '글자로 된 로그 파일(.log, .txt)만 붙일 수 있습니다.',
  h_mask: 'Windows 사용자 이름과 Steam 계정 번호는 보내기 전에 이 브라우저에서 ***로 가립니다. 다 가려지지 않을 수도 있습니다.',
  send: '보내기', sending: '보내는 중…', need: '내용을 5자 이상 적거나 로그 파일을 붙여 주세요.', human: '위의 사람 확인을 먼저 마쳐 주세요.',
  done: '보냈습니다. 문의 번호', done2: '답장받을 곳을 적지 않았다면, 글이나 쪽지로 이 번호를 알려 주세요.',
  what: '<b>무엇이 전송되나요?</b> 보내기를 누르기 전에는 아무것도 전송되지 않습니다. 적은 내용과 답장받을 곳, 붙인 로그 파일만 전송됩니다.<br><b>어떻게 쓰이나요?</b> 관리자만 읽고, 답변과 문제 해결에만 씁니다. 30일 뒤 자동으로 삭제됩니다.<br><b>저장 파일을 보내려면</b> <a href="/fix/request">원격 복구 요청</a>을 이용해 주세요.',
  back: '← 기록 복구로 돌아가기', fail: '보내지 못했습니다: ',
  e_check: '사람 확인에 실패했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.', e_many: '오늘 보낼 수 있는 횟수를 넘었습니다. 내일 다시 시도해 주세요.',
  e_full: '접수함이 가득 찼습니다. 메일(301studio.games@gmail.com)로 보내 주세요.', e_big: '내용이 너무 깁니다.', e_empty: '내용이 비어 있습니다.',
  e_blocked: '요청을 받을 수 없습니다. 문의: 301studio.games@gmail.com' },
en: { title: 'Contact us', sub: 'Leave a message for 301STUDIO. No sign-in needed.', l_text: 'Message', l_reply: 'Where to reply', optional: '(optional)',
  p_text: 'Tell us what happened. The game version (stable or beta) and the mods you use help a lot.', p_reply: 'Email address, name or nickname',
  h_reply: 'Without this we cannot answer you.', l_log: 'Attach the game log',
  h_log: 'When mods do not load or the game behaves strangely, the log makes the cause much easier to find.',
  s1: 'Copy this path.', s2: 'Press the button below, paste the path into the address bar at the top of the window and press Enter. Choose <b>godot.log</b>.',
  copy: 'Copy', copied: 'Copied', pick: 'Choose the log file', picked: 'Attached: {0} ({1} KB)', cut: ' · too long, only the start and the end are sent',
  notext: 'Only text log files (.log, .txt) can be attached.',
  h_mask: 'Your Windows user name and Steam account number are replaced with *** in this browser before sending. Some may slip through.',
  send: 'Send', sending: 'Sending…', need: 'Write at least 5 characters or attach a log file.', human: 'Please finish the check above first.',
  done: 'Sent. Your message number', done2: 'If you left no place to reply, tell us this number in a post or a message.',
  what: '<b>What is sent?</b> Nothing is sent until you press Send. Only your message, where to reply, and the attached log file are sent.<br><b>How is it used?</b> Only the maintainer reads it, to answer you and fix the problem. It is deleted automatically after 30 days.<br><b>To send save files</b>, use <a href="/fix/request">Request remote recovery</a> (Korean).',
  back: '← Back to Save Rescue', fail: 'Could not send: ',
  e_check: 'The check failed. Reload the page and try again.', e_many: 'You have reached today\\'s limit. Please try again tomorrow.',
  e_full: 'The inbox is full. Please email 301studio.games@gmail.com.', e_big: 'The message is too long.', e_empty: 'The message is empty.',
  e_blocked: 'This request cannot be accepted. Contact: 301studio.games@gmail.com' },
zh: { title: '联系我们', sub: '无需登录，直接给 301STUDIO 留言。', l_text: '内容', l_reply: '回复方式', optional: '（选填）',
  p_text: '请写下发生了什么。同时写上游戏版本（正式版/测试版）和使用的模组会很有帮助。', p_reply: '邮箱、姓名或昵称',
  h_reply: '不填写的话我们无法回复您。', l_log: '附上游戏日志',
  h_log: '模组无法加载或游戏运行异常时，有日志更容易找到原因。',
  s1: '复制下面的路径。', s2: '点击下面的按钮，把路径粘贴到窗口顶部的地址栏并按 Enter，然后选择 <b>godot.log</b> 文件。',
  copy: '复制', copied: '已复制', pick: '选择日志文件', picked: '已附上：{0}（{1}KB）', cut: ' · 文件过长，只发送开头和结尾',
  notext: '只能附上文本日志文件（.log、.txt）。',
  h_mask: '发送前会在此浏览器中把 Windows 用户名和 Steam 账号编号替换为 ***，可能无法全部遮盖。',
  send: '发送', sending: '发送中…', need: '请至少写 5 个字，或附上日志文件。', human: '请先完成上面的人机验证。',
  done: '已发送。留言编号', done2: '如果没有填写回复方式，请在帖子或私信中告诉我们这个编号。',
  what: '<b>会发送什么？</b>点击发送之前不会发送任何内容。只发送您填写的内容、回复方式和附上的日志文件。<br><b>如何使用？</b>只有管理员阅读，仅用于回复和解决问题。30 天后自动删除。<br><b>如需发送存档文件</b>，请使用<a href="/fix/request">远程恢复申请</a>（韩语）。',
  back: '← 返回战绩恢复', fail: '发送失败：',
  e_check: '人机验证失败。请刷新页面后重试。', e_many: '已超过今天可发送的次数，请明天再试。',
  e_full: '收件箱已满，请发邮件至 301studio.games@gmail.com。', e_big: '内容过长。', e_empty: '内容为空。',
  e_blocked: '无法接收此请求。联系：301studio.games@gmail.com' } };
let lang = 'en';
try { const s = localStorage.getItem('sts2-lang'); if (L[s]) lang = s; else throw 0; } catch (e) {
  for (const l of navigator.languages || [navigator.language || '']) { const p = String(l).toLowerCase().slice(0, 2); if (L[p]) { lang = p; break; } }
}
const t = (k, ...a) => (L[lang][k] || k).replace(/\\{(\\d)\\}/g, (_, n) => a[n]);
let human = '', pass = '', busy = false, log = '', logNote = null, status = null;
function paint() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach(e => { e.innerHTML = t(e.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('m_text').placeholder = t('p_text'); $('m_reply').placeholder = t('p_reply');
  $('logname').textContent = logNote ? logNote() : '';
  $('log').textContent = status ? status() : '';
}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; try { localStorage.setItem('sts2-lang', lang); } catch (e) {} paint(); });
const say = f => { status = f; $('log').textContent = f ? f() : ''; };
// Names that tell who the sender is are covered before anything leaves the browser.
const mask = s => s.replace(/([A-Za-z]:[\\\\/]+Users[\\\\/]+)[^\\\\/\\r\\n"'<>|]+/gi, '$1***')
  .replace(/(\\/(?:home|Users)\\/)[^\\/\\s"']+/g, '$1***').replace(/\\b7656119\\d{10}\\b/g, '7656119**********');
const MAX_LOG = 1000000;
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('p1').textContent); $('copy').textContent = t('copied'); } catch (e) {} };
$('pick').onclick = () => $('file').click();
$('file').onchange = async () => {
  const files = [...$('file').files].slice(0, 3); $('file').value = '';
  if (!files.length) return;
  let all = '', names = [];
  for (const f of files) {
    if (f.size > 30e6) continue;
    const s = await f.text();
    if (s.slice(0, 4000).includes('\\u0000')) { logNote = () => t('notext'); log = ''; paint(); return; }
    all += (all ? '\\n' : '') + '===== ' + f.name + ' =====\\n' + s; names.push(f.name);
  }
  all = mask(all);
  const cut = all.length > MAX_LOG;
  if (cut) all = all.slice(0, 600000) + '\\n\\n[... cut ...]\\n\\n' + all.slice(-390000);
  log = all; const kb = Math.ceil(all.length / 1024), shown = names.join(', ');
  logNote = () => t('picked', shown, kb) + (cut ? t('cut') : '');
  paint();
};
$('send').onclick = async () => {
  if (busy) return;
  const text = mask($('m_text').value.trim()), reply = $('m_reply').value.trim();
  if (text.length < 5 && !log) return say(() => t('need'));
  if (SITEKEY && !pass && !human) return say(() => t('human'));
  busy = true; $('send').disabled = true; say(() => t('sending'));
  const fail = j => { const k = 'e_' + (j.code || ''); throw new Error(L[lang][k] ? '\\u0001' + k : (j.error || 'error')); };
  try {
    if (SITEKEY && !pass) {
      const r = await fetch('/contact/gate', { method: 'POST', body: human });
      const j = await r.json().catch(() => ({}));
      human = ''; try { turnstile.reset(); } catch (e) {}
      if (!r.ok) fail(j);
      pass = j.pass;
    }
    const r = await fetch('/contact/send', { method: 'POST', headers: { 'content-type': 'application/json', 'x-pass': pass },
      body: JSON.stringify({ text, reply, log, lang }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 403 && j.code === 'check') pass = ''; fail(j); }
    $('code').textContent = j.id;
    for (const id of ['form', 'logbox', 'sendbox']) $(id).style.display = 'none';
    $('done').style.display = 'block'; $('done').scrollIntoView({ block: 'center' });
  } catch (err) {
    const m = err.message, key = m[0] === '\\u0001' ? m.slice(1) : '';
    say(() => t('fail') + (key ? t(key) : m));
  } finally { busy = false; $('send').disabled = false; }
};
paint();
window.tsReady = () => turnstile.render('#ts', { sitekey: SITEKEY, theme: 'dark', language: lang === 'zh' ? 'zh-cn' : lang,
  callback: x => { human = x; }, 'expired-callback': () => { human = ''; }, 'error-callback': () => { human = ''; } });
if (SITEKEY) { const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=tsReady'; sc.async = true; document.head.appendChild(sc); }
</script></main></body></html>`;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

// ---- Guards against abuse of the request box ----
// A sender is told apart by a one-way value made from the address and a secret; the address itself is never stored.
const LIMIT = { codes: 3, parts: 12, infos: 5, gates: 20, misses: 10, msgs: 5 };   // a day, except misses: an hour
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
const sha = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
// Three secrets, one job each: ADMIN_KEY opens the maintainer's doors, PEPPER hides addresses, SIGN_KEY signs passes.
// Without its own secret a job is refused rather than done with another one.
const whoOf = async (req, env) => (await sha(env.PEPPER + '|who|' + (req.headers.get('cf-connecting-ip') || '-'))).slice(0, 20);
// Compared through a hash, so the time it takes tells nothing about how much of a guess was right.
const same = async (a, b) => (await sha('cmp|' + a)) === (await sha('cmp|' + b));
const day = () => new Date().toISOString().slice(0, 10), hour = () => new Date().toISOString().slice(0, 13);
const seen = async (env, key) => Number(await env.DROP.get(key)) || 0;
const bump = async (env, key, ttl) => { const n = (await seen(env, key)) + 1; await env.DROP.put(key, String(n), ttl ? { expirationTtl: ttl } : {}); return n; };
const BLOCKED = '요청을 받을 수 없습니다. 문의: 301studio.games@gmail.com', TOO_MANY = '오늘 보낼 수 있는 횟수를 넘었습니다. 내일 다시 시도해 주세요.';
// The pass a browser gets after the person check: good for an hour, for that sender only.
const passFor = async (env, who, until) => until + '.' + (await sha(env.SIGN_KEY + '|pass|' + who + '|' + until)).slice(0, 32);
const passOk = async (env, who, pass) => { const until = Number(String(pass).split('.')[0]); return until > Date.now() && pass === await passFor(env, who, until); };
// A real upload is a gzip stream that starts with our marker and a path inside a game or mods folder.
async function looksLikeSaves(body) {
  const u = new Uint8Array(body);
  if (u.length < 30 || u[0] !== 0x1f || u[1] !== 0x8b) return false;
  try {
    const rd = new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let got = new Uint8Array(0);
    while (got.length < 1200) { const { value, done } = await rd.read(); if (done) break; const m = new Uint8Array(got.length + value.length); m.set(got); m.set(value, got.length); got = m; }
    rd.cancel().catch(() => {});
    if (got.length < 21 || new TextDecoder().decode(got.subarray(0, 4)) !== 'PDR1') return false;
    const n = new DataView(got.buffer, got.byteOffset).getUint32(4, true);
    if (n < 3 || n > 1000) return false;
    return /SlayTheSpire2|2868840|^mods\//i.test(new TextDecoder().decode(got.subarray(20, 20 + n)));
  } catch { return false; }
}

// ---- A word to the maintainer when something arrives (a Discord webhook, set as the secret NOTIFY_URL) ----
// Only what is needed to know that there is something to look at: never an email address, an account number or a file.
// What a sender typed is shown as plain text, cannot mention anyone, and a failure here never touches the request.
const plain = (t, n) => String(t || '').replace(/[`\r\n]+/g, ' ').replace(/@/g, '@\u200b').slice(0, n);
async function notify(env, text) {
  if (!/^https:\/\/(?:[a-z]+\.)?discord(?:app)?\.com\/api\/webhooks\/[0-9]+\/[\w-]+$/.test(env.NOTIFY_URL || '')) return;
  try {
    await fetch(env.NOTIFY_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(3000),
      body: JSON.stringify({ content: text.slice(0, 1800), allowed_mentions: { parse: [] } }) });
  } catch { /* the request itself is already stored */ }
}

export default {
  // Every page gets the visit-counting beacon when a token is set; the recovery page adds its own (with its policy).
  async fetch(req, env) {
    const res = await this.answer(req, env);
    const path = new URL(req.url).pathname;
    const beacon = /^[0-9a-f]{32}$/.test(env.BEACON || '') ? env.BEACON : '';
    if (!beacon || req.method !== 'GET' || path.startsWith('/fix/') || path.startsWith('/admin/')) return res;
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter().on('body', { element(e) {
      e.append(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${beacon}"}'></script>`, { html: true });
    } }).transform(res);
  },
  async answer(req, env) {
    const url = new URL(req.url);
    const k = url.searchParams.get('k') || '';

    if (url.pathname === '/' && req.method === 'GET') {
      if (k !== env.UPLOAD_KEY) return new Response('Not found', { status: 404 });
      return new Response(PAGE.replace('__SITEKEY__', env.TURNSTILE_SECRET ? (env.TURNSTILE_SITEKEY || '') : ''), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
      });
    }

    if ((url.pathname === '/contact' || url.pathname === '/contact/') && req.method === 'GET') {
      return new Response(CONTACT.replace('__SITEKEY__', env.TURNSTILE_SECRET ? (env.TURNSTILE_SITEKEY || '') : ''), {
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
      });
    }

    if (!env.PEPPER || !env.SIGN_KEY) return new Response('Not set up', { status: 503 });
    const who = await whoOf(req, env);
    const banned = () => env.DROP.get('ban:' + who);
    const needPass = async () => env.TURNSTILE_SECRET && env.TURNSTILE_SITEKEY && !(await passOk(env, who, req.headers.get('x-pass') || ''));

    // The person check: the page trades the answer of the widget for a pass that its uploads carry.
    // The contact page uses the same check; it is open to everyone, so it needs no link key.
    const fromContact = url.pathname === '/contact/gate';
    if ((url.pathname === '/gate' || fromContact) && req.method === 'POST') {
      if (!fromContact && k !== env.UPLOAD_KEY) return json({ error: '링크가 올바르지 않습니다' }, 403);
      if (await banned()) return json({ error: BLOCKED, code: 'blocked' }, 403);
      if (await bump(env, 'rl:gate:' + who + ':' + day(), 86400) > LIMIT.gates) return json({ error: TOO_MANY, code: 'many' }, 429);
      if (!env.TURNSTILE_SECRET) return json({ pass: '' });
      const form = new FormData();
      form.append('secret', env.TURNSTILE_SECRET); form.append('response', (await req.text()).slice(0, 4000));
      form.append('remoteip', req.headers.get('cf-connecting-ip') || '');
      const v = await (await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form })).json().catch(() => ({}));
      if (!v.success) return json({ error: '사람 확인에 실패했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.', code: 'check' }, 403);
      return json({ pass: await passFor(env, who, Date.now() + 3600e3) });
    }

    // A message from the contact page: words, where to answer, and a game log if one was attached.
    if (url.pathname === '/contact/send' && req.method === 'POST') {
      if (await banned()) return json({ error: BLOCKED, code: 'blocked' }, 403);
      if (await needPass()) return json({ error: '사람 확인이 필요합니다.', code: 'check' }, 403);
      const raw = await req.text();
      if (raw.length > 1200000) return json({ error: '내용이 너무 깁니다.', code: 'big' }, 413);
      let b = null;
      try { b = JSON.parse(raw); } catch { /* handled below */ }
      if (!b || typeof b !== 'object') return json({ error: '형식 오류', code: 'empty' }, 400);
      const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
      const text = str(b.text, 5000).trim(), reply = str(b.reply, 100).trim(), log = str(b.log, 1100000);
      if (text.length < 5 && !log.trim()) return json({ error: '내용이 비어 있습니다.', code: 'empty' }, 400);
      if (await bump(env, 'rl:msg:' + who + ':' + day(), 86400) > LIMIT.msgs) return json({ error: TOO_MANY, code: 'many' }, 429);
      if ((await env.DROP.list({ prefix: 'msg:' })).keys.length >= 300) return json({ error: '접수함이 가득 찼습니다.', code: 'full' }, 429);
      const id = Array.from(crypto.getRandomValues(new Uint8Array(3)), x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
      const at = new Date().toISOString(), lang = ['ko', 'en', 'zh'].includes(b.lang) ? b.lang : '';
      await env.DROP.put('msg:' + id, JSON.stringify({ at, lang, reply, text, log }),
        { metadata: { at, who, lang, chars: text.length, log: log.length, reply: !!reply }, expirationTtl: KEEP_MSG });
      await notify(env, '**새 문의 ' + id + '**' + (lang ? ' (' + lang + ')' : '') + ' · 답장 주소: ' + (reply ? '있음' : '없음') + ' · 로그: ' + (log.trim() ? '있음' : '없음')
        + (text ? '\n`' + plain(text, 300) + '`' : ''));
      return json({ id });
    }

    if (url.pathname === '/info' && req.method === 'POST') {
      if (k !== env.UPLOAD_KEY) return json({ error: '링크가 올바르지 않습니다' }, 403);
      if (await banned()) return json({ error: BLOCKED }, 403);
      if (await needPass()) return json({ error: '사람 확인이 필요합니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.' }, 403);
      if (await bump(env, 'rl:info:' + who + ':' + day(), 86400) > LIMIT.infos) return json({ error: TOO_MANY }, 429);
      let body = {};
      try { body = JSON.parse((await req.text()).slice(0, 8000)); } catch { return json({ error: '형식 오류' }, 400); }
      const id = /^[0-9A-F]{6}$/.test(body.id || '') ? body.id
        : Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      if ((await env.DROP.list({ prefix: 'info:' })).keys.length >= 200) return json({ error: '접수함이 가득 찼습니다. 글로 알려 주세요' }, 429);
      // Words sent for a code that someone else holds are refused, so nobody can replace another sender's contact.
      const holder = /^[0-9A-F]{6}$/.test(body.id || '') ? await env.DROP.get('own:' + id) : null;
      if (holder && holder !== (req.headers.get('x-own') || '')) return json({ error: '이 복구 코드는 이미 사용 중입니다' }, 409);
      const a = {};
      for (const [key, v] of Object.entries(body.answers || {}).slice(0, 12)) a[String(key).slice(0, 20)] = String(v).slice(0, key === 'symptom' ? 1000 : 200);
      await env.DROP.put('info:' + id, JSON.stringify({ at: new Date().toISOString(), answers: a }), { expirationTtl: KEEP_UPLOAD });
      await notify(env, '**복구 요청 ' + id + '** 에 적은 내용\n연락 이메일: ' + (a.email ? '있음' : '없음') + ' · 완료 알림: ' + (a.email && a.notify === 'yes' ? '원함' : '원하지 않음')
        + (a.symptom ? '\n증상: `' + plain(a.symptom, 300) + '`' : ''));
      return json({ id });
    }

    if (url.pathname === '/up' && req.method === 'POST') {
      if (k !== env.UPLOAD_KEY) return json({ error: '링크가 올바르지 않습니다' }, 403);
      if (await banned()) return json({ error: BLOCKED }, 403);
      if (await needPass()) return json({ error: '사람 확인이 필요합니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.' }, 403);
      if (await seen(env, 'rl:part:' + who + ':' + day()) >= LIMIT.parts) return json({ error: TOO_MANY }, 429);
      const len = Number(req.headers.get('content-length') || 0);
      if (len > MAX_BYTES) return json({ error: '파일이 너무 큽니다' }, 413);
      const list = await env.DROP.list({ prefix: 'up:' });
      if (list.keys.length >= Number(env.MAX_UPLOADS || 60)) return json({ error: '접수함이 가득 찼습니다. 글로 알려 주세요' }, 429);
      const body = await req.arrayBuffer();
      if (body.byteLength === 0 || body.byteLength > MAX_BYTES) return json({ error: '파일 크기가 올바르지 않습니다' }, 413);
      // The sender chooses the code (six digits). The first upload under a code claims it for that browser session,
      // so a second person who picks the same digits is told to choose another instead of replacing the first one's files.
      const id = req.headers.get('x-group') || '', own = req.headers.get('x-own') || '';
      if (!/^[0-9]{6}$/.test(id) || !/^[0-9a-f]{24}$/.test(own)) return json({ error: '복구 코드를 숫자 6자리로 정해 주세요' }, 400);
      const owner = await env.DROP.get('own:' + id);
      if (owner ? owner !== own : (await env.DROP.list({ prefix: 'dl:' + id + ':' })).keys.length > 0)
        return json({ error: '이미 쓰이고 있는 복구 코드입니다. 다른 숫자로 정해 주세요' }, 409);
      if (!(await looksLikeSaves(body))) return json({ error: '슬더스2 저장 폴더가 아닌 것 같습니다. 위에 적힌 폴더를 골라 다시 보내 주세요.' }, 400);
      if (!owner && await bump(env, 'rl:code:' + who + ':' + day(), 86400) > LIMIT.codes) return json({ error: TOO_MANY }, 429);
      await bump(env, 'rl:part:' + who + ':' + day(), 86400);
      if (!owner) await env.DROP.put('own:' + id, own, { expirationTtl: KEEP_UPLOAD });
      if (!owner) {
        let nick = ''; try { nick = decodeURIComponent(req.headers.get('x-note') || ''); } catch {}
        await notify(env, '**새 복구 요청 ' + id + '**' + (nick ? ' · 닉네임 `' + plain(nick, 40) + '`' : '') + '\n파일이 들어오기 시작했습니다. 다 받은 뒤 접수함에서 확인하세요.');
      }
      const part = Math.min(99, Math.max(1, Number(req.headers.get('x-part') || 1) | 0));
      let note = '';
      try { note = decodeURIComponent(req.headers.get('x-note') || '').slice(0, 80); } catch {}
      await env.DROP.put('up:' + id + '-' + String(part).padStart(2, '0'), body, {
        metadata: { at: new Date().toISOString(), bytes: body.byteLength, files: Number(req.headers.get('x-files') || 0), note, who },
        expirationTtl: KEEP_UPLOAD,
      });
      return json({ id });
    }

    const html = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
    if ((url.pathname === '/r' || url.pathname === '/r/') && req.method === 'GET') return new Response(codePage(false), { headers: html });
    const dl = url.pathname.match(/^\/r\/([A-Z0-9]{6,12})(?:\/(beta|release))?$/);
    if (url.pathname.startsWith('/r/') && req.method === 'GET') {
      // Wrong codes are counted, so nobody can try numbers until one opens somebody else's file.
      const missKey = 'rl:miss:' + who + ':' + hour();
      if (await seen(env, missKey) >= LIMIT.misses) return new Response(codePage('wait'), { status: 429, headers: html });
      if (!dl) { await bump(env, missKey, 3600); return new Response(codePage(true), { status: 404, headers: html }); }
      if (dl[2]) {
        const { value, metadata } = await env.DROP.getWithMetadata('dl:' + dl[1] + ':' + dl[2], 'stream');
        if (!value) { await bump(env, missKey, 3600); return new Response('Not found', { status: 404 }); }
        // Counted a day (Korean time) at a time: how many repaired files were fetched. The tool asks for both kinds.
        try { await bump(env, 'n:dl:' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)); } catch {}
        return new Response(value, { headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'content-type': 'application/zip',
          'content-disposition': 'attachment; filename="' + (metadata?.name || 'sts2-recovery.zip') + '"' } });
      }
      const files = (await env.DROP.list({ prefix: 'dl:' + dl[1] + ':' })).keys
        .map(x => ({ v: x.name.split(':')[2], ...x.metadata })).filter(f => VARIANTS[f.v])
        .sort((x, y) => (x.v === 'beta' ? -1 : 1) - (y.v === 'beta' ? -1 : 1));
      if (!files.length) { await bump(env, missKey, 3600); return new Response(codePage(true), { status: 404, headers: html }); }
      return new Response(downloadPage(dl[1], files), { headers: html });
    }

    if (url.pathname.startsWith('/admin/')) {
      const given = req.headers.get('x-admin') || url.searchParams.get('a') || '';
      if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32 || !(await same(given, env.ADMIN_KEY))) return new Response('Not found', { status: 404 });
      const code = url.searchParams.get('code') || '';
      if (url.pathname === '/admin/dl-put' && req.method === 'POST' && /^[A-Z0-9]{6,12}:(beta|release)$/.test(code)) {
        const body = await req.arrayBuffer();
        if (body.byteLength === 0 || body.byteLength > MAX_BYTES) return json({ error: 'bad size' }, 413);
        let note = '';
        try { note = decodeURIComponent(req.headers.get('x-note') || '').slice(0, 400); } catch {}
        const name = (url.searchParams.get('name') || 'sts2-recovery.zip').replace(/[^A-Za-z0-9._-]/g, '');
        await env.DROP.put('dl:' + code, body, { metadata: { at: new Date().toISOString(), bytes: body.byteLength, name, note }, expirationTtl: KEEP_REPAIR });
        return json({ code });
      }
      if (url.pathname === '/admin/counts') {
        // How many times the rescue tool was downloaded, a day (Korean time) at a time.
        // downloads: the tool itself. repaired: repaired files fetched with a code (the tool fetches two for one recovery).
        const days = {};
        for (const [prefix, field] of [['n:bat:', 'downloads'], ['n:dl:', 'repaired']]) {
          let cursor;
          do {
            const page = await env.DROP.list({ prefix, cursor });
            for (const key of page.keys) (days[key.name.slice(prefix.length)] ||= { downloads: 0, repaired: 0 })[field] = Number(await env.DROP.get(key.name)) || 0;
            cursor = page.list_complete ? undefined : page.cursor;
          } while (cursor);
        }
        return json(Object.keys(days).sort().map(day => ({ day, ...days[day] })));
      }
      if (url.pathname === '/admin/dl-list') {
        return json((await env.DROP.list({ prefix: 'dl:' })).keys.map(x => ({ code: x.name.slice(3), ...x.metadata })));
      }
      if (url.pathname === '/admin/dl-delete' && req.method === 'POST') {
        await env.DROP.delete('dl:' + code);
        return json({ deleted: code });
      }
      if (url.pathname === '/admin/list') {
        const list = await env.DROP.list({ prefix: 'up:' });
        return json(list.keys.map(x => ({ id: x.name.slice(3), ...x.metadata })));
      }
      const id = url.searchParams.get('id') || '';
      // Blocking a sender: by the code of a request they sent. It ends by itself after seven days.
      if (url.pathname === '/admin/ban' && req.method === 'POST') {
        const first = (await env.DROP.list({ prefix: 'up:' + id + '-' })).keys.find(x => x.metadata && x.metadata.who)
          || (await env.DROP.list({ prefix: 'msg:' + id })).keys.find(x => x.metadata && x.metadata.who);   // or the number of a message
        if (!first) return json({ error: 'no sender recorded for this code' }, 404);
        await env.DROP.put('ban:' + first.metadata.who, JSON.stringify({ code: id, at: new Date().toISOString() }), { expirationTtl: KEEP_UPLOAD });
        return json({ blocked: id });
      }
      if (url.pathname === '/admin/bans') {
        const out = [];
        for (const x of (await env.DROP.list({ prefix: 'ban:' })).keys) out.push({ ...(JSON.parse(await env.DROP.get(x.name) || '{}')), until: x.expiration });
        return json(out);
      }
      if (url.pathname === '/admin/unban' && req.method === 'POST') {
        let n = 0;
        for (const x of (await env.DROP.list({ prefix: 'ban:' })).keys)
          if ((JSON.parse(await env.DROP.get(x.name) || '{}')).code === id) { await env.DROP.delete(x.name); n++; }
        return json({ unblocked: n });
      }
      if (url.pathname === '/admin/msgs') {
        return json((await env.DROP.list({ prefix: 'msg:' })).keys.map(x => ({ id: x.name.slice(4), ...x.metadata, who: undefined })));
      }
      if (url.pathname === '/admin/msg') {
        const v = await env.DROP.get('msg:' + id);
        return v ? new Response(v, { headers: { 'content-type': 'application/json; charset=utf-8' } }) : json({ error: 'not found' }, 404);
      }
      if (url.pathname === '/admin/msg-delete' && req.method === 'POST') {
        await env.DROP.delete('msg:' + id);
        return json({ deleted: id });
      }
      if (url.pathname === '/admin/info') {
        const v = await env.DROP.get('info:' + id);
        return v ? new Response(v, { headers: { 'content-type': 'application/json' } }) : new Response('Not found', { status: 404 });
      }
      if (url.pathname === '/admin/info-delete' && req.method === 'POST') {
        await env.DROP.delete('info:' + id);
        return json({ deleted: id });
      }
      if (url.pathname === '/admin/get') {
        const v = await env.DROP.get('up:' + id, 'arrayBuffer');
        return v ? new Response(v, { headers: { 'content-type': 'application/gzip' } }) : new Response('Not found', { status: 404 });
      }
      if (url.pathname === '/admin/delete' && req.method === 'POST') {
        await env.DROP.delete('up:' + id);
        return json({ deleted: id });
      }
    }
    // The recovery page: static files that compute everything in the visitor's browser. The policy header makes the
    // browser itself refuse any attempt by the page to send data anywhere.
    if (url.pathname === '/fix/request') return Response.redirect(url.origin + '/?k=' + encodeURIComponent(env.UPLOAD_KEY), 302);
    if (url.pathname === '/fix') return Response.redirect(url.origin + '/fix/', 302);
    if (env.ASSETS && url.pathname.startsWith('/fix/') && req.method === 'GET') {
      // Each view of the recovery page has an address of its own (/fix/auto ...); all of them are the one page.
      const view = /^\/fix\/(auto|code|manual|weave|done|toonew|why|how|mod|source|terms|privacy|youth|rules)$/.test(url.pathname);
      let res = await env.ASSETS.fetch(view ? new Request(url.origin + '/fix/', req) : req);
      // A plain count of downloads of the rescue tool: a number per day, nothing about who. Never in the way of
      // the download itself. Two downloads in the same instant may be counted as one.
      if (url.pathname === '/fix/sts2-rescue.bat' && res.status === 200 && !req.headers.get('range')) {
        try {
          const key = 'n:bat:' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
          await env.DROP.put(key, String((Number(await env.DROP.get(key)) || 0) + 1));
        } catch { /* the count is not worth a failed download */ }
      }
      // Visit counting (Cloudflare Web Analytics), only when a token is set. It is the one address the page may
      // reach; the files a visitor picks still cannot be sent anywhere else, and the beacon does not read them.
      const beacon = /^[0-9a-f]{32}$/.test(env.BEACON || '') ? env.BEACON : '';
      const isPage = (res.headers.get('content-type') || '').includes('text/html');
      if (beacon && isPage) {
        res = new HTMLRewriter().on('body', { element(e) {
          e.append(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${beacon}"}'></script>`, { html: true });
        } }).transform(res);
      }
      const out = new Response(res.body, res);
      out.headers.set('content-security-policy', "default-src 'self'; connect-src " + (beacon ? 'https://cloudflareinsights.com' : "'none'") + "; form-action 'none'; script-src 'self' 'unsafe-inline'" + (beacon ? ' https://static.cloudflareinsights.com' : '') + "; style-src 'unsafe-inline'; font-src 'self'");
      out.headers.set('x-robots-tag', 'noindex');
      out.headers.set('cache-control', 'no-cache');
      return out;
    }
    // On Pages the static files (fonts) are served through the ASSETS binding.
    if (env.ASSETS && url.pathname.startsWith('/font/')) return env.ASSETS.fetch(req);
    return new Response('Not found', { status: 404 });
  },
};
