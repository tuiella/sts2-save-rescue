// node guard-test.mjs : the guards of the request box, run against a pretend store.
import { pathToFileURL } from 'url';
const w = (await import(pathToFileURL(process.argv[2]).href)).default;
const kv = () => { const m = new Map(); return { m,
  get: async (k, t) => m.has(k) ? (t === 'arrayBuffer' ? m.get(k).v : m.get(k).v) : null,
  getWithMetadata: async k => m.has(k) ? { value: m.get(k).v, metadata: m.get(k).meta } : { value: null },
  put: async (k, v, o = {}) => void m.set(k, { v, meta: o.metadata }),
  delete: async k => void m.delete(k),
  list: async ({ prefix }) => ({ keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([k, x]) => ({ name: k, metadata: x.meta })), list_complete: true }) }; };
let fails = 0; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails++; };
const pack = async (path, marker = 'PDR1') => { const e = new TextEncoder(), p = e.encode(path), h = new DataView(new ArrayBuffer(16));
  h.setUint32(0, p.length, true); h.setFloat64(4, 1, true); h.setUint32(12, 5, true);
  return new Response(new Blob([e.encode(marker), new Uint8Array(h.buffer), p, e.encode('hello')]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); };
const env = { DROP: kv(), UPLOAD_KEY: 'u', ADMIN_KEY: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', PEPPER: 'p', SIGN_KEY: 's', MAX_UPLOADS: '60' };
const call = (path, { ip = '1.1.1.1', method = 'GET', body, headers = {} } = {}, e = env) =>
  w.answer(new Request('https://x' + path, { method, body, headers: { 'cf-connecting-ip': ip, ...headers } }), e);
const up = async (code, body, o = {}, e = env) => { const r = await call('/up?k=u', { method: 'POST', body, ...o, headers: { 'x-group': code, 'x-own': o.own || 'a'.repeat(24), 'x-part': String(o.part || 1), ...(o.headers || {}) } }, e); return [r.status, (await r.json()).error || '']; };
const good = await pack('SlayTheSpire2/steam/1/profile1/saves/progress.save');

check((await up('111111', good))[0] === 200, 'a real save folder is accepted');
check((await up('111112', new TextEncoder().encode('just some junk that is long enough to pass').buffer, { ip: '2.2.2.2' }))[0] === 400, 'junk bytes are refused');
check((await up('111113', await pack('Photos/cat.jpg'), { ip: '2.2.2.2' }))[0] === 400, 'a package of other files is refused');
check((await up('111114', await pack('SlayTheSpire2/x', 'ZZZZ'), { ip: '2.2.2.2' }))[0] === 400, 'a wrong marker is refused');
check(![...env.DROP.m.keys()].some(k => k.startsWith('own:11111') && k !== 'own:111111'), 'refused uploads claim no code');
check(env.DROP.m.get('up:111111-01').meta.who.length === 20 && !JSON.stringify([...env.DROP.m]).includes('1.1.1.1'), 'the address itself is stored nowhere');
check((await up('111111', good, { own: 'b'.repeat(24), ip: '3.3.3.3' }))[0] === 409, 'a code in use cannot be taken by someone else');
for (const c of ['222221', '222222']) await up(c, good);
const r4 = await up('222223', good);
check(r4[0] === 429, 'a fourth code on one day is refused: ' + r4[1]);
check((await up('333331', good, { ip: '4.4.4.4' }))[0] === 200, 'another sender is not affected');
for (let i = 2; i <= 10; i++) await up('111111', good, { part: i });
const before = [...env.DROP.m.keys()].filter(k => k.startsWith('up:')).length;
const r13 = await up('111111', good, { part: 30 });
check(r13[0] === 429 && [...env.DROP.m.keys()].filter(k => k.startsWith('up:')).length === before, 'the 13th part on one day is refused (had ' + before + ')');

const misses = []; for (let i = 0; i < 12; i++) misses.push((await call('/r/' + (900000 + i), { ip: '5.5.5.5' })).status);
check(misses.slice(0, 10).every(s => s === 404) && misses[10] === 429 && misses[11] === 429, 'ten wrong codes, then the door closes: ' + misses.join(' '));
await env.DROP.put('dl:555555:beta', new ArrayBuffer(8), { metadata: { bytes: 8, name: 'x.zip' } });
check((await call('/r/555555', { ip: '5.5.5.5' })).status === 429, 'closed even for a right code');
check((await call('/r/555555', { ip: '6.6.6.6' })).status === 200 && (await call('/r/555555/beta', { ip: '6.6.6.6' })).status === 200, 'a right code opens for someone else');
check((await call('/r', { ip: '5.5.5.5' })).status === 200, 'the page that asks for the code still shows');
const counted = await (await call('/admin/counts?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).json();
check(counted.length === 1 && counted[0].repaired === 1 && counted[0].downloads === 0, 'a repaired file fetched with a code is counted, a wrong code is not: ' + JSON.stringify(counted));

const ban = await call('/admin/ban?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=333331', { method: 'POST' });
check(ban.status === 200 && (await up('333332', good, { ip: '4.4.4.4' }))[0] === 403, 'a blocked sender is refused');
check((await (await call('/admin/bans?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).json())[0].code === '333331', 'the block is listed by its code');
await call('/admin/unban?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=333331', { method: 'POST' });
check((await up('333332', good, { ip: '4.4.4.4' }))[0] === 200, 'and accepted again once unblocked');
check((await call('/admin/ban?id=333331', { method: 'POST' })).status === 404, 'blocking needs the admin key');

// With the person check switched on
const env2 = { ...env, DROP: kv(), TURNSTILE_SECRET: 's', TURNSTILE_SITEKEY: 'k' };
const realFetch = globalThis.fetch; let verdict = false;
globalThis.fetch = async () => new Response(JSON.stringify({ success: verdict }));
check((await up('444441', good, {}, env2))[0] === 403, 'no pass, no upload');
check((await call('/gate?k=u', { method: 'POST', body: 'bad' }, env2)).status === 403, 'a failed check gives no pass');
verdict = true;
const pass = (await (await call('/gate?k=u', { method: 'POST', body: 'tok' }, env2)).json()).pass;
check((await up('444441', good, { headers: { 'x-pass': pass } }, env2))[0] === 200, 'with a pass the upload goes through');
check((await up('444442', good, { ip: '7.7.7.7', headers: { 'x-pass': pass } }, env2))[0] === 403, 'a pass does not work for another sender');
check((await up('444443', good, { headers: { 'x-pass': '9999999999999.' + '0'.repeat(32) } }, env2))[0] === 403, 'a made-up pass is refused');
const page = await (await call('/?k=u', {}, env2)).text();
check(page.includes("SITEKEY = 'k'") && (await (await call('/?k=u')).text()).includes("SITEKEY = ''"), 'the page gets the site key only when the check is on');

// ---- the contact page ----
const msg = async (b, o = {}, e = env) => { const r = await call('/contact/send', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b), ip: '8.8.8.8', ...o }, e); return [r.status, await r.json().catch(() => ({}))]; };
const cp = await (await call('/contact')).text();
check(cp.includes('Contact us') && cp.includes("SITEKEY = ''") && (await (await call('/contact', {}, env2)).text()).includes("SITEKEY = 'k'"), 'the contact page opens without a key');
const m1 = await msg({ text: 'mods do not load', reply: 'me@x', log: 'line1\nline2', lang: 'en' });
const kept = JSON.parse((env.DROP.m.get('msg:' + m1[1].id) || {}).v || '{}');
check(m1[0] === 200 && /^[0-9A-F]{6}$/.test(m1[1].id) && kept.text === 'mods do not load' && kept.reply === 'me@x' && kept.log === 'line1\nline2', 'a message is kept with its log');
check(!JSON.stringify([...env.DROP.m]).includes('8.8.8.8'), 'the address of a message sender is stored nowhere');
check((await msg({ text: 'hi' }))[0] === 400 && (await msg('not json'))[0] === 400 && (await msg({ text: 5, log: {} }))[0] === 400, 'empty or malformed messages are refused');
check((await msg({ text: '', log: 'only a log here' }, { ip: '8.8.4.4' }))[0] === 200, 'a log alone is enough');
check((await msg({ text: 'x'.repeat(1300000) }, { ip: '8.8.4.4' }))[0] === 413, 'an oversized message is refused');
check(JSON.parse(env.DROP.m.get('msg:' + (await msg({ text: 'y'.repeat(9000), reply: 'z'.repeat(500) }, { ip: '8.8.4.5' }))[1].id).v).text.length === 5000, 'long fields are cut');
const many = []; for (let i = 0; i < 6; i++) many.push((await msg({ text: 'again ' + i }, { ip: '9.9.9.9' }))[0]);
check(many.slice(0, 5).every(x => x === 200) && many[5] === 429, 'the sixth message on one day is refused: ' + many.join(' '));
check((await msg({ text: 'needs the check' }, {}, env2))[0] === 403, 'with the check on, a message without a pass is refused');
const g2 = await (await call('/contact/gate', { method: 'POST', body: 'good', ip: '8.8.8.8' }, env2)).json();
check((await msg({ text: 'with a pass' }, { headers: { 'x-pass': g2.pass } }, env2))[0] === 200, 'the contact page gets a pass without a link key, and it works');
check((await call('/gate', { method: 'POST', body: 'good' }, env2)).status === 403, 'the request box still needs its link key for a pass');
const listed = await (await call('/admin/msgs?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).json();
check(listed.some(x => x.id === m1[1].id && x.reply === true && x.log === 11 && !('who' in x && x.who)) && (await call('/admin/msgs?a=wrong')).status === 404, 'the maintainer can list messages; nobody else');
check((await (await call('/admin/msg?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=' + m1[1].id)).json()).text === 'mods do not load', 'and read one');
check((await call('/admin/ban?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=' + m1[1].id, { method: 'POST' })).status === 200 && (await msg({ text: 'me again' }))[0] === 403, 'a sender can be blocked by a message number');
await call('/admin/unban?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=' + m1[1].id, { method: 'POST' });
check((await call('/admin/msg-delete?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=' + m1[1].id, { method: 'POST' })).status === 200 && (await call('/admin/msg?a=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&id=' + m1[1].id)).status === 404, 'and a message can be deleted');

// ---- the three secrets ----
check((await call('/admin/msgs', { headers: { 'x-admin': 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' } })).status === 200, 'the maintainer key also works as a header');
check((await call('/admin/msgs?a=p')).status === 404 && (await call('/admin/msgs?a=s')).status === 404, 'the other two secrets open no door');
check((await call('/admin/msgs?a=', {}, { ...env, ADMIN_KEY: '' })).status === 404 && (await call('/admin/msgs?a=undefined', {}, { ...env, ADMIN_KEY: undefined })).status === 404 && (await call('/admin/msgs?a=short', {}, { ...env, ADMIN_KEY: 'short' })).status === 404, 'no key or a short key set: the doors stay shut');
check((await call('/contact/send', { method: 'POST', body: '{}' }, { ...env, PEPPER: undefined })).status === 503 && (await call('/contact/send', { method: 'POST', body: '{}' }, { ...env, SIGN_KEY: '' })).status === 503, 'without its own secret a job is refused');
const envB = { ...env2, DROP: kv(), ADMIN_KEY: 'b'.repeat(40) };
const gA = await (await call('/contact/gate', { method: 'POST', body: 'good', ip: '8.8.8.8' }, env2)).json(), gB = await (await call('/contact/gate', { method: 'POST', body: 'good', ip: '8.8.8.8' }, envB)).json();
check(gA.pass.split('.')[1].length === 32 && (await msg({ text: 'after a key change' }, { headers: { 'x-pass': gA.pass } }, envB))[0] === 200, 'changing the maintainer key leaves passes and sender values as they were');
globalThis.fetch = realFetch;
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
