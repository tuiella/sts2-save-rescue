// Slay the Spire 2 record recovery: everything is computed here, in the browser. No file leaves the machine.
// Works on plain data so the same file runs under Node for tests.
(function (root) {
'use strict';

// Warnings are worded through the page's translator when there is one (window.RescueT); without it they stay Korean.
const tr = (text, ...a) => (typeof globalThis.RescueT === 'function' ? globalThis.RescueT(text, ...a) : text.replace(/\{(\d)\}/g, (_, n) => a[n]));
const FLAT = ['total_wins', 'total_losses', 'fastest_win_time', 'best_win_streak', 'current_streak', 'badges'];
const BUCKETS = ['standard_stats', 'standard_stats_multiplayer', 'blitz_stats', 'blitz_stats_multiplayer', 'dread_stats', 'dread_stats_multiplayer'];
const ID_KEYS = ['id', 'character', 'ancient_id', 'encounter_id', 'enemy_id'];
const HAW = 'highest_ascension_won';
const BIG = '@@BIG';
const REPLAY = 'replay';

/** Pieces other than the per-character records: which top-level fields belong together. */
const GROUPS = [
  { key: 'unlocks', name: '해금 (시대·업적)', fields: ['epochs', 'unlocked_achievements', 'total_unlocks', 'pending_character_unlock'], count: p => len(p.epochs), unit: '시대' },
  { key: 'seen', name: '도감 (카드·유물·포션·이벤트)', fields: ['discovered_cards', 'discovered_relics', 'discovered_potions', 'discovered_events', 'discovered_acts'], count: p => len(p.discovered_cards) + len(p.discovered_relics) + len(p.discovered_potions) + len(p.discovered_events), unit: '개' },
  { key: 'stats', name: '카드·전투 통계', fields: ['card_stats', 'encounter_stats', 'enemy_stats', 'ancient_stats'], count: p => len(p.card_stats) + len(p.encounter_stats) + len(p.enemy_stats), unit: '항목' },
  { key: 'totals', name: '누적 수치 (플레이 시간 등)', fields: ['total_playtime', 'floors_climbed', 'architect_damage', 'wongo_points', 'test_subject_kills', 'current_score'], count: p => Math.round(num(p.total_playtime) / 3600), unit: '시간' },
];
const len = a => (Array.isArray(a) ? a.length : 0);
const num = v => (typeof v === 'number' ? v : 0);
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

// ---- reading -------------------------------------------------------------------------------------------------

/** Steam ids do not fit a JavaScript number; they are carried as marked strings and written back as numbers. */
function parse(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  return JSON.parse(text.replace(/([:\[,]\s*)(-?\d{16,})(?=\s*[,\]}])/g, '$1"' + BIG + '$2"'));
}
function stringify(obj) {
  return JSON.stringify(obj, null, 2).replace(new RegExp('"' + BIG + '(-?\\d+)"', 'g'), '$1');
}
const idStr = v => (typeof v === 'string' ? (v.startsWith(BIG) ? v.slice(BIG.length) : v) : String(v));
function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return text.length + ':' + (h >>> 0).toString(16);
}
const norm = p => p.replace(/\\/g, '/');
const dirOf = p => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const baseOf = p => p.slice(p.lastIndexOf('/') + 1);

/** Which of the picked files are worth reading at all. */
/** The rescue tool notes here when it rewrote a save file, because it leaves the file's own date unchanged. */
const LEDGER = 'rescue-written.json';
function wanted(path, size) {
  const name = baseOf(norm(path)).toLowerCase();
  if (size > 8 * 1024 * 1024 || size === 0) return null;
  if (/^\d+\.run(\.backup)?$/.test(name)) return 'run';
  if (name === LEDGER) return 'ledger';
  if (name.includes('progress') && /\.(save|backup|corrupt|bak|json|pre-repair)$/.test(name)) return 'progress';
  return null;
}

/**
 * files: [{ path, text, lastModified }] (only those `wanted` accepted).
 * Returns { sources, runs, account, skipped, tooNew }.
 */
function scan(files) {
  const byHash = new Map(), runs = new Map(), skipped = [], accounts = new Map();
  let tooNew = 0;
  const runDirs = new Map(); // history dir -> Set of run names
  const written = new Map(); // content hash -> when the rescue tool wrote that content
  for (const f of files) {
    const path = norm(f.path), kind = wanted(path, f.text.length);
    const acct = /(?:^|\/)(?:steam|default)\/(\d{5,})\//.exec(path);
    if (acct) accounts.set(acct[1], (accounts.get(acct[1]) || 0) + 1);
    if (kind === 'run') {
      const name = baseOf(path).replace(/\.backup$/, '');
      const dir = dirOf(path);
      if (!runDirs.has(dir)) runDirs.set(dir, new Set());
      runDirs.get(dir).add(name);
      const had = runs.get(name);
      if (had && had.text.length >= f.text.length) { had.paths.push(path); continue; }
      try {
        const data = parse(f.text);
        if (!Array.isArray(data.players) || typeof data.win !== 'boolean') throw new Error('not a run');
        runs.set(name, { name, start: Number(name.split('.')[0]), data, text: f.text, paths: (had ? had.paths : []).concat(path) });
      } catch (e) { if (!had) skipped.push({ path, why: '읽을 수 없는 판 기록' }); }
    } else if (kind === 'ledger') {
      try {
        const led = parse(f.text), at = Number(led.time) || 0;
        for (const x of Array.isArray(led.files) ? led.files : []) if (isObj(x) && typeof x.id === 'string' && at > 0) written.set(x.id, Math.max(at, written.get(x.id) || 0));
      } catch (e) { /* a note that cannot be read changes nothing */ }
    } else if (kind === 'progress') {
      let data;
      try { data = parse(f.text); } catch (e) { skipped.push({ path, why: '깨진 파일' }); continue; }
      if (!isObj(data) || !Array.isArray(data.character_stats) || typeof data.schema_version !== 'number') { skipped.push({ path, why: '진행도 파일이 아님' }); continue; }
      // A format newer than this page knows would be woven wrongly: it is left out and reported, and the page stops.
      if (data.schema_version > NEWEST) { tooNew = Math.max(tooNew, data.schema_version); skipped.push({ path, why: '이 도구가 모르는 새 게임 버전 (v' + data.schema_version + ')' }); continue; }
      if (data.schema_version < 20) { skipped.push({ path, why: '게임의 진행도 형식이 아님 (v' + data.schema_version + ')' }); continue; }
      const h = hash(f.text.replace(/\s+/g, ''));
      const had = byHash.get(h);
      if (had) { had.paths.push(path); had.lastModified = Math.min(had.lastModified, f.lastModified || had.lastModified); continue; }
      byHash.set(h, { hash: h, paths: [path], data, schema: data.schema_version, lastModified: f.lastModified || 0 });
    }
  }
  const sources = [...byHash.values()];
  for (const s of sources) {
    // The run folder next to any copy of this file tells up to when its records were counted.
    let newest = 0, sibling = null;
    for (const p of s.paths) {
      const set = runDirs.get(dirOf(p) + '/history');
      if (!set) continue;
      for (const n of set) newest = Math.max(newest, Number(n.split('.')[0]) || 0);
      if (!sibling || set.size > sibling.size) sibling = set;
    }
    s.history = sibling;                                  // Set of run names, or null
    s.until = sibling && newest ? newest : Math.floor(s.lastModified / 1000);
    if (!(sibling && newest)) {
      // With no run folder beside it only the file's date is left, and that date can be older than the contents:
      // the rescue tool keeps the old date when it rewrites a file. What is inside cannot be older than itself.
      for (const e of Array.isArray(s.data.epochs) ? s.data.epochs : []) if (isObj(e) && num(e.obtain_date) < 4e9) s.until = Math.max(s.until, num(e.obtain_date));
      s.until = Math.max(s.until, written.get(s.hash) || 0);
    }
    s.untilFrom = sibling && newest ? 'runs' : 'file';
    s.uniqueId = typeof s.data.unique_id === 'string' ? s.data.unique_id : '';
  }
  sources.sort((a, b) => a.until - b.until || a.lastModified - b.lastModified);
  sources.forEach((s, i) => { s.id = 's' + i; s.label = String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : ''); });
  let account = [...accounts.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || '';
  if (!account) {
    const seen = new Map();
    for (const r of runs.values()) if (r.data.players.length > 1) for (const p of r.data.players) seen.set(idStr(p.id), (seen.get(idStr(p.id)) || 0) + 1);
    account = [...seen.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0])[0] || '';
  }
  return { sources, runs, account, skipped, tooNew };
}

// ---- schema --------------------------------------------------------------------------------------------------

function renameIds(node, map) {
  if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) { if (typeof node[i] === 'string' && map[node[i]]) node[i] = map[node[i]]; else renameIds(node[i], map); } }
  else if (isObj(node)) { for (const k of Object.keys(node)) { if (typeof node[k] === 'string' && map[node[k]]) node[k] = map[node[k]]; else renameIds(node[k], map); } }
}
/** The newest progress format this page knows. */
const NEWEST = 27;
/** The order the game hands out its score unlocks in (EpochModel.AgnosticUnlocks). */
const UNLOCK_ORDER = ['COLORLESS1', 'RELIC1', 'POTION1', 'UNDERDOCKS', 'COLORLESS2', 'RELIC2', 'POTION2', 'ACT2_B', 'COLORLESS3', 'RELIC3', 'ACT3_B',
  'COLORLESS4', 'RELIC4', 'EVENT1', 'COLORLESS5', 'RELIC5', 'EVENT2', 'EVENT3'].map(x => x + '_EPOCH');
const GONE_ENEMIES = ['MONSTER.OSTY', 'MONSTER.PAELS_LEGION', 'MONSTER.BYRDPIP'];
/** The game's own steps (ProgressSaveV20ToV21 .. V26ToV27). */
const STEPS = {
  20: p => { },
  21: p => { if (Array.isArray(p.enemy_stats)) p.enemy_stats = p.enemy_stats.filter(e => !(isObj(e) && GONE_ENEMIES.includes(e.enemy_id))); },
  22: p => { renameIds(p, { 'CARD.SCARE': 'CARD.SIDESTEP' }); },
  23: p => {
    // Unlocks the score had already earned but the timeline never showed. The game stamps them with the moment it
    // converts the file; the file's own latest date is used here so that the same file always converts the same way.
    if (!Array.isArray(p.epochs) || !Number.isInteger(p.total_unlocks)) return;
    const when = p.epochs.reduce((m, e) => Math.max(m, isObj(e) ? num(e.obtain_date) : 0), 0);
    for (let i = 0; i < Math.min(p.total_unlocks, UNLOCK_ORDER.length); i++) {
      const e = p.epochs.find(x => isObj(x) && x.id === UNLOCK_ORDER[i]);
      if (!e) p.epochs.push({ id: UNLOCK_ORDER[i], obtain_date: when, state: 'obtained_no_slot' });
      else if (e.state === 'not_obtained') { e.state = 'obtained'; e.obtain_date = when; }
    }
  },
  24: p => { renameIds(p, { 'CARD.RAPID_SHOT': 'CARD.TWIN_SHOT' }); },
  25: p => { for (const c of p.character_stats) { const m = num(c.max_ascension); c[HAW] = m === 10 ? 10 : Math.max(m - 1, 0); } },
  26: p => { for (const c of p.character_stats) { const b = {}; for (const k of FLAT) { if (c[k] !== undefined && c[k] !== null) b[k] = c[k]; delete c[k]; } c.standard_stats = b; } },
};
function canMigrate(from, to) { for (let v = from; v < to; v++) if (!STEPS[v]) return false; return from <= to; }
function migrate(data, to) {
  const p = clone(data);
  for (let v = p.schema_version; v < to; v++) { STEPS[v](p); p.schema_version = v + 1; }
  return p;
}

// ---- records -------------------------------------------------------------------------------------------------

const emptyBucket = () => ({ badges: [], best_win_streak: 0, current_streak: 0, fastest_win_time: -1, total_losses: 0, total_wins: 0 });
const bucketNames = schema => (schema >= 27 ? BUCKETS : ['']);
function getBucket(ch, name) {
  if (name !== '') return isObj(ch[name]) ? ch[name] : null;
  const b = {}; for (const k of FLAT) if (ch[k] !== undefined) b[k] = ch[k];
  return b;
}
function setBucket(ch, name, b) { if (name !== '') ch[name] = b; else for (const k of FLAT) ch[k] = b[k]; }
function games(ch, schema) {
  let w = 0, l = 0;
  for (const n of bucketNames(schema)) { const b = getBucket(ch, n); if (b) { w += num(b.total_wins); l += num(b.total_losses); } }
  return { w, l };
}
/** The local player's entry in a run, the way the game looks it up. */
function mine(run, account) {
  const ps = run.players;
  if (ps.length === 1) return ps[0];
  return ps.find(p => idStr(p.id) === account) || null;
}
function runMode(run) { return String(run.game_mode || 'standard').toLowerCase(); }
function counts(run) { const m = runMode(run); return m !== 'daily' && m !== 'custom' && run.is_custom_game !== true; }

/** Mirrors ProgressSaveManager.UpdateWithRunData for the win/loss records. */
function applyRun(ch, run, me, schema) {
  const mode = runMode(run), solo = run.players.length === 1;
  const name = schema >= 27 ? (mode === 'blitz' || mode === 'dread' ? mode : 'standard') + '_stats' + (solo ? '' : '_multiplayer') : '';
  const b = Object.assign(emptyBucket(), getBucket(ch, name) || {});
  if (!Array.isArray(b.badges)) b.badges = [];
  if (run.win) {
    b.total_wins = num(b.total_wins) + 1;
    b.current_streak = num(b.current_streak) + 1;
    b.best_win_streak = Math.max(num(b.best_win_streak), b.current_streak);
    const t = num(run.run_time);
    if (!(b.fastest_win_time >= 0) || b.fastest_win_time > t) b.fastest_win_time = t;
    if (schema >= 26 && solo && mode !== 'blitz') ch[HAW] = Math.max(num(ch[HAW]), num(run.ascension));
  } else {
    b.total_losses = num(b.total_losses) + 1;
    b.current_streak = 0;
  }
  for (const e of Array.isArray(me.badges) ? me.badges : []) {
    const same = b.badges.find(x => x.id === e.id && x.rarity === e.rarity);
    if (same) same.count = num(same.count) + 1; else b.badges.push({ count: 1, id: e.id, rarity: e.rarity });
  }
  setBucket(ch, name, b);
}

// ---- what the runs show the player has seen ----------------------------------------------------------------

/** Ids the game has renamed since (SharedMigrationHelper). */
const RENAMED = { 'CARD.PREPARE': 'CARD.PREPARED', 'CARD.SCARE': 'CARD.SIDESTEP', 'CARD.RAPID_SHOT': 'CARD.TWIN_SHOT' };
const SEEN = [['cards', 'discovered_cards', 'CARD.', '카드', '장'], ['relics', 'discovered_relics', 'RELIC.', '유물', '개'], ['potions', 'discovered_potions', 'POTION.', '포션', '개'],
  ['events', 'discovered_events', 'EVENT.', '이벤트', '개'], ['acts', 'discovered_acts', 'ACT.', '막', '개']];
/**
 * Adds to `out` what one run proves the player has met. Acts and events follow ProgressSaveManager.UpdateWithRunData
 * exactly. Cards, relics and potions are marked by the game the moment they are drawn on screen, which a run file
 * does not record; what it does record (the deck, what was offered, bought, used) is a part of that. The options an
 * ancient offers are left out: they are kept as text keys, and the ones not taken were never marked.
 */
function seenInRun(run, account, out) {
  const me = mine(run, account);
  if (!me) return;
  const acts = Array.isArray(run.acts) ? run.acts : [], hist = Array.isArray(run.map_point_history) ? run.map_point_history : [];
  for (let i = 0; i < hist.length && i < acts.length; i++) { const id = isObj(acts[i]) ? acts[i].id : acts[i]; if (typeof id === 'string') out.acts.add(id); }
  const walk = v => {
    if (typeof v === 'string') { const id = RENAMED[v] || v; for (const [k, , prefix] of SEEN) if (k !== 'events' && k !== 'acts' && id.startsWith(prefix) && id.length > prefix.length) out[k].add(id); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (isObj(v)) {
      for (const k of Object.keys(v)) walk(v[k]);
    }
  };
  walk(me);
  for (const act of hist) for (const point of Array.isArray(act) ? act : []) {
    if (!isObj(point)) continue;
    const room = Array.isArray(point.rooms) ? point.rooms.find(r => isObj(r) && r.room_type === 'event') : null;
    const ev = room ? room.model_id : (Array.isArray(point.room_types) && point.room_types.includes('event') ? point.model_id : null);
    if (typeof ev === 'string' && ev.startsWith('EVENT.')) out.events.add(ev);
    for (const st of Array.isArray(point.player_stats) ? point.player_stats : []) if (isObj(st) && idStr(st.player_id) === idStr(me.id)) walk(st);
  }
}
/** Puts what the runs show into the lists of the woven file. Returns how many of each were new. */
function addSeen(state, progress) {
  const out = { cards: new Set(), relics: new Set(), potions: new Set(), events: new Set(), acts: new Set() }, added = {};
  for (const r of state.runs.values()) seenInRun(r.data, state.account, out);
  for (const [k, field] of SEEN) {
    const list = Array.isArray(progress[field]) ? progress[field] : (progress[field] = []);
    const have = new Set(list);
    added[k] = 0;
    for (const id of [...out[k]].sort()) if (!have.has(id)) { list.push(id); added[k]++; }
  }
  return added;
}

// ---- joining -------------------------------------------------------------------------------------------------

const liveWins = k => k.startsWith('preferred') || k.startsWith('current') || k === 'schema_version' || k === 'fastest_win_time';
function findKey(a, b) {
  const unique = (arr, k) => { const s = new Set(); for (const x of arr) { if (!isObj(x) || typeof x[k] !== 'string' || s.has(x[k])) return false; s.add(x[k]); } return true; };
  const works = k => unique(a, k) && unique(b, k);
  for (const k of ID_KEYS) if (works(k)) return k;
  const first = a.concat(b).find(isObj);
  return first ? Object.keys(first).find(works) || null : null;
}
/** r is the older file, l the newer one. The newer wins, totals never go down, what only one has is kept. */
function overlay(r, l, key) {
  if (l === null || l === undefined) return r === undefined ? l : clone(r);   // an empty entry stays an empty entry
  if (r === null || r === undefined) return clone(l);
  if (isObj(r) && isObj(l)) {
    const o = {};
    for (const k of Object.keys(l)) o[k] = overlay(r[k], l[k], k);
    for (const k of Object.keys(r)) if (!(k in l)) o[k] = clone(r[k]);
    return o;
  }
  if (Array.isArray(r) && Array.isArray(l)) {
    if (r.length + l.length > 0 && r.concat(l).every(isObj)) {
      const id = findKey(r, l);
      if (!id) return clone(l.length ? l : r);
      const byId = new Map(r.map(x => [x[id], x])), seen = new Set(), a = [];
      for (const x of l) { seen.add(x[id]); a.push(overlay(byId.get(x[id]), x, key)); }
      for (const x of r) if (!seen.has(x[id])) a.push(clone(x));
      return a;
    }
    const have = new Set(l.map(x => JSON.stringify(x))), a = clone(l);
    for (const x of r) { const s = JSON.stringify(x); if (!have.has(s)) { have.add(s); a.push(clone(x)); } }
    return a;
  }
  if (typeof r === 'number' && typeof l === 'number' && !liveWins(key)) return Math.max(r, l);
  return clone(l);
}

/**
 * One cell of the weave: character `id` taken from source `s` (or rebuilt from runs only when s === REPLAY).
 * Returns the character entry with its records, and how it was reached.
 */
function candidate(state, schema, migrated, id, s, opts) {
  const all = [...state.runs.values()].sort((a, b) => a.start - b.start);
  const isMine = r => { const me = counts(r.data) ? mine(r.data, state.account) : null; return me && me.character === id ? me : null; };
  let ch, base = { w: 0, l: 0 }, picked, odd = false;
  if (s === REPLAY) {
    ch = { id };
    for (const n of bucketNames(schema)) setBucket(ch, n, emptyBucket());
    if (schema >= 26) ch[HAW] = 0;
    picked = all;
  } else {
    const src = migrated.get(s.id).character_stats.find(c => c.id === id);
    if (!src) return null;
    ch = clone(src);
    base = games(ch, schema);
    odd = looksEdited(ch, schema);
    // Runs newer than this file's last counted run; optionally also older ones its own run folder never had.
    picked = all.filter(r => r.start > s.until || (opts.addOlderMissing && s.history && !s.history.has(r.name)));
  }
  let added = 0;
  for (const r of picked) { const me = isMine(r); if (me) { applyRun(ch, r.data, me, schema); added++; } }
  return { ch, base, added, odd, total: games(ch, schema) };
}

/**
 * The game sets the fastest win time on every win, so wins without one were not written by the game: someone or
 * something edited the file. Such a record is never the automatic choice.
 */
function looksEdited(ch, schema) {
  for (const n of bucketNames(schema)) { const b = getBucket(ch, n); if (b && num(b.total_wins) > 0 && !(num(b.fastest_win_time) > 0)) return true; }
  return false;
}

/**
 * choices: { include: {sourceId: bool}, chars: {charId: sourceId | 'replay' | 'auto'}, groups: {key: 'merge' | sourceId},
 *            addOlderMissing: bool }
 * Returns { progress, schema, rows, groups, warnings, used }.
 */
function weave(state, choices) {
  const warnings = [];
  let used = state.sources.filter(s => choices.include[s.id] !== false);
  if (!used.length) return { progress: null, rows: [], groups: [], warnings: [tr('고른 진행도 파일이 없습니다.')], used };
  const schema = Math.max(...used.map(s => s.schema));
  for (const s of used) if (!canMigrate(s.schema, schema)) warnings.push(tr('{0}: 형식 v{1}은(는) v{2}(으)로 바꿀 수 없어 제외했습니다.', s.label, s.schema, schema));
  used = used.filter(s => canMigrate(s.schema, schema));
  const migrated = new Map(used.map(s => [s.id, migrate(s.data, schema)]));
  const ids = new Set(used.map(s => s.uniqueId).filter(Boolean));
  if (ids.size > 1) warnings.push(tr('서로 다른 프로필에서 나온 파일이 섞여 있습니다. 같은 프로필의 것만 남기려면 위 목록에서 빼 주세요.'));

  let progress = null;
  for (const s of used) progress = progress ? overlay(progress, migrated.get(s.id), '') : clone(migrated.get(s.id));
  progress.schema_version = schema;

  const groups = GROUPS.map(g => {
    const pick = choices.groups[g.key] || 'merge';
    const from = pick === 'merge' ? null : migrated.get(pick);
    if (from) for (const f of g.fields) { if (from[f] !== undefined) progress[f] = clone(from[f]); else delete progress[f]; }
    return { key: g.key, name: g.name, unit: g.unit, pick: from ? pick : 'merge', merged: g.count(progress), cells: used.map(s => ({ source: s.id, value: g.count(migrated.get(s.id)) })) };
  });

  // The picture book is topped up from the runs unless one file was picked to be taken as it is.
  let fromRuns = null;
  if ((choices.groups.seen || 'merge') === 'merge' && choices.seenFromRuns !== false) {
    fromRuns = addSeen(state, progress);
    const g = groups.find(x => x.key === 'seen'), spec = GROUPS.find(x => x.key === 'seen');
    if (g) g.merged = spec.count(progress);
    const parts = SEEN.filter(x => fromRuns[x[0]] > 0).map(x => tr(x[3] + ' {0}' + x[4], fromRuns[x[0]]));
    if (parts.length) warnings.push(tr('판 기록에서 도감에 빠져 있던 항목을 찾아 넣었습니다: {0}', parts.join(', ')));
  }

  const rows = [], edited = new Set();
  for (const out of progress.character_stats) {
    const id = out.id, cells = [];
    for (const s of used) { const c = candidate(state, schema, migrated, id, s, choices); cells.push(c ? Object.assign(c, { source: s.id }) : { source: s.id, missing: true }); }
    const replay = Object.assign(candidate(state, schema, migrated, id, REPLAY, choices), { source: REPLAY });
    // Auto: the richest record among the files wins.
    const real = cells.filter(c => !c.missing);
    let best = null;
    for (const c of real) { if (c.odd) { edited.add(c.source); continue; } const n = c.total.w + c.total.l; if (!best || n >= best.total.w + best.total.l) best = c; }
    // The run folder usually holds runs the game never counted (other modes, other installs), so a rebuild is only
    // preferred when the files have lost most of the record: less than half of what the runs alone add up to.
    if (!best || (best.total.w + best.total.l) * 2 < replay.total.w + replay.total.l) best = replay;
    const want = choices.chars[id] || 'auto';
    const chosen = want === 'auto' ? best : (want === REPLAY ? replay : real.find(c => c.source === want) || best);
    for (const n of bucketNames(schema)) { const b = getBucket(chosen.ch, n); if (b) setBucket(out, n, clone(b)); }
    if (schema >= 27) for (const k of FLAT) delete out[k];
    if (schema >= 26) {
      // Files that never stored this value only carry a guess made on migration; prefer the stored ones.
      const stored = used.filter(s => s.schema >= 26).map(s => migrated.get(s.id).character_stats.find(c => c.id === id)).filter(Boolean).map(c => num(c[HAW]));
      out[HAW] = Math.max(stored.length ? Math.max(...stored) : num(out[HAW]), num(chosen.ch[HAW]));
    }
    const t = games(out, schema);
    if (t.w + t.l > 0 || real.some(c => c.base.w + c.base.l > 0)) rows.push({ id, cells, replay, chosen: chosen.source, auto: best.source, total: t });
  }
  for (const s of used) if (edited.has(s.id)) warnings.push(tr('{0}: 게임이 쓴 것이 아닌, 손으로 고친 흔적이 있는 승패 기록이 있어 추천에서 뺐습니다. (이긴 기록은 있는데 최단 승리 시간이 없음)', s.label));
  return { progress, schema, rows, groups, warnings, used, fromRuns };
}

// ---- export --------------------------------------------------------------------------------------------------

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** entries: [{ name, text }] -> Uint8Array of a zip without compression (names in UTF-8). */
function zip(entries) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  for (const e of entries) {
    const name = enc.encode(e.name), data = enc.encode(e.text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true);
    h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  const all = parts.concat(central, [new Uint8Array(end.buffer)]);
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

/** dest: { modded: bool, profile: 1..3 }. Returns { entries, folder }. */
function exportFiles(state, result, dest) {
  const folder = (dest.modded ? 'modded/' : '') + 'profile' + dest.profile;
  const text = stringify(result.progress);
  parse(text); // never hand out something that does not read back
  const entries = [{ name: folder + '/saves/progress.save', text }, { name: folder + '/saves/progress.save.backup', text }];
  for (const r of [...state.runs.values()].sort((a, b) => a.start - b.start)) entries.push({ name: folder + '/saves/history/' + r.name, text: r.text });
  return { entries, folder };
}

const api = { scan, weave, exportFiles, zip, parse, stringify, wanted, games, GROUPS, REPLAY, BUCKETS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rescue = api;
})(typeof self !== 'undefined' ? self : this);
