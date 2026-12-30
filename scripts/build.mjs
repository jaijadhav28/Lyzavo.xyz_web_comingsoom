// Zero-dependency static build for lyzavo.xyz.
//   node scripts/build.mjs
// Assembles _src/pages/*.html with _src/layout.html into plain HTML files in the site root
// (Vercel serves them as-is; no build step runs on Vercel). Also bakes the current reviews /
// FAQ / numbers into the HTML so crawlers and no-JS visitors see real content; site.js then
// refreshes them live from Firestore.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tagPage } from './cms-tag.mjs';
import { SITE, SIGNUP, SIGNIN, PLAY, ICONS, RESUME_TEMPLATES, COVER_TEMPLATES, RESIGNATION_TEMPLATES, BRAND, ABOUT_FAQ } from '../_src/data.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, '_src');
const VERSION = Date.now().toString(36);
const YEAR = new Date().getFullYear();
const DOCS = 'https://firestore.googleapis.com/v1/projects/resumebuilder-ce6ec/databases/(default)/documents/app_config/';

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/\{/g, '&#123;');

// ── Live data (optional at build time) ───────────────────────────────────────
function decode(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]));
  return null;
}
async function fetchDoc(name) {
  try {
    const r = await fetch(DOCS + name, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    return j.fields ? Object.fromEntries(Object.entries(j.fields).map(([k, x]) => [k, decode(x)])) : null;
  } catch {
    return null;
  }
}
const [websiteDoc, reviewsDoc] = await Promise.all([fetchDoc('website'), fetchDoc('reviews')]);
console.log(`live data: website=${websiteDoc ? 'yes' : 'no (defaults)'} reviews=${reviewsDoc ? (reviewsDoc.reviews || []).length : 'no'}`);

const DEFAULT_FAQ = [
  ['Is Lyzavo free to use?', 'Yes. Every feature in Lyzavo is free to use today: the resume builder, all 20 templates, AI writing, the ATS checker, cover and resignation letters and AI mock interviews. AI tools have a daily allowance, and some extras (like a watermark-free PDF or one more AI credit) unlock after a short video.'],
  ['Can I practise for interviews?', 'Yes. AI Interview asks you 5 questions built from the projects and skills on your resume, for the role you choose. Answer by voice or by typing and get a hiring score out of 100, feedback on every answer and a model answer to learn from. You get 1 free interview every day.'],
  ['Will my resume pass an ATS?', 'Our templates use a clean structure, real text (never images) and standard section names, so applicant tracking systems can read them. The built-in ATS checker scores your resume against a job description before you apply.'],
  ['Does the AI write my resume for me?', 'It drafts and polishes, you decide. Every suggestion is editable, nothing is sent anywhere without you, and your experience stays your own.'],
  ['Can I download as PDF and Word?', 'Yes. Export a print-ready PDF or an editable Word (.docx) file at any time.'],
  ['Is my data private?', 'Your resumes are stored in your own account and protected by per-user security rules. We never sell your data. You can delete your account and data from the app at any time.'],
];
const content = websiteDoc?.content || null;
const faqItems = (content?.faq?.items?.length ? content.faq.items.map((f) => [f.q, f.a]) : DEFAULT_FAQ).filter(([q, a]) => q && a);

// ── Renderers ────────────────────────────────────────────────────────────────
function roundUpStat(raw) {
  const n = Math.floor(Number(raw) || 0);
  if (n <= 0) return 0;
  const step = n < 10000 ? 100 : n < 100000 ? 1000 : n < 1000000 ? 10000 : 100000;
  return Math.ceil(n / step) * step;
}
function roundDownStat(raw) {
  const n = Math.floor(Number(raw) || 0);
  if (n <= 0) return 0;
  if (n < 10) return n;
  const step = n < 1000 ? 10 : n < 10000 ? 100 : n < 100000 ? 1000 : n < 1000000 ? 10000 : 100000;
  return Math.floor(n / step) * step;
}
function formatStat(r) {
  if (r <= 0) return '';
  if (r < 1000) return String(r);
  const t = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
  return r < 1e6 ? `${t(r / 1000)}K` : `${t(r / 1e6)}M`;
}

function tplGrid(limit) {
  const list = limit ? RESUME_TEMPLATES.slice(0, limit) : RESUME_TEMPLATES;
  return list
    .map(
      (t, i) => `      <a class="card hover tpl-card reveal" style="--d:${(i % 4) * 0.06}s" id="template-${t.id}" data-cat="${t.cat}" href="${SIGNUP}" aria-label="Use the ${esc(t.name)} template">
        <div class="thumb"><img src="/assets/img/templates/${t.id}.webp" alt="${esc(t.name)} resume template preview" width="476" height="674" loading="lazy" decoding="async"><span class="btn btn-primary btn-sm use">Use template</span></div>
        <div class="tpl-meta"><span><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></span><span class="badge${t.cat.includes('ats') ? ' green' : ''}">${esc(t.badge)}</span></div>
      </a>`
    )
    .join('\n');
}

// Home page: every template in one continuously moving row (second copy is decorative only).
function tplMarquee() {
  const card = (t, clone) => `<a class="tpl-slide" href="${SIGNUP}"${clone ? ' aria-hidden="true" tabindex="-1"' : ` aria-label="Use the ${esc(t.name)} template"`}>
          <span class="thumb"><img src="/assets/img/templates/${t.id}.webp" alt="${clone ? '' : `${esc(t.name)} resume template preview`}" width="476" height="674" loading="lazy" decoding="async"><span class="btn btn-primary btn-sm use">Use template</span></span>
          <span class="tpl-meta"><span><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></span><span class="badge${t.cat.includes('ats') ? ' green' : ''}">${esc(t.badge)}</span></span>
        </a>`;
  return RESUME_TEMPLATES.map((t) => card(t, false)).concat(RESUME_TEMPLATES.map((t) => card(t, true))).join(String.fromCharCode(10) + '        ');
}

function letterGrid(list, kind) {
  return list
    .map(
      (t, i) => `      <div class="card hover letter-card reveal" style="--d:${i * 0.06}s" id="${kind}-${t.id}">
        <div class="letter-paper${t.style === 'rule' ? ' rule' : ''}" style="--c:${t.color}" aria-hidden="true">
          <div class="head"></div><div class="t"></div><div class="l s"></div><div class="gap"></div>
          <div class="l"></div><div class="l"></div><div class="l s"></div><div class="gap"></div>
          <div class="l"></div><div class="l"></div><div class="l"></div><div class="l s"></div><div class="gap"></div><div class="t" style="width:30%"></div>
        </div>
        <h3>${esc(t.name)}</h3>
        <p>${esc(t.desc)}</p>
      </div>`
    )
    .join('\n');
}

function footerTemplates() {
  const group = (title, icon, list, href, all) => `        <div class="ft-group">
          <div class="ft-head"><h5>${title}</h5><span class="ft-count">${list.length}</span></div>
          <div class="ft-links">${list.map((t) => `<a href="${href(t)}">${esc(t.name)}</a>`).join('')}</div>
          <a class="ft-all" href="${all}">View all ${ICONS.arrow}</a>
        </div>`;
  return [
    group('Resume templates', 'file', RESUME_TEMPLATES, (t) => `/resume-builder#template-${t.id}`, '/resume-builder#templates'),
    group('Cover letter templates', 'mail', COVER_TEMPLATES, (t) => `/cover-letter#cover-${t.id}`, '/cover-letter'),
    group('Resignation letter templates', 'door', RESIGNATION_TEMPLATES, (t) => `/resignation-letter#resignation-${t.id}`, '/resignation-letter'),
  ].join(String.fromCharCode(10));
}

const STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';
// Bento layout for the review grid (same rule as bentoReviews() in site.js). Rows of three,
// one wide card per row, zig-zagging: first, last, middle. The longest review of each row
// moves into its wide slot. A last row of two shares the width; a last single card spans it.
const BENTO_WIDE = [0, 2, 1];
function bento(list, text) {
  const out = [];
  for (let i = 0, row = 0; i < list.length; i += 3, row++) {
    const items = list.slice(i, i + 3);
    if (items.length === 1) { out.push({ r: items[0], size: 'full' }); continue; }
    if (items.length === 2) { items.forEach((r) => out.push({ r, size: 'half' })); continue; }
    let best = 0;
    items.forEach((r, j) => { if (text(r).length > text(items[best]).length) best = j; });
    const [longest] = items.splice(best, 1);
    items.splice(BENTO_WIDE[row % 3], 0, longest);
    items.forEach((r) => out.push({ r, size: r === longest ? 'wide' : '' }));
  }
  return out.map((o) => ({ ...o, size: o.size && (o.size !== 'half' && text(o.r).length < 90 ? o.size + ' short' : o.size) }));
}
function reviewsBaked() {
  const cfg = content?.reviews || { maxCount: 9, minRating: 4 };
  const list = (reviewsDoc?.reviews || [])
    .filter((r) => r && r.isActive !== false && r.reviewText && Number(r.rating) >= (cfg.minRating || 1))
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .slice(0, cfg.maxCount || 9);
  return bento(list, (r) => String(r.reviewText))
    .map(
      ({ r, size }, i) => `        <figure class="card review reveal${size ? ' ' + size : ''}" style="--d:${(i % 3) * 0.06}s">
          <div class="review-top"><div class="stars" aria-label="${Math.round(r.rating)} out of 5 stars">${STAR.repeat(Math.round(r.rating))}</div><span class="review-src">${ICONS.play}Google Play</span></div>
          <blockquote>${esc(r.reviewText)}</blockquote>
          <button class="review-more" type="button" aria-expanded="false" hidden>Read more</button>
          <figcaption><span class="avatar">${esc((r.userName || 'A').charAt(0).toUpperCase())}</span><span class="who"><strong>${esc(r.userName)}</strong><small>${esc(r.date)}</small></span><span class="review-ok" title="Verified Google Play review">${ICONS.checkCircle}</span></figcaption>
        </figure>`
    )
    .join('\n');
}
function reviewSummary() {
  const all = (reviewsDoc?.reviews || []).filter((r) => r && r.isActive !== false && Number(r.rating) > 0);
  if (!all.length) return { avg: '5.0', count: '0' };
  return { avg: (all.reduce((s, r) => s + Number(r.rating), 0) / all.length).toFixed(1), count: String(all.length) };
}

function faqBaked() {
  return faqItems.map(([q, a], i) => `        <details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n');
}

function statsBaked() {
  if (!content?.stats?.items) {
    return [0, 1, 2, 3]
      .map(() => '<div class="stat"><span class="num"><span class="skeleton" style="width:110px;height:48px"></span></span><span class="label"><span class="skeleton" style="width:110px;height:14px"></span></span></div>')
      .join('');
  }
  const plus = content.stats.style !== 'nearly' && websiteDoc.liveStatsFloor;
  const live = (plus ? websiteDoc.liveStatsFloor : websiteDoc.liveStats) || {};
  const round = plus ? roundDownStat : roundUpStat;
  return content.stats.items
    .filter((s) => s.visible)
    .map((s) => ({ label: s.label, v: s.mode === 'manual' ? round(s.manualValue) : round(live[s.key]) }))
    .filter((s) => s.v > 0)
    .map((s) => `<div class="stat">${plus ? '' : `<span class="approx">${esc(content.stats.approxLabel || '')}</span>`}<span class="num" data-count="${s.v}"><span class="n">${formatStat(s.v)}</span>${plus ? '<span class="plus">+</span>' : ''}</span><span class="label">${esc(s.label)}</span></div>`)
    .join('');
}

const DEFAULT_ATS = ['Workday', 'Greenhouse', 'Lever', 'Taleo', 'iCIMS', 'SAP SuccessFactors', 'SmartRecruiters', 'Zoho Recruit'];
function marquee() {
  const names = content?.companies?.names?.length ? content.companies.names : DEFAULT_ATS;
  return names.concat(names).map((n, i) => `<span${i >= names.length ? ' aria-hidden="true"' : ''}>${esc(n)}</span>`).join('');
}

// ── JSON-LD ──────────────────────────────────────────────────────────────────
function jsonld(page) {
  const graph = [
    {
      '@type': 'Organization',
      '@id': `${SITE}/#org`,
      name: 'Lyzavo',
      alternateName: ['LYZAVO', 'Lyzavo.xyz', 'Lyzavo AI Resume Builder'],
      url: `${SITE}/`,
      logo: `${SITE}/transparent-icon.png`,
      description: BRAND.description,
      slogan: BRAND.tagline,
      foundingLocation: { '@type': 'Place', name: 'Maharashtra, India' },
      areaServed: 'Worldwide',
      knowsAbout: ['Resume writing', 'ATS-friendly resumes', 'Cover letters', 'Interview preparation', 'Job search', 'Career development'],
      sameAs: ['https://www.linkedin.com/company/lyzavo.xyz', 'https://www.instagram.com/lyzavo.xyz/', PLAY],
    },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Lyzavo', alternateName: ['LYZAVO', 'lyzavo.xyz'], description: BRAND.description, publisher: { '@id': `${SITE}/#org` }, inLanguage: 'en' },
  ];
  if (page.name === 'index') {
    graph.push({
      '@type': 'SoftwareApplication',
      name: 'Lyzavo: AI Resume Builder',
      alternateName: ['Lyzavo', 'Lyzavo Resume Builder AI', 'Lyzavo AI Interview'],
      description: 'Free AI resume builder with ATS-friendly templates, an ATS score checker, AI cover letter and resignation letter writers, AI interview practice with scored feedback, and a job tracker.',
      author: { '@type': 'Organization', name: BRAND.developer },
      publisher: { '@id': `${SITE}/#org` },
      featureList: ['AI resume builder', 'ATS score checker', 'AI cover letter writer', 'AI resignation letter writer', 'AI interview practice', 'Job application tracker', 'PDF and Word download'],
      operatingSystem: 'Android, Web, iOS (web app)',
      applicationCategory: 'BusinessApplication',
      url: `${SITE}/`,
      installUrl: PLAY,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    });
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    });
  }
  if (page.name === 'about') {
    graph.push({
      '@type': 'AboutPage',
      '@id': `${SITE}/about#page`,
      url: `${SITE}/about`,
      name: 'About Lyzavo: the meaning behind the name',
      description: BRAND.description,
      about: { '@id': `${SITE}/#org` },
      isPartOf: { '@id': `${SITE}/#website` },
    });
    graph.push({
      '@type': 'DefinedTerm',
      name: 'LYZAVO',
      description: `${BRAND.description} Pronunciation: ${BRAND.pronunciation}.`,
      url: `${SITE}/about`,
    });
    graph.push({
      '@type': 'FAQPage',
      mainEntity: ABOUT_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    });
  }
  const videosFor = { index: ['app', 'interview'], features: ['app'], 'ai-interview': ['interview'] }[page.name] || [];
  for (const videoFor of videosFor) {
    const v = GUIDE_VIDEOS[videoFor];
    graph.push({
      '@type': 'VideoObject',
      name: v.title,
      description: videoFor === 'app'
        ? 'A one-minute walkthrough of Lyzavo: create a resume, use AI Help, pick a template, check your ATS score and download a PDF or Word file.'
        : 'A one-minute walkthrough of Lyzavo AI Interview: pick a resume, type the role, answer 5 questions and get a hiring score with feedback.',
      thumbnailUrl: `${SITE}/assets/video/${v.file}.jpg`,
      contentUrl: `${SITE}/assets/video/${v.file}.mp4`,
      uploadDate: '2026-12-22',
      duration: v.iso,
      publisher: { '@id': `${SITE}/#org` },
    });
  }
  // "<" escaped so the JSON can never close the script element
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

// ── Build ────────────────────────────────────────────────────────────────────
const layout = fs.readFileSync(path.join(SRC, 'layout.html'), 'utf8');
// Built-in guide films (rendered from Lyzavo.xyz_v2.0.2/tools/guide-videos). The play overlay is wired in site.js;
// without JS the native controls still work.
const GUIDE_VIDEOS = {
  app: { file: 'lyzavo-how-to-use', title: 'How to use Lyzavo', length: '1:05', iso: 'PT1M5S' },
  interview: { file: 'lyzavo-ai-interview', title: 'How to use AI Interview', length: '1:09', iso: 'PT1M9S' },
};
function guideVideo(kind) {
  const v = GUIDE_VIDEOS[kind];
  return `<figure class="vplayer" data-vplayer>
            <video preload="none" playsinline controls controlslist="nodownload" poster="/assets/video/${v.file}.webp" width="1920" height="1080" aria-label="${esc(v.title)}"><source src="/assets/video/${v.file}.mp4" type="video/mp4"></video>
            <button class="vp-play" type="button" aria-label="Play video: ${esc(v.title)}, ${v.length}"><span class="vp-btn">{{icon:playFill}}</span><span class="vp-meta"><strong>${esc(v.title)}</strong><small>${v.length} · with voiceover</small></span></button>
          </figure>`;
}

const pagesDir = path.join(SRC, 'pages');
const built = [];
const summary = reviewSummary();
const schema = { version: VERSION, pages: [], sections: {}, texts: {}, links: {} };
// Pages that must always stay online (legal / store requirements, home, 404).
const LOCKED_PAGES = new Set(['index', '404', 'terms', 'privacy-policy', 'data-privacy', 'refund-policy', 'ai-disclaimer', 'delete-account']);

for (const file of fs.readdirSync(pagesDir).filter((f) => f.endsWith('.html')).sort()) {
  const raw = fs.readFileSync(path.join(pagesDir, file), 'utf8');
  const m = raw.match(/^<!--meta\s+([\s\S]*?)-->\s*/);
  if (!m) throw new Error(`${file}: missing <!--meta {...}--> header`);
  const meta = JSON.parse(m[1]);
  const name = file.replace(/\.html$/, '');
  const page = { name, ...meta };
  const urlPath = name === 'index' ? '/' : `/${name}`;

  const vars = {
    title: esc(meta.title),
    description: esc(meta.description),
    canonical: `${SITE}${urlPath === '/' ? '/' : urlPath}`,
    robots: meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large',
    version: VERSION,
    year: String(YEAR),
    jsonld: jsonld(page),
    SIGNUP,
    SIGNIN,
    PLAY,
    content: raw.slice(m[0].length),
    footer_templates: footerTemplates(),
    tpl_grid: tplGrid(),
    tpl_grid_home: tplGrid(8),
    tpl_marquee: tplMarquee(),
    android_bar: `<span class="sbar"><b>12:30</b><span class="punch"></span><i><svg viewBox="0 0 16 12"><path d="M15 1v10H1z" fill="currentColor"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5 0.6 4a10.5 10.5 0 0 1 14.8 0z" fill="currentColor"/></svg><svg viewBox="0 0 22 12"><rect x="0.5" y="1" width="18" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="2" y="2.5" width="12" height="7" rx="1.2" fill="currentColor"/><rect x="19.5" y="4" width="2" height="4" rx="1" fill="currentColor"/></svg></i></span>`,
    android_nav: `<span class="gbar"></span>`,
    cover_grid: letterGrid(COVER_TEMPLATES, 'cover'),
    resignation_grid: letterGrid(RESIGNATION_TEMPLATES, 'resignation'),
    reviews_baked: reviewsBaked(),
    review_avg: summary.avg,
    review_count: summary.count,
    faq_baked: faqBaked(),
    about_faq: ABOUT_FAQ.map(([q, a], i) => `        <details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n'),
    stats_baked: statsBaked(),
    marquee: marquee(),
    video_app: guideVideo('app'),
    video_interview: guideVideo('interview'),
  };

  let html = layout;
  // two passes: layout placeholders, then placeholders inside the inserted page content
  for (let pass = 0; pass < 3; pass++) {
    html = html.replace(/\{\{([a-zA-Z_:]+)\}\}/g, (all, key) => {
      if (key.startsWith('icon:')) {
        const icon = ICONS[key.slice(5)];
        if (!icon) throw new Error(`${file}: unknown icon ${key}`);
        return icon;
      }
      if (key.startsWith('nav:')) return meta.nav === key.slice(4) ? ' aria-current="page"' : '';
      if (key in vars) return vars[key];
      throw new Error(`${file}: unknown placeholder {{${key}}}`);
    });
  }
  if (/\{\{[a-zA-Z_:]+\}\}/.test(html)) throw new Error(`${file}: unresolved placeholders`);

  // mark editable text / links / sections, and let the page know which page it is
  const tagged = tagPage(html, name);
  html = tagged.html.replace('<body>', `<body data-page="${name}">`);
  schema.pages.push({ key: name, path: urlPath, title: meta.title, description: meta.description, locked: LOCKED_PAGES.has(name), group: meta.group || (LOCKED_PAGES.has(name) && name !== 'index' && name !== '404' ? 'legal' : 'main') });
  for (const sec of tagged.sections) {
    const prev = schema.sections[sec.key];
    if (prev) continue;
    schema.sections[sec.key] = { page: sec.page, name: sec.name || sec.firstHeading || sec.key, heading: sec.firstHeading, order: Object.keys(schema.sections).length, locked: Boolean(sec.locked) };
  }
  for (const t of tagged.texts) if (!schema.texts[t.key]) schema.texts[t.key] = { s: t.section, tag: t.tag, text: t.text };
  for (const l of tagged.links) if (!schema.links[l.key]) schema.links[l.key] = { s: l.section, label: l.label, href: l.href, kind: l.kind, url: l.urlEditable };

  fs.writeFileSync(path.join(ROOT, `${name}.html`), html);
  built.push({ name, urlPath, priority: meta.priority ?? 0.8, noindex: meta.noindex });
}

// sitemap: every built page (legal pages included)
const today = new Date().toISOString().slice(0, 10);
const urls = built
  .filter((p) => !p.noindex)
  .map((p) => ({ loc: `${SITE}${p.urlPath}`, priority: p.priority }));
fs.writeFileSync(
  path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.priority.toFixed(1)}</priority></url>`)
    .join('\n')}\n</urlset>\n`
);

// Editable-content schema for the admin's Website Manager (Pages & content).
fs.writeFileSync(path.join(ROOT, 'assets', 'cms-schema.json'), JSON.stringify(schema));
const ADMIN_LIB = path.resolve(ROOT, '..', 'resume-builder-admin', 'lib');
if (fs.existsSync(ADMIN_LIB)) {
  fs.writeFileSync(path.join(ADMIN_LIB, 'website-schema.json'), JSON.stringify(schema, null, 1) + String.fromCharCode(10));
  console.log('admin schema updated: resume-builder-admin/lib/website-schema.json');
}
console.log(`editable: ${Object.keys(schema.sections).length} sections, ${Object.keys(schema.texts).length} texts, ${Object.keys(schema.links).length} links`);
console.log(`built ${built.length} pages: ${built.map((b) => b.name).join(', ')} (v=${VERSION})`);
