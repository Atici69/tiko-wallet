// Tiko Wallet — i18n motoru
// Türkçe kaynak metinleri çalışma anında çevirir; dinamik içeriği izler.
import DICT_A from './dict-a.js';
import DICT_B from './dict-b.js';
import DICT_C from './dict-c.js';
import DICT_D from './dict-d.js';

export const LANGS = [
  { code: 'tr', label: 'Türkçe', dir: 'ltr' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' }
];
const CODES = LANGS.map((l) => l.code);
const DICT = Object.assign({}, DICT_A, DICT_B, DICT_C, DICT_D);
const STORE_KEY = 'tiko.lang';

function detectLang() {
  let saved = '';
  try { saved = localStorage.getItem(STORE_KEY) || ''; } catch {}
  if (CODES.includes(saved)) return saved;
  const nav = ((typeof navigator !== 'undefined' && navigator.language) || 'tr').toLowerCase();
  const base = nav.split('-')[0];
  if (base === 'tr') return 'tr';
  if (CODES.includes(base)) return base;
  if (nav.startsWith('ar')) return 'ar';
  if (nav.startsWith('hi')) return 'hi';
  return 'tr';
}

let lang = detectLang();

export function getLang() { return lang; }

export function t(text) {
  if (text == null) return text;
  const src = String(text);
  if (lang === 'tr') return src;
  const key = src.trim();
  const entry = DICT[key];
  if (entry && entry[lang]) {
    const lead = src.match(/^\s*/)[0];
    const trail = src.match(/\s*$/)[0];
    return lead + entry[lang] + trail;
  }
  const dyn = translateDynamic(key);
  if (dyn != null) {
    const lead = src.match(/^\s*/)[0];
    const trail = src.match(/\s*$/)[0];
    return lead + dyn + trail;
  }
  return src;
}

// Zaman ve sayı kalıpları (dinamik metinler)
const TIME_UNITS = {
  dk: { en: 'min', de: 'Min.', fr: 'min', ar: 'د', hi: 'मि' },
  sa: { en: 'h', de: 'Std.', fr: 'h', ar: 'س', hi: 'घं' },
  gün: { en: 'd', de: 'T.', fr: 'j', ar: 'ي', hi: 'दिन' },
  hafta: { en: 'w', de: 'Wo.', fr: 'sem.', ar: 'أسبوع', hi: 'सप्ताह' },
  ay: { en: 'mo', de: 'Mon.', fr: 'mois', ar: 'شهر', hi: 'माह' },
  yıl: { en: 'y', de: 'J.', fr: 'an', ar: 'سنة', hi: 'वर्ष' }
};
const AGO = { en: 'ago', de: '', fr: '', ar: '', hi: 'पहले' };
const AGO_PREFIX = { fr: 'il y a', de: 'vor', ar: 'قبل', en: null, hi: null };

function translateDynamic(s) {
  if (lang === 'tr') return null;
  let m = s.match(/^(\d[\d.,]*)\s*(dk|sa|gün|hafta|ay|yıl)\s*önce$/);
  if (m) {
    const n = m[1], u = TIME_UNITS[m[2]][lang];
    const pre = AGO_PREFIX[lang];
    if (pre) return `${pre} ${n} ${u}`;
    return `${n} ${u} ${AGO[lang]}`;
  }
  m = s.match(/^(\d[\d.,]*)\s*kelime$/);
  if (m) {
    const n = m[1];
    if (lang === 'ar') return `${n} كلمة`;
    if (lang === 'hi') return `${n} शब्द`;
    if (lang === 'de') return `${n} Wörter`;
    if (lang === 'fr') return `${n} mots`;
    return `${n} words`;
  }
  m = s.match(/^(\d[\d.,]*)\s*saniye$/);
  if (m) {
    const n = m[1];
    return { en: `${n} seconds`, de: `${n} Sekunden`, fr: `${n} secondes`, ar: `${n} ثانية`, hi: `${n} सेकंड` }[lang];
  }
  m = s.match(/^(\d[\d.,]*)\s*kelime\s*kaldı$/);
  if (m) {
    const n = m[1];
    return { en: `${n} words left`, de: `${n} Wörter übrig`, fr: `${n} mots restants`, ar: `بقي ${n} كلمة`, hi: `${n} शब्द शेष` }[lang];
  }
  return null;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'KBD', 'SAMP']);
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const originals = new WeakMap();
let observing = false;

function originalText(node) {
  const rec = originals.get(node);
  return rec ? rec.text : null;
}

function translateTextNode(node) {
  if (!node || !node.nodeValue || !node.nodeValue.trim()) return;
  const parent = node.parentElement;
  if (!parent || SKIP_TAGS.has(parent.tagName)) return;
  if (parent.isContentEditable) return;
  let rec = originals.get(node);
  if (!rec) {
    rec = { text: node.nodeValue };
    originals.set(node, rec);
  }
  const next = t(rec.text);
  if (node.nodeValue !== next) node.nodeValue = next;
}

function translateAttributes(el) {
  let rec = originals.get(el);
  if (!rec) { rec = { attrs: {} }; originals.set(el, rec); }
  if (!rec.attrs) rec.attrs = {};
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    if (!(attr in rec.attrs)) rec.attrs[attr] = el.getAttribute(attr);
    const next = t(rec.attrs[attr]);
    if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
  }
}

function translateTree(root) {
  if (!root || typeof document === 'undefined') return;
  if (root.nodeType === 3) { translateTextNode(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) {
    if (SKIP_TAGS.has(root.tagName)) return;
    translateAttributes(root);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(n) {
      if (n.nodeType === 1) {
        if (SKIP_TAGS.has(n.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === 3) translateTextNode(n);
    else translateAttributes(n);
    n = walker.nextNode();
  }
}

function applyDirection() {
  if (typeof document === 'undefined') return;
  const meta = LANGS.find((l) => l.code === lang) || LANGS[0];
  document.documentElement.lang = lang;
  document.documentElement.dir = meta.dir;
  document.documentElement.classList.toggle('rtl', meta.dir === 'rtl');
}

export function setLang(code, { persist = true } = {}) {
  if (!CODES.includes(code)) return;
  lang = code;
  if (persist) { try { localStorage.setItem(STORE_KEY, code); } catch {} }
  applyDirection();
  if (typeof document !== 'undefined' && document.body) translateTree(document.body);
  applyTitle();
  syncSwitcher();
}

const FLAGS = {
  tr: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#E30A17"/><circle cx="9.4" cy="12" r="5.1" fill="#fff"/><circle cx="10.9" cy="12" r="4.1" fill="#E30A17"/><path d="M16.3 9.4l.93 2.44 2.6.1-2.06 1.66.73 2.5-2.2-1.45-2.2 1.45.73-2.5-2.06-1.66 2.6-.1z" fill="#fff"/></svg>`,
  en: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#012169"/><path d="M0 0l24 24M24 0L0 24" stroke="#fff" stroke-width="4.8"/><path d="M0 0l24 24M24 0L0 24" stroke="#C8102E" stroke-width="2"/><path d="M12 0v24M0 12h24" stroke="#fff" stroke-width="7"/><path d="M12 0v24M0 12h24" stroke="#C8102E" stroke-width="4"/></svg>`,
  de: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#000"/><rect y="8" width="24" height="8" fill="#DD0000"/><rect y="16" width="24" height="8" fill="#FFCE00"/></svg>`,
  fr: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><rect width="8" height="24" fill="#002395"/><rect x="16" width="8" height="24" fill="#ED2939"/></svg>`,
  ar: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#006C35"/><rect x="4" y="10" width="16" height="2.1" fill="#fff"/><rect x="4" y="14" width="11" height="1.6" fill="#fff"/></svg>`,
  hi: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="#fff"/><rect width="24" height="8" fill="#FF9933"/><rect y="16" width="24" height="8" fill="#138808"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="#000080" stroke-width="1.1"/><circle cx="12" cy="12" r="0.9" fill="#000080"/></svg>`
};

function buildSwitcher() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('tiko-lang-switch')) return;
  const wrap = document.createElement('div');
  wrap.id = 'tiko-lang-switch';
  wrap.setAttribute('data-tiko-i18n', '1');
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Language');
  const style = document.createElement('style');
  style.setAttribute('data-tiko-i18n', '1');
  style.textContent = `
    #tiko-lang-switch{position:fixed;bottom:14px;right:14px;z-index:2147483000;display:flex;gap:6px;
      padding:6px;border-radius:999px;background:rgba(10,20,40,.86);border:1px solid rgba(255,255,255,.16);
      backdrop-filter:blur(10px);box-shadow:0 6px 20px rgba(0,0,0,.35);max-width:calc(100vw - 20px);overflow-x:auto;
      direction:ltr;scrollbar-width:none}
    #tiko-lang-switch::-webkit-scrollbar{display:none}
    #tiko-lang-switch .tiko-flag-btn{flex:0 0 auto;width:28px;height:28px;padding:0;border-radius:50%;
      border:0;background:transparent;cursor:pointer;position:relative;border-radius:50%;overflow:hidden;
      box-shadow:0 0 0 1px rgba(255,255,255,.22);transition:transform .15s ease, box-shadow .15s ease}
    #tiko-lang-switch .tiko-flag-btn svg{display:block;width:100%;height:100%}
    #tiko-lang-switch .tiko-flag-btn:hover{transform:translateY(-1px)}
    #tiko-lang-switch .tiko-flag-btn[aria-pressed="true"]{box-shadow:0 0 0 2px #8be5c2, 0 2px 8px rgba(0,0,0,.4)}
    #tiko-lang-switch .tiko-flag-btn:focus-visible{outline:2px solid #8be5c2;outline-offset:2px}
    @media (max-width:420px){#tiko-lang-switch .tiko-flag-btn{width:26px;height:26px}}
  `;
  document.head.appendChild(style);
  LANGS.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tiko-flag-btn';
    b.dataset.lang = l.code;
    b.title = l.label;
    b.setAttribute('aria-label', l.label);
    b.setAttribute('aria-pressed', String(l.code === lang));
    b.innerHTML = FLAGS[l.code] || '';
    b.addEventListener('click', () => setLang(l.code));
    wrap.appendChild(b);
  });
  document.body.appendChild(wrap);
}

function syncSwitcher() {
  if (typeof document === 'undefined') return;
  const wrap = document.getElementById('tiko-lang-switch');
  if (!wrap) return;
  wrap.querySelectorAll('button[data-lang]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  });
}

let startTimer = null;
export function startI18n() {
  if (observing) return;
  observing = true;
  applyDirection();
  if (!document.body) return;
  translateTree(document.body);
  applyTitle();
  buildSwitcher();
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') {
        r.addedNodes.forEach((n) => translateTree(n));
      } else if (r.type === 'characterData') {
        translateTextNode(r.target);
      } else if (r.type === 'attributes') {
        translateAttributes(r.target);
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  // Dil değişiminde yeniden çevir
  window.addEventListener('tiko:lang', (e) => setLang(e.detail));
}

export function tNode(key) { return t(key); }

// Otomatik başlat
if (typeof document !== 'undefined') {
  const boot = () => { startI18n(); };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    startTimer = setTimeout(boot, 0);
  }
}

if (typeof window !== 'undefined') {
  window.tikoI18n = { t, setLang, getLang, startI18n, LANGS };
}

// Sayfa başlığını da çevir
let titleOriginal = null;
function applyTitle() {
  if (typeof document === 'undefined') return;
  if (titleOriginal == null) titleOriginal = document.title;
  const next = t(titleOriginal);
  if (document.title !== next) document.title = next;
}
