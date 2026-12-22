/* Languages for the page. The Korean text in index.html is the source; I18N_DICT (i18n-dict.js) maps each Korean
 * piece to [English, Chinese, Japanese]. A piece with no entry stays Korean. Nothing here talks to a server. */
'use strict';
const I18N = (() => {
  const LANGS = ['ko', 'en', 'zh', 'ja'];
  const HTML_LANG = { ko: 'ko', en: 'en', zh: 'zh-Hans', ja: 'ja' };
  const NAME = { ko: '한국어', en: 'English', zh: '中文', ja: '日本語' };
  const FLAG = {
    ko: '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><g transform="translate(15 10) rotate(33.69)"><path d="M-5 0a5 5 0 0 1 10 0z" fill="#cd2e3a"/><path d="M-5 0a5 5 0 0 0 10 0z" fill="#0047a0"/><circle cx="-2.5" r="2.5" fill="#cd2e3a"/><circle cx="2.5" r="2.5" fill="#0047a0"/><path stroke="#000" stroke-width=".83" fill="none" d="M-7.92 -2.5V2.5M-9.17 -2.5V2.5M-10.42 -2.5V2.5M7.92 -2.5V-.35M7.92 .35V2.5M9.17 -2.5V-.35M9.17 .35V2.5M10.42 -2.5V-.35M10.42 .35V2.5"/></g><g transform="translate(15 10) rotate(-33.69)"><path stroke="#000" stroke-width=".83" fill="none" d="M7.92 -2.5V-.35M7.92 .35V2.5M9.17 -2.5V2.5M10.42 -2.5V-.35M10.42 .35V2.5M-7.92 -2.5V2.5M-9.17 -2.5V-.35M-9.17 .35V2.5M-10.42 -2.5V2.5"/></g></svg>',
    en: '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#b22234"/><path d="M0 3.6h30M0 8.4h30M0 13.2h30M0 18h30" stroke="#fff" stroke-width="1.7"/><rect width="13" height="10.6" fill="#3c3b6e"/><g fill="#fff"><circle cx="2.6" cy="2.4" r=".8"/><circle cx="6.5" cy="2.4" r=".8"/><circle cx="10.4" cy="2.4" r=".8"/><circle cx="4.5" cy="5.3" r=".8"/><circle cx="8.4" cy="5.3" r=".8"/><circle cx="2.6" cy="8.2" r=".8"/><circle cx="6.5" cy="8.2" r=".8"/><circle cx="10.4" cy="8.2" r=".8"/></g></svg>',
    zh: '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#de2910"/><g fill="#ffde00"><path d="M5 2.2l.9 2.7h2.8L6.4 6.6l.9 2.7L5 7.6 2.7 9.3l.9-2.7-2.3-1.7h2.8z"/><circle cx="10" cy="2" r=".9"/><circle cx="12" cy="4" r=".9"/><circle cx="12" cy="7" r=".9"/><circle cx="10" cy="9" r=".9"/></g></svg>',
    ja: '<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/></svg>',
  };
  const D = typeof I18N_DICT === 'object' ? I18N_DICT : {};
  const ATTRS = ['alt', 'aria-label', 'title', 'download'];
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const hasKo = s => /[가-힣]/.test(s);
  const units = [], hooks = [];
  let lang = 'ko';

  const pick = ko => { const e = lang === 'ko' ? null : D[ko]; return (e && e[LANGS.indexOf(lang) - 1]) || ko; };
  /** Text for the current language. {0}, {1}… in the Korean source are filled from the arguments. */
  const t = (ko, ...a) => pick(ko).replace(/\{(\d)\}/g, (_, i) => a[i]);

  // A piece is the smallest element that holds Korean text of its own; inline tags inside it travel with it.
  function collect(el) {
    if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
    for (const a of ATTRS) if (el.hasAttribute(a) && hasKo(el.getAttribute(a))) units.push({ el, attr: a, ko: el.getAttribute(a) });
    if ([...el.childNodes].some(n => n.nodeType === 3 && hasKo(n.nodeValue))) { units.push({ el, ko: norm(el.innerHTML) }); return; }
    for (const c of el.children) collect(c);
  }

  function apply() {
    document.documentElement.lang = HTML_LANG[lang];
    for (const u of units) { if (u.attr) u.el.setAttribute(u.attr, pick(u.ko)); else u.el.innerHTML = pick(u.ko); }
    document.title = pick(titleKo);
    document.querySelectorAll('.langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    for (const h of hooks) h(lang);
  }

  function set(l, remember) {
    if (!LANGS.includes(l)) return;
    lang = l;
    if (remember) try { localStorage.setItem('sts2-lang', l); } catch (e) { /* private mode */ }
    apply();
  }

  function detect() {
    try { const s = localStorage.getItem('sts2-lang'); if (LANGS.includes(s)) return s; } catch (e) { /* private mode */ }
    for (const l of navigator.languages || [navigator.language || '']) { const p = String(l).toLowerCase().slice(0, 2); if (LANGS.includes(p)) return p; }
    return 'en';
  }

  const titleKo = document.title;
  collect(document.body);
  const bar = document.createElement('div');
  bar.className = 'langs'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Language');
  bar.innerHTML = LANGS.map(l => `<button type="button" data-lang="${l}" lang="${HTML_LANG[l]}" title="${NAME[l]}" aria-label="${NAME[l]}" aria-pressed="false">${FLAG[l]}</button>`).join('');
  bar.onclick = e => { const b = e.target.closest('button'); if (b) set(b.dataset.lang, true); };
  (document.querySelector('header .in') || document.body).appendChild(bar);

  return { t, set, get lang() { return lang; }, onChange: h => hooks.push(h), start: () => set(detect(), false),
    /** For checking: Korean pieces that have no translation yet. */
    missing: () => units.map(u => u.ko).filter(k => !D[k]), pieces: () => units.map(u => u.ko) };
})();
