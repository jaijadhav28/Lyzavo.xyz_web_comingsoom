/* Lyzavo workshop presentation: navigation, transitions, scaling. No inline code (the site CSP allows only 'self' scripts). */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var total = slides.length;
  var cur = -1, busy = false, idleTimer = 0;
  var $ = function (id) { return document.getElementById(id); };
  var bar = document.querySelector('#bar i'), count = $('count'), pgno = $('pgno');
  var notes = $('notes'), notesText = notes.querySelector('p'), help = $('help');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- scale the 1333x750 stage to the window ---- */
  function fit() {
    var full = !!(document.fullscreenElement || document.webkitFullscreenElement);
    var pad = full ? 0 : Math.min(28, window.innerWidth * 0.025);
    var s = Math.min((window.innerWidth - pad * 2) / 1333.333, (window.innerHeight - pad * 2) / 750);
    stage.style.setProperty('--s', s.toFixed(4));
    document.body.classList.toggle('fs', full);
  }
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  document.addEventListener('webkitfullscreenchange', fit);
  fit();

  /* ---- dots ---- */
  var dots = $('dots');
  slides.forEach(function (s, i) {
    var b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', 'Slide ' + (i + 1) + ': ' + (s.getAttribute('data-title') || ''));
    b.addEventListener('click', function (e) { e.stopPropagation(); go(i); });
    dots.appendChild(b);
  });

  /* ---- count-up numbers ---- */
  function countUp(slide) {
    Array.prototype.forEach.call(slide.querySelectorAll('[data-count]'), function (el, k) {
      var end = +el.getAttribute('data-count');
      if (reduce) { el.textContent = end; return; }
      var start = null, delay = 650 + k * 90, dur = 1100;
      el.textContent = '0';
      function tick(t) {
        if (start === null) start = t + delay;
        var p = Math.min(1, Math.max(0, (t - start) / dur));
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(end * e);
        if (p < 1 && slide.classList.contains('cur')) requestAnimationFrame(tick); else el.textContent = end;
      }
      requestAnimationFrame(tick);
    });
  }

  /* ---- go to a slide ---- */
  function go(n, fromHash) {
    n = Math.max(0, Math.min(total - 1, n));
    if (n === cur || busy) return;
    var dir = n > cur ? 'next' : 'prev';
    var old = slides[cur], nxt = slides[n];
    busy = true;
    if (old) {
      old.classList.remove('cur', 'play');
      old.classList.add(dir === 'next' ? 'to-prev' : 'to-next');
      if (!reduce) {
        stage.classList.remove('sweep', 'back');
        void stage.offsetWidth;
        stage.classList.add('sweep');
        if (dir === 'prev') stage.classList.add('back');
      }
    }
    nxt.classList.remove('to-prev', 'to-next');
    if (old) nxt.classList.add(dir === 'next' ? 'from-next' : 'from-prev');
    void nxt.offsetWidth;
    requestAnimationFrame(function () {
      nxt.classList.remove('from-next', 'from-prev');
      nxt.classList.add('cur', 'play');
      countUp(nxt);
    });
    cur = n;
    setTimeout(function () { busy = false; }, old ? 480 : 0);
    if (old) setTimeout(function () { if (old !== slides[cur]) old.classList.remove('to-prev', 'to-next'); }, 950);

    stage.classList.toggle('onlight', nxt.classList.contains('light'));
    pgno.textContent = n + 1;
    count.textContent = (n + 1) + ' / ' + total;
    bar.style.width = ((n + 1) / total * 100) + '%';
    Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === n); d.setAttribute('aria-selected', i === n); });
    $('prev').disabled = n === 0; $('next').disabled = n === total - 1;
    var t = nxt.querySelector('template.notes');
    notesText.textContent = t ? t.content.textContent.trim() : '';
    if (!fromHash) history.replaceState(null, '', '#' + (n + 1));
    document.title = (nxt.getAttribute('data-title') || 'Lyzavo') + ' · Lyzavo workshop (' + (n + 1) + '/' + total + ')';
  }
  function next() { go(cur + 1); }
  function prev() { go(cur - 1); }

  /* ---- full screen, notes, help ---- */
  function toggleFs() {
    var d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  }
  function toggleNotes() { notes.hidden = !notes.hidden; $('notesBtn').classList.toggle('on', !notes.hidden); }
  function toggleHelp(show) { help.hidden = show === undefined ? !help.hidden : !show; }

  $('prev').addEventListener('click', function (e) { e.stopPropagation(); prev(); });
  $('next').addEventListener('click', function (e) { e.stopPropagation(); next(); });
  $('fsBtn').addEventListener('click', function (e) { e.stopPropagation(); toggleFs(); });
  $('notesBtn').addEventListener('click', function (e) { e.stopPropagation(); toggleNotes(); });
  $('helpBtn').addEventListener('click', function (e) { e.stopPropagation(); toggleHelp(true); });
  $('helpClose').addEventListener('click', function () { toggleHelp(false); });
  help.addEventListener('click', function (e) { if (e.target === help) toggleHelp(false); });
  $('ui').addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---- keyboard (also presentation clickers, which send Page Up / Page Down) ---- */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (!help.hidden) { if (k === 'Escape' || k === 'Enter' || k === '?') toggleHelp(false); return; }
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(total - 1); }
    else if (k === 'f' || k === 'F') toggleFs();
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === '?' || k === 'h' || k === 'H') toggleHelp(true);
    else if (/^[1-9]$/.test(k) && +k <= total) go(+k - 1);
    wake();
  });

  /* ---- click / tap: right 70% = next, left 30% = previous ---- */
  document.getElementById('deck').addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a,button')) return;
    if (e.clientX < window.innerWidth * 0.3) prev(); else next();
  });

  /* ---- swipe ---- */
  var sx = 0, sy = 0, st = 0;
  document.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && Date.now() - st < 900) {
      e.preventDefault();
      if (dx < 0) next(); else prev();
    }
    wake();
  });

  /* ---- hide controls when idle ---- */
  function wake() {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { if (help.hidden && notes.hidden) document.body.classList.add('idle'); }, 2600);
  }
  document.addEventListener('mousemove', wake);
  document.addEventListener('touchstart', wake, { passive: true });

  /* ---- deep link: /presentation#3 ---- */
  function fromHash() { var h = parseInt((location.hash || '').replace(/\D/g, ''), 10); return h >= 1 && h <= total ? h - 1 : 0; }
  window.addEventListener('hashchange', function () { go(fromHash(), true); });

  /* ---- start once fonts and images are ready (max 2.5 s) ---- */
  var started = false;
  function start() {
    if (started) return; started = true;
    document.body.classList.add('ready');
    go(fromHash(), true);
    wake();
  }
  var imgs = Array.prototype.slice.call(document.images);
  var waits = imgs.map(function (im) { return im.complete ? Promise.resolve() : new Promise(function (r) { im.addEventListener('load', r); im.addEventListener('error', r); }); });
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  Promise.all(waits).then(start);
  setTimeout(start, 2500);
})();
