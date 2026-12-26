// Marks every editable piece of a built page so the admin (Website Manager → Pages & content)
// can change it without a rebuild:
//   data-sec="key"  a section or block that can be shown / hidden
//   data-t="key"    a piece of text that can be rewritten (plain text only, set via textContent)
//   data-l="key"    a link or button that can be hidden or pointed somewhere else
// Keys are short hashes of section + text, so an edit made in the admin only ever applies to
// the exact text it was made for. If the source text changes later, the old edit simply stops
// matching (it is never applied to the wrong element).
//
// Zero dependencies: a small tokenizer for the site's own, well-formed templates.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea']);
const TEXT_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'span', 'strong', 'b', 'em', 'a', 'button', 'summary', 'small', 'td', 'th', 'dt', 'dd', 'figcaption', 'div', 'label']);
// Content that is already edited elsewhere in the admin, generated, decorative or animated.
const SKIP_CLASSES = ['reviews', 'faq', 'stats', 'marquee', 'tpl-marquee', 'footer-wordmark', 'auth-msg', 'sr-only', 'review-more', 'skip-link', 'tpl-grid', 'tpl-card', 'letter-paper', 'ft-links'];
const SKIP_ATTRS = ['data-cms', 'data-type', 'data-lines', 'data-year', 'data-review-avg', 'data-review-count', 'data-auth-busy-title', 'data-auth-busy-text', 'data-no-cms', 'data-announce-text', 'data-announce-link'];

export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#123': '{' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (ENT[e] != null) return ENT[e];
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return m;
  });
}
const norm = (s) => decodeEntities(s).replace(/\s+/g, ' ').trim();

function parseAttrs(src) {
  const attrs = {};
  const re = /([^\s=/>]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(src))) attrs[m[1].toLowerCase()] = m[3] ?? m[4] ?? m[5] ?? '';
  return attrs;
}

/** Split HTML into tokens: {type:'tag'|'end'|'text'|'other', raw, name?, attrs?, selfClose?} */
function tokenize(html) {
  const out = [];
  let i = 0;
  while (i < html.length) {
    if (html.startsWith('<!--', i)) {
      const e = html.indexOf('-->', i + 4);
      const end = e < 0 ? html.length : e + 3;
      out.push({ type: 'comment', raw: html.slice(i, end), text: html.slice(i + 4, e < 0 ? html.length : e) });
      i = end;
      continue;
    }
    if (html[i] === '<' && /[a-zA-Z/!]/.test(html[i + 1] || '')) {
      // find the closing ">" outside quotes
      let j = i + 1, q = null;
      for (; j < html.length; j++) {
        const c = html[j];
        if (q) { if (c === q) q = null; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '>') break;
      }
      const raw = html.slice(i, j + 1);
      if (raw[1] === '!') out.push({ type: 'other', raw });
      else if (raw[1] === '/') out.push({ type: 'end', raw, name: raw.slice(2, -1).trim().toLowerCase() });
      else {
        const nm = raw.match(/^<([a-zA-Z0-9-]+)/)[1].toLowerCase();
        const body = raw.slice(1 + nm.length, raw.endsWith('/>') ? -2 : -1);
        const tok = { type: 'tag', raw, name: nm, attrs: parseAttrs(body), selfClose: raw.endsWith('/>') || VOID.has(nm) };
        out.push(tok);
        if (RAW.has(nm)) {
          const close = html.toLowerCase().indexOf(`</${nm}`, j + 1);
          const stop = close < 0 ? html.length : close;
          out.push({ type: 'other', raw: html.slice(j + 1, stop) });
          i = stop;
          continue;
        }
      }
      i = j + 1;
      continue;
    }
    const next = html.indexOf('<', i + 1);
    const end = next < 0 ? html.length : next;
    out.push({ type: 'text', raw: html.slice(i, end) });
    i = end;
  }
  return out;
}

function addAttr(tok, name, value) {
  const at = tok.raw.endsWith('/>') ? tok.raw.length - 2 : tok.raw.length - 1;
  tok.raw = `${tok.raw.slice(0, at)} ${name}="${value}"${tok.raw.slice(at)}`;
}

const titleCase = (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/(Ats|Ai|Faq)/g, (w) => w.toUpperCase());
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/**
 * Tag one built page.
 * @param {string} html  the full page
 * @param {string} page  page key (index, features, …)
 * @returns {{ html: string, sections: object[], texts: object[], links: object[] }}
 */
export function tagPage(html, page) {
  const pk = slug(page);
  const toks = tokenize(html);
  const stack = []; // open elements
  const sections = [];
  const texts = [];
  const links = [];
  let inMain = false;
  let mainDepth = -1;
  let lastComment = '';
  let sectionCount = 0;

  const currentSection = () => {
    for (let k = stack.length - 1; k >= 0; k--) if (stack[k].sec) return stack[k].sec;
    return null;
  };
  const skipped = () => stack.some((e) => e.skip);

  for (let ti = 0; ti < toks.length; ti++) {
    const t = toks[ti];
    if (t.type === 'comment') {
      const c = t.text.trim();
      if (/^[A-Z0-9 &·\-–/]+$/.test(c) && c.length < 40) lastComment = c;
      continue;
    }
    if (t.type === 'tag') {
      const a = t.attrs;
      const cls = (a.class || '').split(/\s+/);
      const el = { name: t.name, tok: t, texts: [], kids: 0, skip: false, sec: null, attrs: a };

      // a section / block that can be shown or hidden
      let secKey = a['data-sec'] || null;
      let secName = a['data-sec-name'] || null;
      if (!secKey && inMain && t.name === 'section' && stack.length === mainDepth + 1) {
        sectionCount++;
        const id = a.id && slug(a.id);
        const fromComment = lastComment && slug(lastComment);
        const base = fromComment || id || (cls.includes('page-hero') ? 'hero' : `section_${sectionCount}`);
        secKey = `${pk}__${base}`;
        secName = lastComment ? titleCase(lastComment) : base === 'hero' ? 'Top banner' : null;
        addAttr(t, 'data-sec', secKey);
      }
      lastComment = '';
      if (secKey) {
        el.sec = { key: secKey, name: secName, page: secKey.startsWith('global') ? 'global' : page, firstHeading: '', order: sections.length, locked: 'data-sec-lock' in a };
        sections.push(el.sec);
      }

      if (
        a['aria-hidden'] === 'true' ||
        t.name === 'svg' || t.name === 'select' ||
        SKIP_ATTRS.some((x) => x in a) ||
        cls.some((c) => SKIP_CLASSES.includes(c))
      ) el.skip = true;

      if (stack.length) stack[stack.length - 1].kids++;
      if (t.name === 'main') { inMain = true; mainDepth = stack.length; }
      if (!t.selfClose) stack.push(el);
      continue;
    }
    if (t.type === 'end') {
      // pop to the matching element (templates are well-formed; this is just defensive)
      let k = stack.length - 1;
      while (k >= 0 && stack[k].name !== t.name) k--;
      if (k < 0) continue;
      const el = stack[k];
      stack.length = k;
      if (t.name === 'main') inMain = false;

      const sec = el.sec || currentSection();
      const isSkipped = el.skip || skipped();
      if (!sec || isSkipped) continue;

      // headings name the section in the admin
      if (/^h[1-3]$/.test(el.name) && !sec.firstHeading && el.texts.length === 1) sec.firstHeading = norm(el.texts[0].raw);

      // editable text: exactly one non-empty direct text node
      if (TEXT_TAGS.has(el.name) && el.texts.length === 1) {
        const value = norm(el.texts[0].raw);
        if (value.length >= 2 && /[A-Za-z0-9]{2}/.test(value)) {
          const key = 't' + hash(`${sec.key}|${el.name}|${value}`);
          if (!('data-t' in el.attrs)) { addAttr(el.tok, 'data-t', key); el.attrs['data-t'] = key; }
          texts.push({ key, section: sec.key, tag: el.name, text: value, link: el.name === 'a' || el.name === 'button' });
        }
      }

      // links and buttons
      if (el.name === 'a' && el.attrs.href && el.attrs.href !== '#') {
        const label = norm(el.inner || '') || el.attrs['aria-label'] || '';
        const href = decodeEntities(el.attrs.href);
        const key = 'l' + hash(`${sec.key}|${href}|${label}`);
        addAttr(el.tok, 'data-l', key);
        const fixed = 'data-link' in el.attrs || 'data-social' in el.attrs || 'data-auth' in el.attrs || href.startsWith('mailto:');
        const cls = (el.attrs.class || '').split(/\s+/);
        links.push({
          key,
          section: sec.key,
          label: label || href,
          href,
          kind: cls.includes('btn') || cls.includes('store-btn') ? 'button' : 'link',
          urlEditable: !fixed,
        });
      }
      continue;
    }
    if (t.type === 'text') {
      const top = stack[stack.length - 1];
      if (top && t.raw.trim()) top.texts.push(t);
      // collect inner text for link labels
      for (const e of stack) if (e.name === 'a') e.inner = (e.inner || '') + ' ' + t.raw;
    }
  }

  // de-duplicate (the same text twice in one section shares one key)
  const seen = new Set();
  const uniq = (arr) => arr.filter((x) => (seen.has(x.key) ? false : seen.add(x.key)));
  return { html: toks.map((t) => t.raw).join(''), sections, texts: uniq(texts), links: uniq(links) };
}
