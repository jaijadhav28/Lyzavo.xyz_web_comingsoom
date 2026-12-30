// Static content shared by the build (mirrors the app's real template catalogue).

// The canonical host: lyzavo.xyz permanently redirects (308) to www, so canonicals, the sitemap and
// structured data must use www (a canonical that points at a redirect confuses search engines).
export const SITE = 'https://www.lyzavo.xyz';
export const APP = 'https://www.lyzavo.xyz/web'; // the web app, served by this site at /web
export const SIGNUP = `${APP}/login?type=signup`;
export const SIGNIN = `${APP}/login?type=login`;
export const PLAY = 'https://play.google.com/store/apps/details?id=com.jcompany.resumebuilder';

// Brand facts used by the About page and the structured data (one source for both).
export const BRAND = {
  name: 'LYZAVO',
  pronunciation: 'Lie-ZAH-voh',
  domain: 'lyzavo.xyz',
  category: 'Technology / Digital Platform',
  personality: 'Modern, innovative, ambitious',
  philosophy: 'Turning ambition into achievement',
  tagline: 'Your Future. Your Way.',
  supporting: 'Dream Bigger. Build Smarter. Move Forward.',
  developer: 'JJ.28',
  description: 'LYZAVO (pronounced Lie-ZAH-voh) is a coined brand name for a technology platform that helps students, freshers and professionals turn ambition into achievement, starting with an AI resume builder, ATS checker, cover letter writer and AI interview practice.',
};

// About page FAQ: rendered on the page and published as FAQPage structured data.
export const ABOUT_FAQ = [
  ['What is Lyzavo?', 'Lyzavo is an AI career platform made in India. It started as an AI resume builder and now includes an ATS checker, AI cover letter and resignation letter writers, AI interview practice and a job tracker, on Android and on the web at lyzavo.xyz.'],
  ['What does the name LYZAVO mean?', 'LYZAVO is a coined brand name, so it has no fixed dictionary translation. Its meaning comes from the vision behind it: ambition, growth, innovation, opportunity and independence. In simple words, LYZAVO represents the journey of turning ambition into achievement.'],
  ['How do you pronounce Lyzavo?', 'Lyzavo is pronounced Lie-ZAH-voh, with the stress on the middle syllable. Because it is a coined name, this is the chosen brand pronunciation.'],
  ['Why is it called Lyzavo and not Resume Builder?', 'A descriptive name like Resume Builder would tie the brand to one product. Lyzavo is short, distinctive and not limited to one country, language or service, so it can grow into a wider ecosystem of tools for learning, careers and professional growth.'],
  ['Why does Lyzavo use the .xyz domain?', 'lyzavo.xyz is short, easy to share and not tied to any one country. .xyz is a general-purpose extension used by many technology brands and startups; it does not mean anything by itself. We chose it because it fits a modern, digital-first and global brand.'],
  ['Who makes Lyzavo?', 'Lyzavo is built by a small independent team in Maharashtra, India, and is published on Google Play by the developer JJ.28.'],
  ['What is the Lyzavo tagline?', 'The main tagline is "Your Future. Your Way." and the supporting line is "Dream Bigger. Build Smarter. Move Forward."'],
];

// From Lyzavo.xyz_v2.0.2/context/RemoteConfigContext.tsx
export const RESUME_TEMPLATES = [
  { id: 'ats_latex_prime', name: 'LaTeX Prime', desc: 'Overleaf plain, modern classic', badge: 'ATS 99', cat: 'ats' },
  { id: 'ats_latex_modern', name: 'LaTeX Modern', desc: 'ATS-proof clean sans', badge: 'ATS 98', cat: 'ats' },
  { id: 'ats_latex_classic', name: 'LaTeX Classic', desc: 'ATS-proof clean serif', badge: 'ATS 98', cat: 'ats' },
  { id: 'compact_clean', name: 'Compact Clean', desc: 'Clean & strict one page', badge: 'Top pick', cat: 'compact ats' },
  { id: 'compact_classic', name: 'Compact Classic', desc: 'Strict one-page format', badge: 'Top pick', cat: 'compact ats' },
  { id: 'professional', name: 'Professional', desc: 'Classic & elegant', badge: 'Popular', cat: 'executive' },
  { id: 'executive', name: 'Executive', desc: 'Authoritative serif', badge: 'Leadership', cat: 'executive' },
  { id: 'modern', name: 'Modern', desc: 'Sidebar layout', badge: 'Trending', cat: 'creative' },
  { id: 'minimalist', name: 'Minimalist', desc: 'Clean, no photo', badge: 'Minimal', cat: 'compact' },
  { id: 'creative', name: 'Creative', desc: 'Bold & vibrant', badge: 'Design', cat: 'creative' },
  { id: 'tech', name: 'Tech Innovator', desc: 'Sleek & monospace', badge: 'IT / Dev', cat: 'creative' },
  { id: 'grey_minimal', name: 'Grey Minimal', desc: 'Director style', badge: 'Creative', cat: 'creative' },
  { id: 'beige_modern', name: 'Beige Modern', desc: 'Warm & split', badge: 'Modern', cat: 'creative' },
  { id: 'bw_split', name: 'BW Classic', desc: 'Black & white split', badge: 'Clean', cat: 'compact' },
  { id: 'corporate_dark', name: 'Corporate Dark', desc: 'Bold header', badge: 'Corporate', cat: 'executive' },
  { id: 'elegant', name: 'Elegant', desc: 'Refined & golden', badge: 'Premium', cat: 'creative' },
  { id: 'elegant_nophoto', name: 'Elegant (No Photo)', desc: 'Refined & golden', badge: 'Premium', cat: 'creative' },
  { id: 'academic', name: 'Academic', desc: 'Research & scholar', badge: 'Academic', cat: 'executive' },
  { id: 'starter', name: 'Starter', desc: 'Fresh & clean', badge: 'Entry level', cat: 'compact' },
  { id: 'corporate', name: 'Corporate', desc: 'Business ready', badge: 'Enterprise', cat: 'executive' },
];

// From app/resumebuilder/cover-letter.tsx
export const COVER_TEMPLATES = [
  { id: 'executive', name: 'Executive Modern', color: '#1e3a8a', desc: 'Clean dual accent with an elegant divider bar', style: 'head' },
  { id: 'classic', name: 'Corporate Classic', color: '#0f172a', desc: 'Formal serif typography with timeless structure', style: 'head' },
  { id: 'minimalist', name: 'Clean Minimalist', color: '#334155', desc: 'Understated, airy, high ATS readability', style: 'rule' },
  { id: 'emerald', name: 'Emerald Tech', color: '#047857', desc: 'Modern sidebar line for startup roles', style: 'rule' },
];

// From app/resumebuilder/resignation-letter.tsx
export const RESIGNATION_TEMPLATES = [
  { id: 'executive', name: 'Formal Executive', color: '#7c3aed', desc: 'Royal purple banner with a refined divider', style: 'head' },
  { id: 'modern', name: 'Modern Corporate', color: '#0f172a', desc: 'Sleek navy header with crisp typography', style: 'head' },
  { id: 'minimalist', name: 'Clean Minimalist', color: '#334155', desc: 'Left accent rule, focused on readable text', style: 'rule' },
];

// Lucide-style icons (24x24, stroke). Kept inline: no third-party scripts.
const s = (d, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const f = (d) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  eye: s('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  arrowUp: s('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  smartphone: s('<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>'),
  apple: f('<path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/>'),
  google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.1z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
  rocket: s('<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.1 2.1 0 0 0-2.9-.1z"/><path d="M12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>'),
  sparkles: s('<path d="M12 3l1.8 4.9L19 9.7l-5.2 1.9L12 16.5l-1.8-4.9L5 9.7l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/><path d="M5 3l.5 1.3L7 5l-1.5.6L5 7l-.5-1.4L3 5l1.5-.7z"/>'),
  file: s('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  scan: s('<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="m8 12 3 3 5-6"/>'),
  mail: s('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  door: s('<path d="M14 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>'),
  mic: s('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  briefcase: s('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
  linkedin: s('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>'),
  gift: s('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>'),
  check: s('<path d="m5 12 5 5 9-10"/>'),
  checkCircle: s('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  xCircle: s('<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>'),
  arrow: s('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  chevron: s('<path d="m9 6 6 6-6 6"/>'),
  shield: s('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  lock: s('<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'),
  pen: s('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  user: s('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  target: s('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
  download: s('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
  layout: s('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>'),
  zap: s('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  globe: s('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  eyeOff: s('<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.6M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a9 9 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  heart: s('<path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>'),
  clock: s('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  phone: s('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'),
  message: s('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/>'),
  share: s('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
  qr: s('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
  upload: s('<path d="M12 15V3M7 8l5-5 5 5M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>'),
  cloud: s('<path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.3 12.5 3.5 3.5 0 0 0 6.5 19z"/>'),
  wifiOff: s('<path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 4.2-2.4M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.7M22 8.8A15 15 0 0 0 11 5M12 20h.01"/>'),
  palette: s('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7H17a5 5 0 0 0 5-5C22 6 17.5 2 12 2z"/>'),
  trophy: s('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>'),
  pin: s('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  scale: s('<path d="M12 3v18M6 21h12M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>'),
  menu: s('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: s('<path d="M18 6 6 18M6 6l12 12"/>'),
  sun: s('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.3 11.3 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.3-11.3 1.4-1.4"/>'),
  moon: s('<path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8a8.6 8.6 0 1 0 11.6 11.6z"/>'),
  monitor: s('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>'),
  playFill: f('<path d="M8 5.2v13.6a.9.9 0 0 0 1.4.8l10.4-6.8a.9.9 0 0 0 0-1.6L9.4 4.4A.9.9 0 0 0 8 5.2z"/>'),
  flame: s('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
  bell: s('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
  volume: s('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  calendar: s('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
  undo: s('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  link: s('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  languages: s('<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>'),
  ticket: s('<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v2M13 11v2M13 16v2"/>'),
  star: f('<path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/>'),
  play: f('<path d="M4.3 2.6c-.2.2-.3.6-.3 1v16.8c0 .4.1.8.3 1l9.3-9.4z" fill="#00d7fe"/><path d="m16.7 15.1-3.1-3.1-9.3 9.4c.3.4.9.4 1.5.1z" fill="#f63448"/><path d="M20.6 10.8 16.7 8.6 13.6 12l3.1 3.1 3.9-2.2c1.1-.6 1.1-1.5 0-2.1z" fill="#ffd500"/><path d="M5.8 2.5c-.6-.3-1.2-.3-1.5.1l9.3 9.4 3.1-3.4z" fill="#2be476"/>'),
  // brand marks (simple, recognisable glyphs)
  instagram: s('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5v.01"/>'),
  linkedinLogo: f('<path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zM9.5 9.75h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-4.9c0-1.17-.02-2.68-1.63-2.68-1.64 0-1.89 1.28-1.89 2.6V21h-4z"/>'),
  xLogo: f('<path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/>'),
  youtube: f('<path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.7 19 12 19 12 19s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/>'),
  facebook: f('<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.5c0-.3.2-.5.5-.5z"/>'),
  whatsapp: f('<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.6.3.1.2.1.8-.2 1.4z"/>'),
  telegram: f('<path d="M21.9 4.6 18.7 19.7c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13.4l-4.8-1.5c-1-.3-1-1 .2-1.5L20.5 3.2c.9-.3 1.6.2 1.4 1.4z"/>'),
};
