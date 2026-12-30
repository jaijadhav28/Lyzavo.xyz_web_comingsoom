/* Lyzavo marketing site — behaviour + live content.
 * Security notes:
 *  - All content from Firestore is inserted with textContent / createElement (never innerHTML).
 *  - Every link from the CMS is re-validated: https only, host on a fixed allowlist.
 *  - Sign-in / sign-up always go to the web app at /web (hard-coded, not editable from the CMS).
 *  - The sign-in popup loads /assets/js/auth.js (same origin) only when opened and only ever
 *    redirects to a fixed URL of the web app.
 *  - The web app is served by this site at /web (vercel.json proxies /web/* to the app project).
 */
(function () {
  'use strict';

  var PROJECT = 'resumebuilder-ce6ec';
  var DOCS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/app_config/';
  // The web app's address: this site's /web on lyzavo.xyz, else (local previews) production.
  var APP_ROOT = /(^|\.)lyzavo\.xyz$/.test(location.hostname) && location.protocol === 'https:'
    ? location.origin + '/web'
    : 'https://www.lyzavo.xyz/web';
  var APP_LOGIN = APP_ROOT + '/login?type=login';
  // Path inside the web app for a link to it ("/login?type=signup"), or null if it isn't one.
  // Accepts /web/…, the full APP_ROOT URL and the retired web.lyzavo.xyz address.
  function appPath(href) {
    if (typeof href !== 'string' || !href) return null;
    var m = /^(?:https:\/\/(?:www\.)?lyzavo\.xyz)?\/web(\/[^#]*)?(#.*)?$/.exec(href) ||
      /^https:\/\/web\.lyzavo\.xyz(\/[^#]*)?(#.*)?$/.exec(href);
    if (!m) return null;
    return (m[1] || '/') + (m[2] || '');
  }
  var CACHE_KEY = 'lz-cms-v1';
  // Cached content is only used to paint instantly; every page load also re-fetches it, so an edit
  // published in the admin shows on the next page view (it used to wait up to 10 minutes).
  var CACHE_TTL = 10 * 60 * 1000;
  var VERSION = ((document.currentScript && /[?&]v=([\w-]+)/.exec(document.currentScript.src)) || [])[1] || '1';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  document.documentElement.classList.remove('no-js');

  // ── Theme (sliding ball + circular reveal from the switch) ───────────────
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var CHOICES = ['device', 'light', 'dark'];
  function storedTheme() { try { return localStorage.getItem('lz-theme') || 'device'; } catch (e) { return 'device'; } }
  function isDark(choice) { return choice === 'dark' || (choice === 'device' && media.matches); }
  function applyTheme(choice) {
    var dark = isDark(choice);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#121212' : '#faf7f2');
    $$('[data-theme-choice]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-choice') === choice)); });
    $$('.theme-switch').forEach(function (sw) { sw.style.setProperty('--ti', String(Math.max(0, CHOICES.indexOf(choice)))); });
  }
  function chooseTheme(choice, btn) {
    try { if (choice === 'device') localStorage.removeItem('lz-theme'); else localStorage.setItem('lz-theme', choice); } catch (e) {}
    var changes = isDark(choice) !== (document.documentElement.getAttribute('data-theme') === 'dark');
    if (!changes || reduceMotion || !document.startViewTransition || !btn) { applyTheme(choice); return; }
    var r = btn.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height / 2;
    var end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    var root = document.documentElement;
    root.classList.add('theme-vt');
    var vt = document.startViewTransition(function () { applyTheme(choice); });
    vt.ready.then(function () {
      root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + end + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(function () {});
    vt.finished.then(function () { root.classList.remove('theme-vt'); }, function () { root.classList.remove('theme-vt'); });
  }
  $$('[data-theme-choice]').forEach(function (b) {
    b.addEventListener('click', function () { chooseTheme(b.getAttribute('data-theme-choice'), b); });
  });
  media.addEventListener && media.addEventListener('change', function () { if (storedTheme() === 'device') applyTheme('device'); });
  applyTheme(storedTheme());

  // ── Scroll: floating header, progress bar, back-to-top ───────────────────
  var header = $('.site-header');
  var progress = $('.scroll-progress');
  var toTop = $('.to-top');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, y / max).toFixed(4);
    if (header) {
      // hysteresis: float after 40px, dock again only near the very top (no flicker at the threshold)
      var on = header.classList.contains('scrolled');
      if (!on && y > 40) header.classList.add('scrolled');
      else if (on && y < 8) header.classList.remove('scrolled');
    }
    if (progress) progress.style.setProperty('--p', p);
    if (toTop) {
      var show = y > Math.min(600, window.innerHeight * 0.8);
      if (show !== toTop.classList.contains('show')) {
        toTop.classList.toggle('show', show);
        toTop.tabIndex = show ? 0 : -1;
      }
      toTop.style.setProperty('--p', p);
    }
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // ── Header fit: if the logo, links and buttons can't all fit inside the bar (and its
  //    floating capsule), collapse the links into the menu button instead of letting the
  //    Sign in / Get started buttons spill outside. Works for any width, zoom, font or
  //    signed-in state; CSS alone handles <=1080px.
  var headerNav = header && $('.nav', header);
  if (headerNav) {
    var fitQueued = false;
    var fitHeader = function () {
      fitQueued = false;
      var links = $('.nav-links', headerNav), brand = $('.brand', headerNav), actions = $('.nav-actions', headerNav);
      if (!links || !brand || !actions) return;
      header.classList.remove('nav-compact');
      if (window.innerWidth <= 1080) return;
      var gap = parseFloat(getComputedStyle(headerNav).columnGap) || 20;
      var need = brand.offsetWidth + links.scrollWidth + actions.scrollWidth + gap * 2 + 16;
      if (need > headerNav.clientWidth) header.classList.add('nav-compact');
    };
    var queueFit = function () { if (!fitQueued) { fitQueued = true; requestAnimationFrame(fitHeader); } };
    window.addEventListener('resize', queueFit, { passive: true });
    // signing in swaps the buttons, and the Website Manager can rename or hide links
    if ('ResizeObserver' in window) {
      var fitRo = new ResizeObserver(queueFit);
      $$('.brand, .nav-links, .nav-actions', headerNav).forEach(function (el) { fitRo.observe(el); });
    }
    document.fonts && document.fonts.ready && document.fonts.ready.then(queueFit);
    fitHeader();
  }
  toTop && toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    var skip = $('.brand'); skip && skip.focus({ preventScroll: true });
  });

  // ── Mobile menu (side drawer) ────────────────────────────────────────────
  var sheet = $('#mobile-sheet');
  var menuBtn = $('.menu-btn');
  var lastFocus = null;
  function openSheet() {
    if (!sheet) return;
    lastFocus = document.activeElement;
    document.body.classList.add('sheet-open');
    sheet.setAttribute('aria-hidden', 'false');
    menuBtn && menuBtn.setAttribute('aria-expanded', 'true');
    var first = $('.sheet-close', sheet) || $('a, button', sheet);
    first && setTimeout(function () { first.focus(); }, 60);
  }
  function closeSheet(keepFocus) {
    if (!sheet || !document.body.classList.contains('sheet-open')) return;
    document.body.classList.remove('sheet-open');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.style.transform = '';
    menuBtn && menuBtn.setAttribute('aria-expanded', 'false');
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  menuBtn && menuBtn.addEventListener('click', openSheet);
  $$('[data-close-sheet]').forEach(function (el) { el.addEventListener('click', function () { closeSheet(); }); });
  sheet && $$('nav a', sheet).forEach(function (a) { a.addEventListener('click', function () { closeSheet(); }); });
  // Swipe the drawer to the right to close it (vertical scrolling still works).
  (function () {
    if (!sheet) return;
    var x0 = null, y0 = 0, dx = 0, dragging = false;
    sheet.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; dragging = false;
    }, { passive: true });
    sheet.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!dragging) {
        if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; }
        if (mx < 12) return;
        dragging = true;
        sheet.style.transition = 'none';
      }
      dx = Math.max(0, mx);
      sheet.style.transform = 'translateX(' + dx + 'px)';
    }, { passive: true });
    function end() {
      if (x0 === null && !dragging) return;
      x0 = null;
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = '';
      if (dx > 90) closeSheet(); else sheet.style.transform = '';
    }
    sheet.addEventListener('touchend', end);
    sheet.addEventListener('touchcancel', end);
  })();

  // ── Reveal on scroll + in-view hooks ─────────────────────────────────────
  var inViewHandlers = [];
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      inViewHandlers.forEach(function (h) { if (h.el === en.target && !h.done) { h.done = true; h.fn(h.el); } });
      if (!inViewHandlers.some(function (h) { return h.el === en.target && !h.done; })) io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }) : null;
  function whenInView(el, fn) { inViewHandlers.push({ el: el, fn: fn }); if (io) io.observe(el); else fn(el); }
  $$('.reveal, .footer-wordmark').forEach(function (el) { io ? io.observe(el) : el.classList.add('in'); });

  // Score rings
  $$('[data-ring]').forEach(function (el) {
    whenInView(el, function () {
      var target = Number(el.getAttribute('data-ring')) || 0;
      el.style.setProperty('--val', String(target));
      var b = $('b', el);
      if (!b) return;
      if (reduceMotion) { b.textContent = String(target); return; }
      var start = performance.now();
      (function tick(now) {
        var p = Math.min(1, (now - start) / 1500);
        b.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      })(start);
    });
  });

  // ── Hero 3D tilt (pointer on desktop, gentle idle sway everywhere) ───────
  (function () {
    var hv = $('[data-tilt]');
    if (!hv || reduceMotion) return;
    var hero = hv.closest('.hero') || hv.parentNode;
    var tx = 0, ty = 0, cx = 0, cy = 0, active = false, visible = true, raf = null, t0 = performance.now();
    if (finePointer) {
      hero.addEventListener('pointermove', function (e) {
        var r = hv.getBoundingClientRect();
        tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 1.2)));
        ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 1.2)));
        active = true; start();
      });
      hero.addEventListener('pointerleave', function () { active = false; });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(hero);
    }
    function start() { if (!raf && visible) raf = requestAnimationFrame(step); }
    function step(now) {
      raf = null;
      if (!visible) return;
      var t = (now - t0) / 1000;
      var gx = active ? tx : Math.sin(t * 0.5) * 0.55;
      var gy = active ? ty : Math.cos(t * 0.4) * 0.35;
      cx += (gx - cx) * 0.07; cy += (gy - cy) * 0.07;
      hv.style.setProperty('--ry', (-7 + cx * 10).toFixed(2) + 'deg');
      hv.style.setProperty('--rx', (4 - cy * 7).toFixed(2) + 'deg');
      hv.style.setProperty('--gx', (40 + cx * 45).toFixed(1) + '%');
      hv.style.setProperty('--gy', (25 + cy * 40).toFixed(1) + '%');
      hero.style.setProperty('--mx', cx.toFixed(3));
      hero.style.setProperty('--my', cy.toFixed(3));
      raf = requestAnimationFrame(step);
    }
    start();
  })();

  // ── Guide videos: poster + play overlay, sound on, one at a time ─────────
  (function () {
    var players = $$('[data-vplayer]');
    players.forEach(function (fig) {
      var video = $('video', fig), btn = $('.vp-play', fig);
      if (!video || !btn) return;
      video.removeAttribute('controls');
      function reset() { fig.classList.remove('playing'); video.removeAttribute('controls'); try { video.load(); } catch (e) {} }
      btn.addEventListener('click', function () {
        players.forEach(function (other) { var v = $('video', other); if (other !== fig && v && !v.paused) v.pause(); });
        fig.classList.add('playing');
        video.setAttribute('controls', '');
        video.muted = false;
        var p = video.play();
        if (p && p.catch) p.catch(function () { video.focus(); });
      });
      video.addEventListener('ended', reset);
      video.addEventListener('play', function () {
        players.forEach(function (other) { var v = $('video', other); if (other !== fig && v && !v.paused) v.pause(); });
      });
      // pause when scrolled mostly out of view
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
          if (!en[0].isIntersecting && !video.paused) video.pause();
        }, { threshold: 0.2 }).observe(fig);
      }
    });
  })();

  // Typing demos: element[data-type] cycles through its lines
  function typeInto(el, text, done) {
    if (reduceMotion) { el.textContent = text; done && done(); return; }
    var caret = document.createElement('span'); caret.className = 'caret';
    var node = document.createTextNode('');
    el.textContent = ''; el.appendChild(node); el.appendChild(caret);
    var i = 0;
    (function step() {
      i += 1;
      node.nodeValue = text.slice(0, i);
      if (i < text.length) setTimeout(step, 14 + Math.random() * 26);
      else setTimeout(function () { done && done(); }, 1800);
    })();
  }
  $$('[data-type]').forEach(function (el) {
    var lines;
    try { lines = JSON.parse(el.getAttribute('data-type')); } catch (e) { lines = [el.textContent]; }
    var pair = el.getAttribute('data-pair') ? $(el.getAttribute('data-pair')) : null;
    var befores = pair ? JSON.parse(pair.getAttribute('data-lines') || '[]') : [];
    whenInView(el, function () {
      var k = 0;
      (function next() {
        if (pair && befores[k]) pair.textContent = befores[k];
        typeInto(el, lines[k], function () {
          if (lines.length > 1) { k = (k + 1) % lines.length; setTimeout(next, 400); }
        });
      })();
    });
  });

  // ── Template filters ─────────────────────────────────────────────────────
  $$('[data-filter-group]').forEach(function (group) {
    var grid = $(group.getAttribute('data-filter-group'));
    $$('button', group).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        $$('button', group).forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        $$('.tpl-card', grid).forEach(function (card) {
          var cats = (card.getAttribute('data-cat') || '').split(' ');
          card.classList.toggle('is-hidden', f !== 'all' && cats.indexOf(f) === -1);
        });
      });
    });
  });

  // ── FAQ: animated accordion, one open at a time ──────────────────────────
  function animateHeight(d, from, to, done) {
    if (reduceMotion || !d.animate) { done && done(); return; }
    if (d.__anim) d.__anim.cancel();
    d.__anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' });
    d.__anim.onfinish = function () { d.__anim = null; done && done(); };
  }
  function openFaq(d) {
    var start = d.offsetHeight;
    d.classList.remove('closing');
    d.open = true;
    animateHeight(d, start, d.offsetHeight);
  }
  function closeFaq(d) {
    if (!d.open) return;
    var summary = $('summary', d);
    var start = d.offsetHeight;
    var end = summary.offsetHeight + (d.offsetHeight - d.clientHeight);
    d.classList.add('closing');
    animateHeight(d, start, end, function () { if (d.classList.contains('closing')) { d.open = false; d.classList.remove('closing'); } });
    if (reduceMotion || !d.animate) { d.open = false; d.classList.remove('closing'); }
  }
  function setupFaq(scope) {
    $$('details', scope).forEach(function (d) {
      if (d.__lzFaq) return;
      d.__lzFaq = true;
      $('summary', d).addEventListener('click', function (e) {
        e.preventDefault();
        if (d.open && !d.classList.contains('closing')) { closeFaq(d); return; }
        $$('details[open]', scope).forEach(function (o) { if (o !== d) closeFaq(o); });
        openFaq(d);
      });
    });
  }
  $$('.faq').forEach(setupFaq);

  // ── Legal pages: highlight the section in view ───────────────────────────
  (function () {
    var links = $$('.legal-toc a[href^="#"]');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var current = null;
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = byId[en.target.id];
        if (!a || a === current) return;
        current && current.classList.remove('active');
        a.classList.add('active'); current = a;
        var nav = a.parentNode;
        if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - 12, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); s && obs.observe(s); });
  })();

  // Footer year
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  // ── Announcement dismiss ─────────────────────────────────────────────────
  var announce = $('#announce');
  announce && $('button', announce) && $('button', announce).addEventListener('click', function () {
    announce.hidden = true;
    try { sessionStorage.setItem('lz-announce-closed', announce.getAttribute('data-key') || '1'); } catch (e) {}
  });

  // ═════════════════════════════════════════════════════════════════════════
  // Accounts: sign in / sign up popup (same as the web app's login), the signed-in
  // header, and one shared session with the web app (served here at /web):
  //  - A hidden frame loads /web/auth-bridge (same origin, so it sees the web app's own
  //    storage). It tells us who is signed in to the web app, stores
  //    the session after a sign-in here, and signs the web app out with "Sign out".
  //  - If that frame can't load, a one-time code from createWebHandoff is the fallback.
  // ═════════════════════════════════════════════════════════════════════════
  (function () {
    var modal = $('#auth');
    if (!modal) return;
    var root = document.documentElement;
    var dialog = $('.auth-dialog', modal);
    var form = $('#auth-form');
    var upForm = $('#auth-signup');
    var resetForm = $('#auth-reset');
    var googleBtns = $$('[data-auth-google]', modal);
    var avatarBtn = $('.nav-avatar');
    var menu = $('#user-menu');
    var APP_HOME = APP_ROOT + '/';
    var HANDOFF_PREFIX = APP_ROOT + '/handoff#code=';
    var APP_ORIGIN = new URL(APP_ROOT).origin; // postMessage origin of the bridge frame
    var BRIDGE_URL = APP_ROOT + '/auth-bridge';
    var SITE_HANDOFF = APP_ROOT + '/handoff#via=site';
    var EMAIL_OK = /^[^\s@<>"'()]{1,64}@[^\s@<>"'()]{1,190}\.[a-z]{2,}$/i;
    var REF_OK = /^[A-Z0-9]{3,16}$/;
    // Same providers the app accepts for new accounts (utils/validation.ts)
    var TRUSTED = ['gmail.com', 'googlemail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'gmx.com', 'mail.com'];
    var TRUSTED_PART = /yahoo|ymail|rocketmail|outlook|hotmail|live|msn|proton|zoho/;
    var ACADEMIC = /\.(edu|ac\.in|edu\.in|ac\.uk|edu\.au)$/;
    var coarse = window.matchMedia('(pointer: coarse)').matches;
    var opener = null;
    var loading = null;
    var mode = 'signin';
    var working = false; // a sign-in is in progress: ignore intermediate auth events
    var user = null; // { uid, name, email } shown in the header
    var appUser = null; // who the web app says is signed in (bridge), once known
    var refState = { code: '', valid: null };

    function loadScript(src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = function () { s.remove(); reject(new Error('auth-unavailable')); };
        document.head.appendChild(s);
      });
    }
    function loadAuth() {
      if (window.__lzAuth) return Promise.resolve(window.__lzAuth);
      if (loading) return loading;
      var q = '?v=' + encodeURIComponent(VERSION);
      var keyStep = window.__LZ_FB_KEY__
        ? Promise.resolve()
        : loadScript('/assets/js/fb-key.js' + q);
      loading = keyStep.then(function () {
        if (!window.__LZ_FB_KEY__) throw new Error('auth-unavailable');
        return loadScript('/assets/js/auth.js' + q);
      }).then(function () {
        if (!window.__lzAuth) throw new Error('auth-unavailable');
        return window.__lzAuth;
      }).catch(function (err) {
        loading = null;
        throw err;
      });
      return loading;
    }

    // ── Shared session with the web app ──────────────────────────────────
    var bridge = null;
    var bridgeSeq = 0;
    var bridgeWait = {};
    function openBridge() {
      if (bridge) return bridge;
      bridge = new Promise(function (resolve, reject) {
        var f = document.createElement('iframe');
        var done = false;
        var timer = setTimeout(fail, 8000);
        function fail() {
          if (done) return;
          done = true; clearTimeout(timer);
          window.removeEventListener('message', onMsg);
          f.remove();
          reject(new Error('bridge-unavailable'));
        }
        function onMsg(e) {
          if (e.origin !== APP_ORIGIN || e.source !== f.contentWindow) return;
          var d = e.data;
          if (!d || d.lz !== 1) return;
          if (d.op === 'ready') { if (!done) { done = true; clearTimeout(timer); resolve(f); } return; }
          var w = bridgeWait[d.id];
          if (w) { delete bridgeWait[d.id]; w(d); }
        }
        window.addEventListener('message', onMsg);
        // Loaded but never said hello (not deployed, blocked, error page): give up quickly.
        f.addEventListener('load', function () { setTimeout(fail, 2500); });
        f.hidden = true;
        f.tabIndex = -1;
        f.title = 'Lyzavo';
        f.setAttribute('aria-hidden', 'true');
        f.src = BRIDGE_URL;
        document.body.appendChild(f);
      });
      return bridge;
    }
    // → reply { ok, user: { uid, name, email } | null }; rejects if the bridge isn't there
    function bridgeCall(op, extra) {
      return openBridge().then(function (f) {
        return new Promise(function (resolve, reject) {
          var id = ++bridgeSeq;
          var t = setTimeout(function () { delete bridgeWait[id]; reject(new Error('bridge-timeout')); }, 5000);
          bridgeWait[id] = function (d) {
            clearTimeout(t);
            if (d.ok) resolve(d); else reject(new Error(d.error || 'bridge-error'));
          };
          var m = { lz: 1, op: op, id: id };
          if (extra) for (var k in extra) m[k] = extra[k];
          f.contentWindow.postMessage(m, APP_ORIGIN);
        });
      });
    }
    function appProfile(u) {
      return u && typeof u.uid === 'string'
        ? { uid: u.uid, name: String(u.name || '').slice(0, 60), email: String(u.email || '').slice(0, 254) }
        : null;
    }
    function idle(fn, ms) {
      if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: ms || 2500 });
      else setTimeout(fn, 1200);
    }

    // ── Signed-in state ───────────────────────────────────────────────────
    function firstName(n) { return String(n || '').trim().split(/\s+/)[0].slice(0, 24); }
    function initialOf(p) {
      var s = String((p && (p.name || p.email)) || '').trim();
      var c = s ? Array.from(s)[0].toUpperCase() : '';
      return c && /\S/.test(c) ? c : '•';
    }
    function paintUser(p, initial) {
      var on = !!p;
      root.classList.toggle('lz-in', on);
      $$('[data-user-initial]').forEach(function (el) { el.textContent = on ? (initial || initialOf(p)) : ''; });
      $$('[data-user-name]').forEach(function (el) { el.textContent = on ? (p.name || 'Your account') : ''; });
      $$('[data-user-email]').forEach(function (el) { el.textContent = on ? (p.email || '') : ''; el.hidden = !(on && p.email); });
      if (!on) closeMenu();
    }
    function readHint() {
      try { var h = JSON.parse(localStorage.getItem('lz-user') || 'null'); return h && typeof h === 'object' ? h : null; } catch (e) { return null; }
    }
    // shared: this sign-in is also the web app's (true / false; undefined keeps the old value)
    function remember(p, shared) {
      user = p || null;
      try {
        if (p) {
          var prev = readHint();
          var s = shared === undefined ? !!(prev && prev.s) : !!shared;
          localStorage.setItem('lz-user', JSON.stringify({ n: firstName(p.name), i: initialOf(p), s: s ? 1 : 0 }));
        } else localStorage.removeItem('lz-user');
      } catch (e) {}
      paintUser(user);
    }
    function signOutSite() {
      loadAuth().then(function (a) { return a.signOut(); }).catch(function () {});
    }
    function signedIn() { return !!user || root.classList.contains('lz-in'); }

    var watching = false;
    function watch() {
      if (watching || !window.__lzAuth) return;
      watching = true;
      // The web app's session wins when the bridge has told us about it.
      window.__lzAuth.onChange(function (p) { if (!working && !appUser) remember(p); });
    }

    // Signed in on an earlier visit: show it now (hint), then, when idle, ask the web app
    // who is signed in there. The web app's session is the source of truth:
    //  - signed in there → show that account here (even if it signed in on the app)
    //  - signed out there after sharing a session with us → sign out here too
    //  - bridge unreachable, or a website-only session → confirm with Firebase here
    (function () {
      var hint = readHint();
      if (hint) paintUser({ name: String(hint.n || '').slice(0, 24), email: '' }, String(hint.i || '').slice(0, 2));
      else root.classList.remove('lz-in');
      function confirmHere() {
        if (!hint) return;
        loadAuth().then(function (a) { return a.ready(); }).then(function (p) { if (!appUser) remember(p); watch(); }, function () {});
      }
      idle(function () {
        bridgeCall('who').then(function (r) {
          var app = appProfile(r.user);
          if (app) {
            appUser = app;
            remember(app, true);
            // A different account was signed in on this website: drop it.
            if (hint) loadAuth().then(function (a) { return a.ready(); }).then(function (p) { if (p && p.uid !== app.uid) signOutSite(); }, function () {});
          } else if (hint && hint.s) {
            remember(null);
            signOutSite();
          } else {
            confirmHere();
          }
        }, confirmHere);
      });
    })();

    // ── Account menu (header) ─────────────────────────────────────────────
    function closeMenu() {
      if (!menu || menu.hidden) return;
      menu.hidden = true;
      avatarBtn && avatarBtn.setAttribute('aria-expanded', 'false');
    }
    if (avatarBtn && menu) {
      avatarBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var show = menu.hidden;
        menu.hidden = !show;
        avatarBtn.setAttribute('aria-expanded', String(show));
        if (show && !coarse) { var f = $('.um-item', menu); f && f.focus(); }
      });
      document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); avatarBtn.focus(); } });
    }
    $$('[data-auth-signout]').forEach(function (b) {
      b.addEventListener('click', function () {
        closeMenu();
        closeSheet(true);
        appUser = null;
        remember(null);
        // One sign-out for both: the website and the web app in this browser.
        bridgeCall('out').catch(function () {});
        signOutSite();
      });
    });

    // ── Popup views ───────────────────────────────────────────────────────
    function setMode(m, animate) {
      if (m === mode) return;
      var side = $('.auth-side', modal);
      var main = $('.auth-main', modal);
      var flip = animate && !reduceMotion && side.animate && window.matchMedia('(min-width: 761px)').matches;
      var s1 = flip && side.getBoundingClientRect();
      var m1 = flip && main.getBoundingClientRect();
      mode = m;
      dialog.classList.toggle('is-signup', m === 'signup');
      sidePanel(m);
      if (!flip) return;
      // Slide the purple panel across, like the app's login screen.
      var s2 = side.getBoundingClientRect();
      var m2 = main.getBoundingClientRect();
      var ease = { duration: 700, easing: 'cubic-bezier(.2,.85,.25,1)' };
      side.animate([{ transform: 'translateX(' + (s1.left - s2.left) + 'px)' }, { transform: 'none' }], ease);
      main.animate([{ transform: 'translateX(' + (m1.left - m2.left) + 'px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], ease);
    }
    function sidePanel(key) {
      $$('[data-auth-side]', modal).forEach(function (s) {
        var show = s.getAttribute('data-auth-side') === key;
        if (s.hidden === show) s.hidden = !show;
      });
    }
    function view(name, animate) {
      if (name === 'signin' || name === 'signup') setMode(name, animate);
      sidePanel(name === 'busy' ? 'busy' : mode);
      $$('[data-auth-view]', modal).forEach(function (v) { v.hidden = v.getAttribute('data-auth-view') !== name; });
      var first = $('[data-auth-view="' + name + '"] input', modal);
      if (first && !coarse) setTimeout(function () { first.focus({ preventScroll: true }); }, 40);
      var main = $('.auth-main', modal);
      main && (main.scrollTop = 0);
    }
    function msg(scope, text, ok, linkHref, linkText) {
      var m = $('.auth-msg', scope);
      if (!m) return;
      m.textContent = '';
      if (!text) { m.hidden = true; return; }
      m.appendChild(document.createTextNode(text));
      if (linkHref && linkHref.charAt(0) === '#') {
        // switches the popup to another view (sign in, sign up, reset)
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'auth-link'; b.textContent = linkText;
        b.addEventListener('click', function () { goView(linkHref.slice(1)); });
        m.appendChild(document.createTextNode(' ')); m.appendChild(b);
      } else if (linkHref) {
        var a = document.createElement('a'); a.href = linkHref; a.textContent = ' ' + linkText; m.appendChild(a);
      }
      m.classList.toggle('ok', !!ok);
      m.hidden = false;
    }
    function clearMsgs() { msg(form, ''); msg(upForm, ''); msg(resetForm, ''); }
    function busy(btn, on) { if (btn) { btn.classList.toggle('is-busy', on); btn.disabled = on; } }
    function googleBusy(on) { googleBtns.forEach(function (b) { busy(b, on); }); }
    function bad(input, text) { msg(input.form, text); input.focus(); return false; }

    function goView(to) {
      // carry the typed email between sign in, sign up and reset
      var em = (mode === 'signup' ? upForm : form).elements.email.value.trim();
      if (em && to === 'reset' && !resetForm.elements.email.value) resetForm.elements.email.value = em;
      if (em && to === 'signup' && !upForm.elements.email.value) upForm.elements.email.value = em;
      if (em && to === 'signin' && !form.elements.email.value) form.elements.email.value = em;
      clearMsgs();
      view(to, true);
    }

    function showModal(trigger) {
      opener = trigger || document.activeElement;
      closeSheet(true);
      closeMenu();
      if (!modal.hidden) return;
      modal.hidden = false;
      document.body.classList.add('auth-open');
      requestAnimationFrame(function () { requestAnimationFrame(function () { modal.classList.add('open'); }); });
    }
    function open(m, trigger) {
      showModal(trigger);
      clearMsgs();
      view(m || 'signin', false);
      googleBusy(!window.__lzAuth);
      loadAuth().then(function () { googleBusy(false); }, function () { googleBusy(false); });
    }
    function close() {
      if (modal.hidden || working) return;
      modal.classList.remove('open');
      document.body.classList.remove('auth-open');
      setTimeout(function () {
        modal.hidden = true;
        form.reset(); upForm.reset(); resetForm.reset();
        setRef('', null);
        busy($('.auth-submit', form), false); busy($('.auth-submit', upForm), false); busy($('.auth-submit', resetForm), false); googleBusy(false);
        $$('.pw-toggle', modal).forEach(function (b) { setPw(b.closest('form'), false); });
      }, reduceMotion ? 0 : 320);
      opener && opener.focus && opener.focus({ preventScroll: true });
    }

    // Progress / success screen
    function showBusy(title, text, pending) {
      view('busy');
      var box = $('[data-auth-view="busy"]', modal);
      box.classList.toggle('pending', !!pending);
      $('[data-auth-busy-title]', modal).textContent = title;
      $('[data-auth-busy-text]', modal).textContent = text;
      $('.auth-progress', modal).hidden = false;
      $('[data-auth-done-actions]', modal).hidden = true;
    }
    function showChoice(title, text, href) {
      showBusy(title, text, false);
      $('.auth-progress', modal).hidden = true;
      var actions = $('[data-auth-done-actions]', modal);
      $('[data-auth-continue]', actions).setAttribute('href', href);
      actions.hidden = false;
    }

    function goTo(url, t0) {
      var minWait = reduceMotion ? 100 : 850;
      setTimeout(function () { window.location.assign(url); }, Math.max(0, minWait - (Date.now() - t0)));
    }
    function siteHandoff(ref) {
      return SITE_HANDOFF + (typeof ref === 'string' && REF_OK.test(ref) ? '&ref=' + ref : '');
    }
    // Continue on the web app (/web), signed in as the account signed in here:
    // 1. store this session as the web app's (bridge), then open /handoff#via=site
    // 2. bridge unavailable → one-time hand-off code (Cloud Function)
    var afterSignInFlow = false;
    function continueToApp(ref, afterSignIn, t0) {
      afterSignInFlow = !!afterSignIn;
      loadAuth().then(function (a) {
        return a.session().then(function (sess) {
          if (!sess) { failed('signed-out'); return; }
          return bridgeCall('set', { user: sess }).then(function (r) {
            var app = appProfile(r.user);
            if (!app || app.uid !== sess.uid) throw new Error('bridge-mismatch');
            appUser = app;
            remember(user || app, true);
            goTo(siteHandoff(ref), t0);
          }).catch(viaCode);
        }, function (e) {
          var c = (e && e.code) || '';
          if (c === 'auth/user-disabled') failed('denied');
          else if (/user-token-expired|user-not-found|invalid-user-token/.test(c)) failed('reauth');
          else viaCode();
        });
      }, function () { failed(); });

      function viaCode() {
        loadAuth().then(function (a) { return a.handoff(ref); }).then(function (r) {
          if (r && typeof r.url === 'string') {
            // Keep only the code and rebuild the URL here, so the destination is always APP_ROOT.
            var hc = /\/handoff#code=([A-Za-z0-9_-]{20,64})(&ref=[A-Z0-9]{3,16})?$/.exec(r.url);
            if (hc) { goTo(HANDOFF_PREFIX + hc[1] + (hc[2] || ''), t0); return; }
          }
          failed(r && r.error);
        }, function () { failed(); });
      }
    }
    function failed(err) {
      working = false;
      if (err === 'reauth' || err === 'signed-out' || err === 'denied') {
        appUser = null;
        remember(null);
        signOutSite();
        view('signin');
        msg(form, err === 'denied' ? 'This account can’t be opened. Contact lyzavo.xyz@gmail.com for help.' : 'For your security, please sign in again.');
        return;
      }
      // Neither way to share the session is reachable right now. Already-signed-in
      // visitors simply open the app; right after a sign-in we let them choose.
      if (afterSignInFlow) {
        showChoice('You’re signed in', 'We couldn’t open the web app automatically just now. Continue to the web app, or stay on the website.', APP_LOGIN);
      } else {
        window.location.assign(APP_HOME);
      }
    }
    function finishSignedIn(p, ref, isNew) {
      remember(p);
      var first = firstName(p && p.name);
      var title = isNew === true ? 'Welcome to Lyzavo' : isNew === false ? 'Welcome back' : 'Welcome';
      showBusy(title + (first ? ', ' + first : '') + '!', 'You’re signed in. Opening your workspace…', false);
      continueToApp(ref, true, Date.now());
    }
    function openApp(trigger) {
      showModal(trigger);
      working = true;
      showBusy('Opening your workspace', 'Signing you in to the Lyzavo web app…', true);
      var t0 = Date.now();
      // Already signed in to the web app: open it as that account.
      bridgeCall('who').then(function (r) {
        var app = appProfile(r.user);
        if (!app) { fromSite(); return; }
        appUser = app;
        remember(app, true);
        goTo(SITE_HANDOFF, t0);
      }, fromSite);
      // Otherwise share this website's session with it.
      function fromSite() {
        loadAuth().then(function (a) { return a.ready(); }).then(function (p) {
          if (!p) { working = false; appUser = null; remember(null); view('signin'); msg(form, 'Your session ended. Please sign in again.'); return; }
          remember(p); watch();
          continueToApp(null, false, t0);
        }, function () { window.location.assign(APP_HOME); });
      }
    }

    function errorText(err) {
      var code = (err && err.code) || (err && err.message) || '';
      switch (code) {
        case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': case 'auth/invalid-login-credentials':
          return ['That email and password don’t match. Try again, or', '#reset', 'reset your password.'];
        case 'auth/invalid-email':
          return ['Enter a valid email address.'];
        case 'auth/email-already-in-use':
          return ['An account with this email already exists.', '#signin', 'Sign in instead →'];
        case 'auth/weak-password':
          return ['Password must be at least 8 characters long.'];
        case 'auth/too-many-requests':
          return ['Too many attempts. Please wait a minute and try again, or reset your password.'];
        case 'auth/user-disabled':
          return ['This account is suspended. Contact lyzavo.xyz@gmail.com for help.'];
        case 'auth/network-request-failed': case 'auth-unavailable':
          return ['No connection. Check your internet and try again.'];
        case 'auth/popup-blocked':
          return ['Your browser blocked the Google window. Allow pop-ups for lyzavo.xyz and try again.'];
        case 'auth/account-exists-with-different-credential':
          return ['This email already has a password sign-in. Sign in with your email and password.'];
        case 'auth/popup-closed-by-user': case 'auth/cancelled-popup-request': case 'auth/user-cancelled':
          return null;
        default:
          return ['Something went wrong. Please try again in a moment.'];
      }
    }

    // ── Opening the popup ─────────────────────────────────────────────────
    // Any sign-in / sign-up link (they still work as plain links without JS or with
    // modifier keys). Signed-in visitors go straight to their workspace instead.
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (modal.contains(a)) return;
      var href = a.getAttribute('href') || '';
      var kind = a.getAttribute('data-auth');
      var inApp = appPath(href);
      var toApp = inApp !== null;
      if (!kind && !toApp) return;
      if (signedIn()) { e.preventDefault(); openApp(a); return; }
      var isLogin = toApp && /^\/login(\?|$)/.test(inApp);
      if (kind === 'signin' || kind === 'signup' || isLogin) {
        e.preventDefault();
        open(kind === 'signup' || /type=signup/.test(href) ? 'signup' : 'signin', a);
      }
      // Other links to the app (e.g. "Open the web app") open it normally when signed out.
    });
    // Warm up the sign-in code when someone is about to click
    var warmed = false;
    function warm(e) {
      if (warmed) return;
      var a = e.target.closest && e.target.closest('a[href], [data-auth]');
      if (!a || (!a.hasAttribute('data-auth') && appPath(a.getAttribute('href')) === null)) return;
      warmed = true;
      loadAuth().catch(function () {});
    }
    document.addEventListener('pointerover', warm, { passive: true });
    document.addEventListener('focusin', warm);
    document.addEventListener('touchstart', warm, { passive: true });

    $$('[data-auth-close]', modal).forEach(function (b) { b.addEventListener('click', close); });
    // An old error goes away as soon as the visitor edits a field.
    [form, upForm, resetForm].forEach(function (f) {
      f.addEventListener('input', function () { var m = $('.auth-msg', f); if (m && !m.hidden) msg(f, ''); });
    });
    $$('[data-auth-go]', modal).forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); goView(b.getAttribute('data-auth-go')); });
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = $$('a[href], button:not([disabled]), input:not([disabled])', dialog).filter(function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    function setPw(formEl, on) {
      if (!formEl) return;
      $$('input[name="password"], input[name="confirm"]', formEl).forEach(function (i) { i.type = on ? 'text' : 'password'; });
      var b = $('.pw-toggle', formEl);
      if (b) { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); }
    }
    $$('.pw-toggle', modal).forEach(function (b) {
      b.addEventListener('click', function () { var f = b.closest('form'); setPw(f, f.elements.password.type === 'password'); });
    });

    // ── Sign in ───────────────────────────────────────────────────────────
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = form.elements.email.value.trim();
      var pw = form.elements.password.value;
      if (!EMAIL_OK.test(email)) return bad(form.elements.email, 'Enter a valid email address.');
      if (!pw) return bad(form.elements.password, 'Enter your password.');
      msg(form, '');
      var btn = $('.auth-submit', form);
      busy(btn, true);
      working = true;
      loadAuth().then(function (a) { return a.email(email, pw); }).then(function (p) {
        form.reset();
        busy(btn, false);
        finishSignedIn(p, null, false);
        watch();
      }, function (err) {
        working = false;
        busy(btn, false);
        var t = errorText(err);
        if (t) msg(form, t[0], false, t[1], t[2]);
      });
    });

    // ── Sign up ───────────────────────────────────────────────────────────
    function trustedEmail(email) {
      var d = (email.split('@').pop() || '').toLowerCase();
      return TRUSTED.indexOf(d) >= 0 || TRUSTED_PART.test(d) || ACADEMIC.test(d);
    }
    var refEl = upForm.elements.ref;
    var refOut = $('[data-ref-state]', upForm);
    var refTimer = null;
    function setRef(code, valid, owner) {
      refState = { code: code, valid: valid };
      refOut.className = 'ref-state' + (valid === true ? ' ok' : valid === false ? ' bad' : code ? ' wait' : '');
      refOut.textContent = !code ? '' : valid === true ? '✓ ' + (owner ? 'From ' + owner : 'Verified') : valid === false ? 'Not found' : valid === 'checking' ? 'Checking…' : '';
    }
    function checkRef() {
      var code = refEl.value.trim().toUpperCase();
      if (!code) { setRef('', null); return; }
      if (!REF_OK.test(code)) { setRef(code, false); return; }
      if (refState.code === code && refState.valid !== null && refState.valid !== 'checking') return;
      setRef(code, 'checking');
      loadAuth().then(function (a) { return a.checkReferral(code); }).then(function (r) {
        if (refEl.value.trim().toUpperCase() !== code) return;
        setRef(code, r.valid === null ? null : r.valid, r.ownerName);
      }, function () { setRef(code, null); });
    }
    refEl.addEventListener('input', function () {
      var v = refEl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (v !== refEl.value) refEl.value = v;
      setRef(v, null);
      clearTimeout(refTimer);
      if (v.length >= 3) refTimer = setTimeout(checkRef, 650);
    });
    refEl.addEventListener('blur', checkRef);
    upForm.elements.mobile.addEventListener('input', function () {
      var v = upForm.elements.mobile.value.replace(/\D/g, '').slice(0, 10);
      if (v !== upForm.elements.mobile.value) upForm.elements.mobile.value = v;
    });

    upForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = upForm.elements;
      var name = f.name.value.trim().replace(/\s+/g, ' ');
      var mobile = f.mobile.value.replace(/\D/g, '');
      var email = f.email.value.trim();
      var pw = f.password.value;
      var ref = f.ref.value.trim().toUpperCase();
      if (name.length < 2) return bad(f.name, 'Enter your full name.');
      if (mobile.length !== 10) return bad(f.mobile, mobile ? 'Enter a valid 10-digit mobile number.' : 'Enter your mobile number.');
      if (!EMAIL_OK.test(email)) return bad(f.email, 'Enter a valid email address.');
      if (!trustedEmail(email)) return bad(f.email, 'Please use an email from a recognized provider (Gmail, Outlook, Yahoo, iCloud…) or your college email.');
      if (pw.length < 8) return bad(f.password, 'Password must be at least 8 characters long.');
      if (pw !== f.confirm.value) return bad(f.confirm, 'Passwords do not match.');
      if (ref && !REF_OK.test(ref)) return bad(f.ref, 'That referral code doesn’t look right. Check it, or leave it empty.');
      msg(upForm, '');
      var btn = $('.auth-submit', upForm);
      busy(btn, true);
      working = true;
      loadAuth().then(function (a) {
        var check = ref ? (refState.code === ref && refState.valid === true ? Promise.resolve({ valid: true }) : a.checkReferral(ref)) : Promise.resolve({ valid: true });
        return check.then(function (r) {
          if (r && r.valid === false) { var err = new Error('bad-ref'); err.code = 'bad-ref'; throw err; }
          return a.signup({ name: name, mobile: mobile, email: email, password: pw });
        });
      }).then(function (p) {
        upForm.reset();
        setRef('', null);
        busy(btn, false);
        finishSignedIn(p, ref || null, true);
        watch();
      }, function (err) {
        working = false;
        busy(btn, false);
        if (err && err.code === 'bad-ref') { setRef(ref, false); bad(f.ref, 'That referral code wasn’t found. Check it with your friend, or leave it empty.'); return; }
        var t = errorText(err);
        if (t) msg(upForm, t[0], false, t[1], t[2]);
      });
    });

    // ── Google (sign in and sign up) ──────────────────────────────────────
    googleBtns.forEach(function (gb) {
      gb.addEventListener('click', function () {
        var scope = mode === 'signup' ? upForm : form;
        msg(scope, '');
        if (!window.__lzAuth) {
          googleBusy(true);
          loadAuth().then(function () { googleBusy(false); msg(scope, 'Ready. Tap “Continue with Google” again.', true); },
            function () { googleBusy(false); msg(scope, 'Sign-in couldn’t load. Check your connection and try again.'); });
          return;
        }
        busy(gb, true);
        working = true;
        // Called synchronously inside the click so the Google window is not blocked.
        window.__lzAuth.google().then(function (p) {
          busy(gb, false);
          finishSignedIn(p, null, null);
          watch();
        }, function (err) {
          working = false;
          busy(gb, false);
          var t = errorText(err);
          if (t) msg(scope, t[0], false, t[1], t[2]);
        });
      });
    });

    // ── Reset password ────────────────────────────────────────────────────
    resetForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = resetForm.elements.email.value.trim();
      if (!EMAIL_OK.test(email)) { msg(resetForm, 'Enter a valid email address.'); return; }
      var btn = $('.auth-submit', resetForm);
      busy(btn, true);
      loadAuth().then(function (a) { return a.reset(email); }).then(null, function (err) {
        if (err && (err.code === 'auth/too-many-requests' || err.code === 'auth/network-request-failed' || err.message === 'auth-unavailable')) throw err;
      }).then(function () {
        busy(btn, false);
        // Same message whether or not the account exists (no account enumeration).
        msg(resetForm, 'If an account exists for ' + email + ', a reset link is on its way. Check your inbox and spam folder.', true);
      }, function (err) {
        busy(btn, false);
        var t = errorText(err);
        if (t) msg(resetForm, t[0]);
      });
    });
  })();

  // ═════════════════════════════════════════════════════════════════════════
  // Live content (Website Manager in the admin → Firestore app_config/*)
  // ═════════════════════════════════════════════════════════════════════════

  function decode(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('nullValue' in v) return null;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
    if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
    return null;
  }
  function decodeFields(fields) { var o = {}; Object.keys(fields || {}).forEach(function (k) { o[k] = decode(fields[k]); }); return o; }

  function fetchDoc(name) {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var t = ctrl && setTimeout(function () { ctrl.abort(); }, 6000);
    return fetch(DOCS + name, { signal: ctrl && ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { t && clearTimeout(t); return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.fields ? decodeFields(j.fields) : null; })
      .catch(function () { return null; });
  }

  var HOSTS = {
    instagram: ['instagram.com'], linkedin: ['linkedin.com'], x: ['x.com', 'twitter.com'], youtube: ['youtube.com', 'youtu.be'],
    facebook: ['facebook.com', 'fb.com'], whatsapp: ['wa.me', 'whatsapp.com'], telegram: ['t.me', 'telegram.me'],
    play: ['play.google.com'], site: ['lyzavo.xyz']
  };
  function safeUrl(value, kind) {
    if (typeof value !== 'string' || !value) return null;
    // Links saved in the CMS before the move still say web.lyzavo.xyz: send them to /web.
    if (kind === 'site') { var legacy = /^https:\/\/web\.lyzavo\.xyz(?=\/|$)/.exec(value); if (legacy) value = APP_ROOT + (value.slice(legacy[0].length) || '/'); }
    try {
      var u = new URL(value);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      var h = u.hostname.toLowerCase();
      var ok = (HOSTS[kind] || []).some(function (a) { return h === a || h.slice(-(a.length + 1)) === '.' + a; });
      return ok ? u.toString() : null;
    } catch (e) { return null; }
  }
  var EMAIL_RE = /^[^\s@<>"']{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/i;
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 300) : ''; }
  function setText(sel, value) { if (!value) return; $$(sel).forEach(function (el) { el.textContent = value; }); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function roundUpStat(raw) {
    var n = Math.floor(Number(raw) || 0);
    if (n <= 0) return 0;
    var step = n < 10000 ? 100 : n < 100000 ? 1000 : n < 1000000 ? 10000 : 100000;
    return Math.ceil(n / step) * step;
  }
  function formatStat(r) {
    if (r <= 0) return '';
    if (r < 1000) return String(r);
    var trim = function (v) { return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, ''); };
    return r < 1000000 ? trim(r / 1000) + 'K' : trim(r / 1000000) + 'M';
  }

  // Used when the numbers have been synced but no content was published from the admin yet.
  var DEFAULT_STATS = {
    enabled: true, heading: 'People are already building with Lyzavo', approxLabel: 'Nearly',
    items: [
      { key: 'users', label: 'Job seekers', mode: 'auto', visible: true },
      { key: 'resumes', label: 'Resumes created', mode: 'auto', visible: true },
      { key: 'atsScans', label: 'ATS checks run', mode: 'auto', visible: true },
      { key: 'referrals', label: 'Friends referred', mode: 'auto', visible: true }
    ]
  };

  // "180+" style uses numbers rounded DOWN so the plus is always true.
  function roundDownStat(raw) {
    var n = Math.floor(Number(raw) || 0);
    if (n <= 0) return 0;
    if (n < 10) return n;
    var step = n < 1000 ? 10 : n < 10000 ? 100 : n < 100000 ? 1000 : n < 1000000 ? 10000 : 100000;
    return Math.floor(n / step) * step;
  }
  // Writes a heading and gives the word "Lyzavo" the brand gradient.
  function brandText(node, text) {
    node.textContent = '';
    String(text).split(/(Lyzavo)/).forEach(function (p) {
      if (!p) return;
      if (p === 'Lyzavo') node.appendChild(el('span', 'grad', p)); else node.appendChild(document.createTextNode(p));
    });
  }

  var statsSig = '';
  function renderStats(statsCfg, doc) {
    var statsEl = $('#stats');
    if (!statsEl || !statsCfg) return;
    var floor = doc && doc.liveStatsFloor;
    var plus = statsCfg.style !== 'nearly' && !!floor;
    var live = (plus ? floor : doc && doc.liveStats) || {};
    var round = plus ? roundDownStat : roundUpStat;
    var approx = plus ? '' : str(statsCfg.approxLabel, 16) || (statsCfg.style !== 'nearly' ? 'Nearly' : '');
    var items = (statsCfg.items || []).filter(function (s) { return s && s.visible; }).map(function (s) {
      var v = s.mode === 'manual' ? round(s.manualValue) : round(live[s.key]);
      return { label: str(s.label, 40), value: v };
    }).filter(function (s) { return s.value > 0; });
    if (!statsCfg.enabled || !items.length) { statsEl.hidden = true; return; }
    statsEl.hidden = false;
    var head = $('[data-cms="stats.heading"]', statsEl);
    if (head && statsCfg.heading) brandText(head, str(statsCfg.heading, 90));
    var sig = JSON.stringify([items, plus, approx]);
    if (sig === statsSig) return; // same numbers: keep the row that is already shown
    statsSig = sig;
    var grid = $('.stats', statsEl); grid.textContent = '';
    items.forEach(function (s) {
      var box = el('div', 'stat');
      if (approx) box.appendChild(el('span', 'approx', approx));
      var num = el('span', 'num'); num.setAttribute('data-count', String(s.value));
      num.appendChild(el('span', 'n', formatStat(s.value)));
      if (plus) num.appendChild(el('span', 'plus', '+'));
      box.appendChild(num);
      box.appendChild(el('span', 'label', s.label));
      grid.appendChild(box);
    });
    countUp(statsEl);
  }

  function applyWebsite(doc) {
    if (!doc) return;
    var live = doc.liveStats || {};
    if (!doc.content) { renderStats(DEFAULT_STATS, doc); return; }
    var c = doc.content;

    // Hero
    if (c.hero) {
      setText('[data-cms="hero.eyebrow"]', str(c.hero.eyebrow, 40));
      setText('[data-cms="hero.headline"]', str(c.hero.headline, 60));
      $$('[data-cms="hero.highlight"]').forEach(function (n) { n.textContent = str(c.hero.highlight, 60); n.hidden = !c.hero.highlight; });
      setText('[data-cms="hero.subheadline"]', str(c.hero.subheadline, 260));
      setText('[data-cms="hero.primaryCta"]', str(c.hero.primaryCta, 32));
      setText('[data-cms="hero.secondaryCta"]', str(c.hero.secondaryCta, 24));
    }

    // Announcement
    if (announce && c.announcement) {
      var a = c.announcement;
      var key = str(a.text, 140);
      var closed = false; try { closed = sessionStorage.getItem('lz-announce-closed') === key; } catch (e) {}
      if (a.enabled && key && !closed) {
        var txt = $('[data-announce-text]', announce); txt.textContent = key;
        var link = $('[data-announce-link]', announce); var href = safeUrl(a.linkUrl, 'site');
        if (href && a.linkLabel) { link.href = href; link.textContent = str(a.linkLabel, 30) + ' →'; link.hidden = false; } else link.hidden = true;
        announce.setAttribute('data-key', key);
        announce.hidden = false;
      } else announce.hidden = true;
    }

    // Sections on/off
    var sections = c.sections || {};
    ['templates', 'download', 'aiPromise'].forEach(function (k) {
      if (typeof sections[k] === 'boolean') $$('[data-section="' + k + '"]').forEach(function (n) { n.hidden = !sections[k]; });
    });

    renderStats(c.stats || DEFAULT_STATS, doc);
    try { applySite(c); } catch (e) {}

    // ATS / company strip
    var logos = $('#logos');
    if (logos && c.companies) {
      var names = (c.companies.names || []).map(function (n) { return str(n, 40); }).filter(Boolean);
      if (!c.companies.enabled || !names.length) logos.hidden = true;
      else {
        logos.hidden = false;
        setText('[data-cms="companies.heading"]', str(c.companies.heading, 120));
        var track = $('.marquee-track', logos); track.textContent = '';
        names.concat(names).forEach(function (n, i) { var s = el('span', null, n); if (i >= names.length) s.setAttribute('aria-hidden', 'true'); track.appendChild(s); });
      }
    }

    // FAQ
    var faq = $('#faq');
    if (faq && c.faq) {
      var list = (c.faq.items || []).filter(function (f) { return f && f.q && f.a; });
      if (!c.faq.enabled || !list.length) faq.hidden = true;
      else {
        faq.hidden = false;
        var wrap = $('.faq', faq); wrap.textContent = '';
        list.forEach(function (f, i) {
          var d = el('details'); if (i === 0) d.open = true;
          d.appendChild(el('summary', null, str(f.q, 160)));
          d.appendChild(el('p', null, str(f.a, 900)));
          wrap.appendChild(d);
        });
        setupFaq(wrap);
      }
    }

    // Reviews settings are applied in applyReviews
    window.__lzReviewCfg = c.reviews || null;

    // Links
    var L = c.links || {};
    var play = safeUrl(L.playStore, 'play');
    if (play) $$('[data-link="play"]').forEach(function (n) { n.href = play; });
    if (L.email && EMAIL_RE.test(L.email)) {
      $$('[data-link="email"]').forEach(function (n) { n.href = 'mailto:' + L.email; if (n.hasAttribute('data-show-text')) n.textContent = L.email; });
    }
    if (L.supportEmail && EMAIL_RE.test(L.supportEmail)) {
      $$('[data-link="support-email"]').forEach(function (n) { n.href = 'mailto:' + L.supportEmail; if (n.hasAttribute('data-show-text')) n.textContent = L.supportEmail; });
    }
    var socials = L.socials || {};
    $$('[data-social]').forEach(function (n) {
      var k = n.getAttribute('data-social'); var href = safeUrl(socials[k], k);
      if (href) { n.href = href; n.hidden = false; } else n.hidden = true;
    });
  }

  // Every text / link / section / page the admin edited in Website Manager → Pages & content.
  // Text is always written with nodeValue / textContent (never HTML); links are validated.
  function ownTextNode(node) {
    for (var i = 0; i < node.childNodes.length; i++) {
      var k = node.childNodes[i];
      if (k.nodeType === 3 && k.nodeValue.trim()) return k;
    }
    return null;
  }
  function setOwnText(node, value) {
    var tn = ownTextNode(node);
    if (!tn) return;
    if (tn.__lzOrig == null) tn.__lzOrig = tn.nodeValue;
    var o = tn.__lzOrig;
    tn.nodeValue = value == null ? o : o.match(/^\s*/)[0] + value + o.match(/\s*$/)[0];
  }
  function off(node, hide) {
    node.classList.toggle('lz-off', !!hide);
    var li = node.parentElement;
    if (li && li.tagName === 'LI' && li.children.length === 1) li.classList.toggle('lz-off', !!hide);
  }
  function cleanHref(v) {
    if (typeof v !== 'string') return null;
    v = v.trim();
    if (!v) return null;
    if (/^\/(?!\/)\S*$/.test(v) || /^#[\w-]*$/.test(v)) return v;
    if (/^mailto:[^\s@<>"']+@[^\s@<>"']+$/i.test(v)) return v;
    try { var u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.toString() : null; } catch (e) { return null; }
  }
  function pagePath(href) {
    try {
      var u = new URL(href, location.origin);
      return u.origin === location.origin ? (u.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/') : null;
    } catch (e) { return null; }
  }

  // An edited link to another site opens in a new tab; undone when the edit is (only for tabs we set).
  function newTab(a, on) {
    if (on) { a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-lz-tab', ''); }
    else if (a.hasAttribute('data-lz-tab')) { a.removeAttribute('target'); a.removeAttribute('rel'); a.removeAttribute('data-lz-tab'); }
  }
  var pageOrig = null; // the page's own title / meta tags, before any page setting changed them
  function applySite(c) {
    var site = c.site || {};
    var texts = site.texts || {}, links = site.links || {}, secs = site.sections || {}, pages = site.pages || {};

    $$('[data-t]').forEach(function (n) {
      var v = texts[n.getAttribute('data-t')];
      setOwnText(n, typeof v === 'string' && v.trim() ? v.slice(0, 1500) : null); // 1500 = the admin's textLimit() cap
    });

    $$('[data-sec]').forEach(function (n) {
      if (n.hasAttribute('data-sec-lock')) return;
      n.classList.toggle('lz-off', secs[n.getAttribute('data-sec')] === false);
    });

    // pages switched off: hide every link to them; the page itself shows a short notice
    var offPaths = {};
    Object.keys(pages).forEach(function (k) { if (pages[k] && pages[k].enabled === false) offPaths['/' + k] = true; });

    $$('[data-l]').forEach(function (a) {
      var cfg = links[a.getAttribute('data-l')] || {};
      if (!a.hasAttribute('data-href0')) a.setAttribute('data-href0', a.getAttribute('href'));
      var fixed = a.hasAttribute('data-link') || a.hasAttribute('data-social') || a.hasAttribute('data-auth');
      var href = cfg.url && !fixed ? cleanHref(cfg.url) : null;
      a.setAttribute('href', href || a.getAttribute('data-href0'));
      newTab(a, !!href && /^https:/.test(href) && new URL(href).hostname !== location.hostname);
      var p = pagePath(a.getAttribute('href'));
      off(a, cfg.hidden === true || (p && offPaths[p]));
    });
    // links that aren't tagged (e.g. inside generated blocks) still respect switched-off pages
    $$('a[href^="/"]:not([data-l])').forEach(function (a) { var p = pagePath(a.getAttribute('href')); off(a, p && offPaths[p]); });
    // The mobile menu repeats the header links but isn't tagged itself (the build skips it as
    // aria-hidden), so a header link's edits (hidden / new address / new label) apply there too.
    // On phones, and on desktops too narrow for the links, the menu is the only place they show.
    var headLinks = $$('.site-header a[data-l]');
    $$('#mobile-sheet nav a:not([data-l])').forEach(function (m) {
      if (!m.hasAttribute('data-href0')) m.setAttribute('data-href0', m.getAttribute('href'));
      var src = headLinks.filter(function (a) { return a.getAttribute('data-href0') === m.getAttribute('data-href0'); })[0];
      if (!src) return;
      var cfg = links[src.getAttribute('data-l')] || {};
      m.setAttribute('href', src.getAttribute('href'));
      newTab(m, src.hasAttribute('data-lz-tab'));
      var tk = src.getAttribute('data-t'), stn = ownTextNode(src), mtn = ownTextNode(m);
      if (tk && stn && mtn) {
        if (mtn.__lzOrig == null) mtn.__lzOrig = mtn.nodeValue;
        // only when both say the same thing ("Features" / "Features", not "Download" / "Download the app")
        if (mtn.__lzOrig.trim() === (stn.__lzOrig != null ? stn.__lzOrig : stn.nodeValue).trim()) {
          var tv = texts[tk];
          setOwnText(m, typeof tv === 'string' && tv.trim() ? tv.slice(0, 1500) : null);
        }
      }
      var mp = pagePath(m.getAttribute('href'));
      off(m, cfg.hidden === true || (mp && offPaths[mp]));
    });

    var current = document.body.getAttribute('data-page');
    var pc = pages[current] || {};
    // The cached copy is applied first and the live one right after, so every page setting must
    // also be undoable: keep the page's own title / meta / content to restore them.
    if (!pageOrig) {
      pageOrig = { title: document.title, metas: $$('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"], meta[property="og:title"], meta[name="twitter:title"], meta[name="robots"]').map(function (m) { return [m, m.content]; }) };
    }
    pageOrig.metas.forEach(function (p) { p[0].content = p[1]; });
    document.title = pageOrig.title;
    if (pc.title) {
      document.title = str(pc.title, 120);
      $$('meta[property="og:title"], meta[name="twitter:title"]').forEach(function (m) { m.content = document.title; });
    }
    if (pc.description) $$('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]').forEach(function (m) { m.content = str(pc.description, 300); });
    var pageOff = pc.enabled === false && !!offPaths['/' + current];
    if (!pageOff && document.body.hasAttribute('data-page-off')) {
      // switched back on (the cached copy still had it off): put the page back
      document.body.removeAttribute('data-page-off');
      var main0 = $('#main');
      if (main0 && main0.__lzKeep) {
        main0.textContent = ''; main0.appendChild(main0.__lzKeep); main0.__lzKeep = null;
        return applySite(c); // once more, so the restored page gets this copy's text / link / section edits
      }
    }
    if (pageOff) { var robots = $('meta[name="robots"]'); if (robots) robots.content = 'noindex, follow'; }
    if (pageOff && !document.body.hasAttribute('data-page-off')) {
      document.body.setAttribute('data-page-off', '');
      var main = $('#main');
      if (main) {
        var keep = document.createDocumentFragment();
        while (main.firstChild) keep.appendChild(main.firstChild);
        main.__lzKeep = keep;
        var sec = el('section', 'page-hero page-off');
        var wrap = el('div', 'container');
        wrap.appendChild(el('span', 'kicker', 'Coming back soon'));
        wrap.appendChild(el('h1', null, str(pc.offTitle, 80) || 'This page is taking a short break'));
        wrap.appendChild(el('p', 'lead', str(pc.offText, 240) || 'We’re updating it right now. Everything else on Lyzavo works as usual.'));
        var act = el('div', 'actions');
        var home = el('a', 'btn btn-primary btn-lg', 'Go to the home page'); home.href = '/';
        act.appendChild(home); wrap.appendChild(act); sec.appendChild(wrap); main.appendChild(sec);
      }
    }

    // footer
    var f = c.footer || {};
    var year = String(new Date().getFullYear());
    $$('[data-cms="footer.copyright"]').forEach(function (n) { n.textContent = (str(f.copyright, 120) || '© {year} Lyzavo. All rights reserved.').replace(/\{year\}/g, year); });
    if (f.madeWith) $$('[data-cms="footer.madeWith"]').forEach(function (n) {
      n.textContent = '';
      str(f.madeWith, 120).split(/(♥|❤️|❤|Lyzavo)/).forEach(function (p) {
        if (!p) return;
        if (p === 'Lyzavo') n.appendChild(el('b', null, p));
        else if (/♥|❤/.test(p)) { var h = el('span', 'heart', '♥'); h.setAttribute('aria-label', 'love'); n.appendChild(h); }
        else n.appendChild(document.createTextNode(p));
      });
    });
    if (f.wordmark) {
      var word = str(f.wordmark, 24);
      $$('[data-cms="footer.wordmark"]').forEach(function (w) {
        w.textContent = '';
        var m = /^(.+?)(vo)$/i.exec(word);
        if (!m) { w.textContent = word; return; }
        w.appendChild(document.createTextNode(m[1]));
        w.appendChild(el('b', 'wm-vo', m[2]));
      });
    }

    // remember what to hide before the next page paints (read by theme-init.js)
    try {
      var hide = [];
      Object.keys(secs).forEach(function (k) { if (secs[k] === false) hide.push('[data-sec="' + k.replace(/[^\w-]/g, '') + '"]:not([data-sec-lock])'); });
      Object.keys(links).forEach(function (k) { if (links[k] && links[k].hidden === true) hide.push('[data-l="' + k.replace(/[^\w-]/g, '') + '"]'); });
      Object.keys(offPaths).forEach(function (p) { var q = p.replace(/[^\w\/-]/g, ''); hide.push('a[href="' + q + '"]', 'a[href^="' + q + '#"]'); });
      localStorage.setItem('lz-hide', hide.join(','));
    } catch (e) {}
    // the live switches are applied now (classes above): drop the first-paint guess made by
    // theme-init.js, otherwise a section / link / page switched back ON stayed hidden on this load
    try { if (window.__lzHideSheet) window.__lzHideSheet.replaceSync(''); } catch (e) {}
  }

  // Long reviews are clamped so every card is the same size; "Read more" expands one card.
  function initReviewMore(scope) {
    $$('.review', scope).forEach(function (fig) {
      var q = $('blockquote', fig), btn = $('.review-more', fig);
      if (!q || !btn) return;
      if (!fig.classList.contains('open')) btn.hidden = !(q.scrollHeight > q.clientHeight + 2);
      if (btn.__lz) return; btn.__lz = true;
      btn.addEventListener('click', function () {
        var open = fig.classList.toggle('open');
        btn.textContent = open ? 'Show less' : 'Read more';
        btn.setAttribute('aria-expanded', String(open));
      });
    });
  }
  initReviewMore(document);
  window.addEventListener('load', function () { initReviewMore(document); });
  window.addEventListener('resize', function () { initReviewMore(document); }, { passive: true });

  function applyReviews(doc) {
    var section = $('#reviews');
    if (!section || !doc || !Array.isArray(doc.reviews)) return;
    var cfg = window.__lzReviewCfg || { enabled: true, maxCount: 9, minRating: 4 };
    if (cfg.enabled === false) { section.hidden = true; return; }
    var list = doc.reviews.filter(function (r) { return r && r.isActive !== false && r.reviewText && Number(r.rating) >= (cfg.minRating || 1); })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    if (!list.length) { section.hidden = true; return; }
    if (cfg.heading) setText('[data-cms="reviews.heading"]', str(cfg.heading, 90));
    var all = doc.reviews.filter(function (r) { return r && r.isActive !== false && Number(r.rating) > 0; });
    var avg = all.reduce(function (s, r) { return s + Number(r.rating); }, 0) / (all.length || 1);
    setText('[data-review-avg]', avg.toFixed(1));
    setText('[data-review-count]', String(all.length));
    var grid = $('.reviews', section); grid.textContent = '';
    // icons are cloned from the baked page markup (static SVG, never review text)
    var playIcon = $('.review-src svg'), okIcon = $('.review-ok svg');
    list.slice(0, Math.max(3, Math.min(24, cfg.maxCount || 9))).forEach(function (r) {
      var fig = el('figure', 'card review reveal in');
      var top = el('div', 'review-top');
      var stars = el('div', 'stars'); stars.setAttribute('aria-label', Math.round(r.rating) + ' out of 5 stars');
      for (var i = 0; i < 5; i++) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('fill', i < Math.round(r.rating) ? 'currentColor' : 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.5');
        var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', 'm12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z');
        svg.appendChild(p); stars.appendChild(svg);
      }
      top.appendChild(stars);
      var src = el('span', 'review-src');
      if (playIcon) src.appendChild(playIcon.cloneNode(true));
      src.appendChild(document.createTextNode('Google Play'));
      top.appendChild(src); fig.appendChild(top);
      fig.appendChild(el('blockquote', null, str(r.reviewText, 900)));
      var more = el('button', 'review-more', 'Read more'); more.type = 'button'; more.hidden = true; more.setAttribute('aria-expanded', 'false');
      fig.appendChild(more);
      var cap = el('figcaption');
      var name = str(r.userName, 60) || 'App user';
      cap.appendChild(el('span', 'avatar', name.charAt(0).toUpperCase()));
      var who = el('span', 'who'); who.appendChild(el('strong', null, name)); who.appendChild(el('small', null, str(r.date, 40)));
      cap.appendChild(who);
      var ok = el('span', 'review-ok'); ok.title = 'Verified Google Play review';
      if (okIcon) ok.appendChild(okIcon.cloneNode(true));
      cap.appendChild(ok);
      fig.appendChild(cap);
      grid.appendChild(fig);
    });
    bentoReviews(grid);
    requestAnimationFrame(function () { initReviewMore(section); });
    section.hidden = false;
  }
  // Same rule as bento() in scripts/build.mjs: rows of three, one wide card per row
  // zig-zagging (first, last, middle), holding that row's longest review. The last row
  // always fills the width. Short text in a big card is shown as a larger pull quote.
  var BENTO_WIDE = [0, 2, 1];
  function bentoReviews(grid) {
    var cards = $$('.review', grid);
    var len = function (c) { var q = $('blockquote', c); return q ? q.textContent.length : 0; };
    var ordered = [];
    for (var i = 0, row = 0; i < cards.length; i += 3, row++) {
      var items = cards.slice(i, i + 3);
      items.forEach(function (c) { c.classList.remove('wide', 'half', 'full', 'short'); });
      if (items.length === 1) { items[0].classList.add('full'); }
      else if (items.length === 2) { items[0].classList.add('half'); items[1].classList.add('half'); }
      else {
        var best = 0;
        items.forEach(function (c, j) { if (len(c) > len(items[best])) best = j; });
        var longest = items.splice(best, 1)[0];
        items.splice(BENTO_WIDE[row % 3], 0, longest);
        longest.classList.add('wide');
      }
      items.forEach(function (c) {
        if ((c.classList.contains('wide') || c.classList.contains('full')) && len(c) < 90) c.classList.add('short');
        ordered.push(c);
      });
    }
    ordered.forEach(function (c) { grid.appendChild(c); });
  }

  // Numbers rise in one after another, count up with an ease-out, then the "+" pops in.
  function countUp(scope) {
    var grid = $('.stats', scope);
    if (!grid) return;
    var stats = $$('.stat', grid).filter(function (b) { return $('[data-count]', b); });
    if (!stats.length) return;
    grid.classList.add('js-stats');
    whenInView(grid, function () {
      stats.forEach(function (box, i) {
        var numEl = $('[data-count]', box), n = $('.n', numEl) || numEl;
        var target = Number(numEl.getAttribute('data-count')) || 0;
        var final = formatStat(target);
        // reserve the final width so the row never shifts while counting
        n.textContent = final; n.style.minWidth = n.getBoundingClientRect().width + 'px';
        if (reduceMotion) { box.classList.add('go', 'done'); return; }
        var div = target >= 1000000 ? 1000000 : target >= 1000 ? 1000 : 1;
        var unit = div === 1000000 ? 'M' : div === 1000 ? 'K' : '';
        var dec = /\./.test(final) ? 1 : 0;
        n.textContent = '0';
        setTimeout(function () {
          box.classList.add('go');
          var start = performance.now(), dur = 1900;
          (function tick(now) {
            var p = Math.min(1, Math.max(0, (now - start) / dur));
            var e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); // ease-out expo
            var v = (target / div) * e;
            n.textContent = p < 1 ? (dec ? v.toFixed(1).replace(/\.0$/, '') : String(Math.floor(v))) + unit : final;
            if (p < 1) requestAnimationFrame(tick); else box.classList.add('done');
          })(start);
        }, 120 + i * 140);
      });
    });
  }

  function readCache() { try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && c.t ? c : null; } catch (e) { return null; } }
  function writeCache(website, reviews) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), website: website, reviews: reviews })); } catch (e) {} }

  function render(website, reviews) {
    try { applyWebsite(website); } catch (e) {}
    try { applyReviews(reviews); } catch (e) {}
  }

  // the numbers baked into the page: animate them now, and don't rebuild them if live data matches
  (function () {
    var grid = $('#stats .stats');
    if (!grid || !$('[data-count]', grid)) return;
    var items = $$('.stat', grid).map(function (b) {
      return { label: ($('.label', b) || {}).textContent || '', value: Number($('[data-count]', b).getAttribute('data-count')) || 0 };
    });
    var ap = $('.approx', grid);
    statsSig = JSON.stringify([items, !!$('.plus', grid), ap ? ap.textContent : '']);
    countUp(document);
  })();
  $$('[data-cms="footer.copyright"]').forEach(function (n) { n.textContent = n.textContent.replace(/\d{4}/, String(new Date().getFullYear())); });

  // ── App feature switches (Admin → Config, app_config/system.activeFeatures) ──
  // Elements marked data-feature="key [key…]" hide when ANY of their keys is switched off
  // (=== false; a missing key means on, like in the app). A [data-feature-group] hides when
  // every [data-feature] inside it is hidden. No data or a failed fetch: everything stays visible.
  var FEAT_KEY = 'lz-feat-v1';
  var hasFeatures = !!$('[data-feature]');
  function offFeatures(system) {
    var af = system && system.activeFeatures, off = [];
    if (af && typeof af === 'object') Object.keys(af).forEach(function (k) { if (af[k] === false && /^[A-Za-z0-9_]{1,40}$/.test(k)) off.push(k); });
    return off;
  }
  function applyFeatures(offList) {
    var off = {};
    offList = (offList || []).filter(function (k) { return typeof k === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(k); });
    offList.forEach(function (k) { off[k] = true; });
    $$('[data-feature]').forEach(function (n) {
      var keys = (n.getAttribute('data-feature') || '').split(/\s+/);
      n.classList.toggle('lz-feat-off', keys.some(function (k) { return k && off[k] === true; }));
    });
    var emptyGroups = [];
    $$('[data-feature-group]').forEach(function (g) {
      var items = $$('[data-feature]', g);
      var empty = items.length > 0 && items.every(function (n) { return n.classList.contains('lz-feat-off') || !!n.parentElement.closest('.lz-feat-off'); });
      g.classList.toggle('lz-feat-empty', empty);
      if (empty) emptyGroups.push(g.getAttribute('data-feature-group'));
    });
    // the live state is applied now: drop the first-paint guess made by theme-init.js
    try { if (window.__lzFeatSheet) window.__lzFeatSheet.replaceSync(''); } catch (e) {}
    // remember what to hide before the next page paints (read by theme-init.js)
    try {
      var hide = offList.map(function (k) { return '[data-feature~="' + k + '"]'; })
        .concat(emptyGroups.filter(function (g) { return /^[\w-]{1,40}$/.test(g || ''); }).map(function (g) { return '[data-feature-group="' + g + '"]'; }));
      // groups are per page: keep the empty groups remembered from other pages too
      if (hide.length) {
        (localStorage.getItem('lz-feat-hide') || '').split(',').forEach(function (sel) {
          if (/^\[data-feature-group="[\w-]+"\]$/.test(sel) && !$(sel) && hide.indexOf(sel) < 0) hide.push(sel);
        });
      }
      if (hide.length) localStorage.setItem('lz-feat-hide', hide.join(','));
      else localStorage.removeItem('lz-feat-hide');
    } catch (e) {}
  }
  function readFeatCache() { try { var c = JSON.parse(localStorage.getItem(FEAT_KEY) || 'null'); return c && c.t && Array.isArray(c.off) ? c : null; } catch (e) { return null; } }
  function gotSystem(doc) {
    if (!doc) return; // fetch failed: keep whatever is showing
    var off = offFeatures(doc);
    try { localStorage.setItem(FEAT_KEY, JSON.stringify({ t: Date.now(), off: off })); } catch (e) {}
    applyFeatures(off);
  }
  var featCached = hasFeatures ? readFeatCache() : null;
  if (featCached) applyFeatures(featCached.off);
  // Always refresh the switches too (one small read); the cache only paints the first frame.
  var featStale = hasFeatures;

  // ── Plan offers (Admin → Offer Plans, app_config/pricing.offers; a missing switch means ON) ──
  // Offer on: offer price with the normal price crossed out. Offer off: only the normal price.
  var planPrices = $$('.plan-price[data-plan]');
  if (planPrices.length) {
    var OFFER_KEY = 'lz-offers-v1';
    var applyOffers = function (offers) {
      var now = {};
      planPrices.forEach(function (row) {
        var id = row.getAttribute('data-plan'), on = offers[id] !== false;
        now[id] = Number(row.getAttribute(on ? 'data-offer' : 'data-regular'));
        $('.amount', row).textContent = '₹' + now[id].toLocaleString('en-IN');
        $('.was', row).hidden = $('.off', row).hidden = !on;
      });
      $$('[data-annual-save]').forEach(function (n) {
        n.textContent = 'Save ' + Math.round((1 - now.annual_founder_vip / (now.monthly_pro * 12)) * 100) + '%';
      });
    };
    try { applyOffers(JSON.parse(localStorage.getItem(OFFER_KEY)) || {}); } catch (e) {}
    fetchDoc('pricing').then(function (doc) {
      if (!doc) return; // never changed in the admin, or the fetch failed: keep what is showing
      var offers = doc.offers || {};
      try { localStorage.setItem(OFFER_KEY, JSON.stringify(offers)); } catch (e) {}
      applyOffers(offers);
    });
  }

  var needsCms = $('[data-cms], #stats, #reviews, #logos, #faq, [data-social], [data-link], #announce');
  var cmsRefresh = false;
  if (needsCms) {
    var cached = readCache();
    if (cached) render(cached.website, cached.reviews);
    // Stale-while-revalidate: paint the cached copy at once, then ALWAYS fetch the live content and
    // re-render only if it changed. (Before, a cache younger than 10 minutes was trusted, so after
    // publishing in Website Manager the site kept showing the old text on every reload.)
    cmsRefresh = true;
    Promise.all([fetchDoc('website'), fetchDoc('reviews'), featStale ? fetchDoc('system') : null]).then(function (res) {
      if (featStale) gotSystem(res[2]);
      if (!res[0] && !res[1]) { if (!cached) hideEmpty(); return; }
      // keep the last good copy of a doc whose fetch failed this time
      var website = res[0] || (cached && cached.website) || null;
      var reviews = res[1] || (cached && cached.reviews) || null;
      var same = cached && JSON.stringify([cached.website, cached.reviews]) === JSON.stringify([website, reviews]);
      writeCache(website, reviews);
      if (!same) render(website, reviews);
      if (!website) hideEmpty();
    });
  }
  if (featStale && !cmsRefresh) fetchDoc('system').then(gotSystem);
  // No live data at all → hide the skeleton stats band rather than show placeholders
  function hideEmpty() { var s = $('#stats'); if (s && $('.skeleton', s)) s.hidden = true; }
})();
