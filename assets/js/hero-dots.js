/* Lyzavo home hero: brand-coloured dots fly in, join into a resume, then bloom up and re-form into a
   cover letter, an AI Interview score, an ATS score, a job tracker and refer & earn rewards (looping).
   The pointer pushes the dots aside and makes them glow; the formed card tilts toward it. Tap / click
   moves to the next feature. Plain canvas 2D, no dependencies.
   - Pauses when the hero is off-screen or the tab is hidden.
   - prefers-reduced-motion: one still, fully formed resume (no animation loop).
   - Fewer dots on small screens; device pixel ratio capped at 2.
   - Stages whose app feature is switched off in the admin (data-feature hide list cached by site.js)
     are skipped. */
(function () {
  'use strict';
  var host = document.querySelector('[data-hero-dots]');
  if (!host || !window.HTMLCanvasElement) return;
  var canvas = host.querySelector('canvas');
  var ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var labelEl = host.querySelector('.hd-label');
  var stepsEl = host.querySelector('.hd-steps');

  // Design space every scene is drawn in; it is scaled to fit the canvas.
  var DW = 480, DH = 560;
  var FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var TAU = Math.PI * 2;

  // ── Theme colours ────────────────────────────────────────────────────────
  function colors() {
    var dark = root.getAttribute('data-theme') === 'dark';
    return dark ? {
      dark: true, card: '#1b1729', cardEdge: 'rgba(183,148,255,0.22)', ink: '#efe9ff', faint: '#9d93b8',
      line: '#5e4fa0', line2: '#2f2850', soft: '#2a2148', p1: '#7c3aed', p2: '#a855f7', p3: '#b794ff',
      ok: '#34d399', amber: '#fbbf24', pink: '#f472b6', hole: '#1b1729', shadow: 'rgba(0,0,0,0.55)',
    } : {
      dark: false, card: '#ffffff', cardEdge: 'rgba(91,0,239,0.14)', ink: '#231c3d', faint: '#8d84a6',
      line: '#cbbff3', line2: '#ece6fc', soft: '#f1ebff', p1: '#5b00ef', p2: '#7928ca', p3: '#9061f9',
      ok: '#10b981', amber: '#f59e0b', pink: '#ec4899', hole: '#ffffff', shadow: 'rgba(60,20,140,0.22)',
    };
  }

  // ── Drawing helpers (design units) ───────────────────────────────────────
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function bar(c, x, y, w, h, col) { rr(c, x, y, w, h, h / 2); c.fillStyle = col; c.fill(); }
  // A hole in the mask (the dots leave a gap) / a solid shape in the crisp picture.
  function hole(c, m, col, draw) {
    if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; draw(); c.fillStyle = '#000'; c.fill(); c.restore(); }
    else { draw(); c.fillStyle = col; c.fill(); }
  }
  // Soft tinted fills only exist in the crisp picture; the dots trace their outline instead.
  function softFill(c, m, C, draw) {
    draw();
    if (m) { c.lineWidth = 1.8; c.strokeStyle = C.p3; c.stroke(); }
    else { c.fillStyle = C.soft; c.fill(); }
  }
  function text(c, s, x, y, size, weight, col, align) {
    c.font = weight + ' ' + size + 'px ' + FONT;
    c.textAlign = align || 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  function card(c, m, C, x, y, w, h, r) {
    if (!m) {
      c.save();
      c.shadowColor = C.shadow; c.shadowBlur = 40; c.shadowOffsetY = 18;
      rr(c, x, y, w, h, r); c.fillStyle = C.card; c.fill();
      c.restore();
      rr(c, x, y, w, h, r); c.lineWidth = 1; c.strokeStyle = C.cardEdge; c.stroke();
    } else {
      rr(c, x, y, w, h, r); c.lineWidth = 2; c.strokeStyle = C.p3; c.stroke();
    }
  }
  function grad(c, x0, y0, x1, y1, a, b) { var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function check(c, x, y, s, col, w) {
    c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x - s * 0.12, y + s * 0.38); c.lineTo(x + s * 0.55, y - s * 0.4);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = col; c.stroke();
  }
  function star(c, x, y, r, col) {
    c.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? r * 0.28 : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.closePath(); c.fillStyle = col; c.fill();
  }

  // ── Scenes: draw(c, C, m) where m = true draws the dot mask, false the crisp picture ──
  var SCENES = [
    {
      key: 'resume', title: 'ATS-ready resume', sub: 'Built in minutes',
      draw: function (c, C, m) {
        var x = 80, y = 36, w = 320, h = 452;
        card(c, m, C, x, y, w, h, 18);
        // header band
        c.save(); rr(c, x, y, w, 104, 18); c.clip();
        c.fillStyle = grad(c, x, y, x + w, y + 104, C.p1, C.p3); c.fillRect(x, y, w, 104);
        c.restore();
        hole(c, m, C.hole, function () { c.beginPath(); c.arc(x + 52, y + 52, 29, 0, TAU); });
        if (!m) { c.beginPath(); c.arc(x + 52, y + 52, 21, 0, TAU); c.fillStyle = C.soft; c.fill(); text(c, 'AM', x + 52, y + 59, 18, 800, C.p1, 'center'); }
        hole(c, m, '#ffffff', function () { rr(c, x + 96, y + 34, 150, 15, 7.5); });
        hole(c, m, 'rgba(255,255,255,0.75)', function () { rr(c, x + 96, y + 58, 108, 9, 4.5); });
        hole(c, m, 'rgba(255,255,255,0.55)', function () { rr(c, x + 96, y + 75, 170, 7, 3.5); });
        // left column: skills
        var lx = x + 22, ry = y + 132;
        bar(c, lx, ry, 54, 8, C.p1);
        var pills = [62, 48, 70, 40, 56, 66];
        for (var i = 0; i < pills.length; i++) {
          var px = lx + (i % 2) * 0, py = ry + 22 + i * 24;
          softFill(c, m, C, (function (pxx, pyy, pw) { return function () { rr(c, pxx, pyy, pw, 16, 8); }; })(px, py, pills[i]));
          if (!m) bar(c, px + 8, py + 6, pills[i] - 16, 4, C.p3);
        }
        bar(c, lx, ry + 182, 60, 8, C.p1);
        for (i = 0; i < 3; i++) { bar(c, lx, ry + 204 + i * 16, 74 - i * 10, 6, C.line); }
        // left column: contact dots
        for (i = 0; i < 3; i++) { c.beginPath(); c.arc(lx + 4, ry + 270 + i * 18, 4, 0, TAU); c.fillStyle = C.p2; c.fill(); bar(c, lx + 14, ry + 267 + i * 18, 60, 6, C.line); }
        // right column: experience
        var rx = x + 120, rw = 178;
        bar(c, rx, ry, 84, 8, C.p1);
        var yy = ry + 22;
        for (var j = 0; j < 2; j++) {
          bar(c, rx, yy, 118, 9, C.ink); bar(c, rx + rw - 40, yy + 1, 40, 7, C.p3); yy += 18;
          for (i = 0; i < 3; i++) { bar(c, rx + 10, yy, rw - 10 - (i === 2 ? 46 : i * 14), 6, C.line); c.beginPath(); c.arc(rx + 3, yy + 3, 2.6, 0, TAU); c.fillStyle = C.p2; c.fill(); yy += 13; }
          yy += 12;
        }
        bar(c, rx, yy, 76, 8, C.p1); yy += 22;
        bar(c, rx, yy, 132, 9, C.ink); yy += 18;
        bar(c, rx, yy, rw - 30, 6, C.line); yy += 26;
        bar(c, rx, yy, 70, 8, C.p1); yy += 22;
        for (i = 0; i < 2; i++) { bar(c, rx, yy, rw - i * 40, 6, C.line); yy += 13; }
        // "ATS ready" check badge
        c.beginPath(); c.arc(x + w - 30, y + h - 30, 17, 0, TAU); c.fillStyle = C.ok; c.fill();
        if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; check(c, x + w - 30, y + h - 30, 16, '#000', 4); c.restore(); }
        else check(c, x + w - 30, y + h - 30, 16, '#ffffff', 3.4);
      },
    },
    {
      key: 'cover', feature: 'aiCoverLetter', title: 'Tailored cover letter', sub: 'One tap, your tone',
      draw: function (c, C, m) {
        // letter rising out of the envelope
        var lx = 118, ly = 52, lw = 244, lh = 320;
        card(c, m, C, lx, ly, lw, lh, 14);
        text(c, 'Dear Hiring Manager,', lx + 24, ly + 46, 15, 800, C.ink);
        var widths = [196, 182, 200, 150, 190, 170, 120];
        for (var i = 0; i < widths.length; i++) bar(c, lx + 24, ly + 66 + i * 17 + (i > 3 ? 10 : 0), widths[i], 6, C.line);
        // signature
        c.beginPath();
        c.moveTo(lx + 26, ly + 236);
        c.bezierCurveTo(lx + 44, ly + 206, lx + 56, ly + 252, lx + 74, ly + 226);
        c.bezierCurveTo(lx + 88, ly + 206, lx + 96, ly + 244, lx + 118, ly + 228);
        c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = C.p2; c.stroke();
        // envelope front
        var ex = 82, ey = 300, ew = 316, eh = 196;
        if (!m) {
          c.save(); c.shadowColor = C.shadow; c.shadowBlur = 30; c.shadowOffsetY = 14;
          rr(c, ex, ey, ew, eh, 16); c.fillStyle = C.card; c.fill(); c.restore();
          c.fillStyle = grad(c, ex, ey, ex + ew, ey + eh, C.p1, C.p3); rr(c, ex, ey, ew, eh, 16); c.globalAlpha = 0.12; c.fill(); c.globalAlpha = 1;
        } else {
          c.save(); c.globalCompositeOperation = 'destination-out'; rr(c, ex, ey, ew, eh, 16); c.fill(); c.restore();
        }
        rr(c, ex, ey, ew, eh, 16); c.lineWidth = 3; c.strokeStyle = C.p1; c.stroke();
        c.beginPath(); c.moveTo(ex + 6, ey + 6); c.lineTo(ex + ew / 2, ey + 104); c.lineTo(ex + ew - 6, ey + 6);
        c.moveTo(ex + 8, ey + eh - 8); c.lineTo(ex + ew / 2 - 46, ey + 96);
        c.moveTo(ex + ew - 8, ey + eh - 8); c.lineTo(ex + ew / 2 + 46, ey + 96);
        c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = C.p2; c.stroke();
        // wax seal
        c.beginPath(); c.arc(ex + ew / 2, ey + 104, 26, 0, TAU); c.fillStyle = grad(c, ex + ew / 2 - 26, ey + 78, ex + ew / 2 + 26, ey + 130, C.p1, C.p2); c.fill();
        if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; text(c, 'L', ex + ew / 2, ey + 114, 26, 800, '#000', 'center'); c.restore(); }
        else text(c, 'L', ex + ew / 2, ey + 114, 26, 800, '#ffffff', 'center');
        star(c, 404, 92, 14, C.p3); star(c, 86, 168, 10, C.pink); star(c, 418, 250, 8, C.amber);
      },
    },
    {
      key: 'interview', feature: 'aiInterview', title: 'AI mock interview', sub: 'Hiring score 92 / 100',
      draw: function (c, C, m) {
        var x = 80, y = 40, w = 320, h = 450;
        card(c, m, C, x, y, w, h, 22);
        // header: mic + title
        c.beginPath(); c.arc(x + 42, y + 44, 22, 0, TAU); c.fillStyle = grad(c, x + 20, y + 22, x + 64, y + 66, C.p1, C.p3); c.fill();
        (function () {
          var mx = x + 42, my = y + 44, col = m ? '#000' : '#ffffff';
          if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; }
          rr(c, mx - 5, my - 12, 10, 17, 5); c.fillStyle = col; c.fill();
          c.beginPath(); c.arc(mx, my, 9, 0.15 * Math.PI, 0.85 * Math.PI); c.lineWidth = 2.4; c.strokeStyle = col; c.stroke();
          c.beginPath(); c.moveTo(mx, my + 9); c.lineTo(mx, my + 14); c.stroke();
          if (m) c.restore();
        })();
        text(c, 'AI Interview', x + 76, y + 40, 17, 800, C.ink);
        bar(c, x + 76, y + 50, 96, 6, C.line);
        // question bubble
        softFill(c, m, C, function () { rr(c, x + 22, y + 88, 232, 76, 16); });
        bar(c, x + 38, y + 106, 190, 7, C.p2); bar(c, x + 38, y + 122, 170, 6, C.line); bar(c, x + 38, y + 138, 120, 6, C.line);
        // answer bubble
        rr(c, x + 70, y + 180, 228, 62, 16); c.fillStyle = grad(c, x + 70, y + 180, x + 298, y + 242, C.p1, C.p3); c.fill();
        hole(c, m, 'rgba(255,255,255,0.9)', function () { rr(c, x + 86, y + 197, 180, 6, 3); });
        hole(c, m, 'rgba(255,255,255,0.7)', function () { rr(c, x + 86, y + 213, 140, 6, 3); });
        // score ring
        var cx = x + w / 2, cy = y + 334, r = 62;
        c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.lineWidth = 12; c.strokeStyle = m ? C.line : C.line2; c.stroke();
        c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * 0.92); c.lineCap = 'round';
        c.strokeStyle = grad(c, cx - r, cy - r, cx + r, cy + r, C.p1, C.pink); c.stroke();
        text(c, '92', cx, cy + 12, 40, 800, C.ink, 'center');
        text(c, '/100', cx, cy + 32, 12, 700, C.faint, 'center');
        star(c, x + w - 34, y + 300, 11, C.amber); star(c, x + 36, y + 392, 8, C.p3);
      },
    },
    {
      key: 'ats', feature: 'atsChecker', title: 'ATS score 96', sub: 'Ready to apply',
      draw: function (c, C, m) {
        var cx = 240, cy = 214, r = 124;
        if (!m) {
          c.save(); c.shadowColor = C.shadow; c.shadowBlur = 44; c.shadowOffsetY = 16;
          c.beginPath(); c.arc(cx, cy, r + 28, 0, TAU); c.fillStyle = C.card; c.fill(); c.restore();
        } else { c.beginPath(); c.arc(cx, cy, r + 28, 0, TAU); c.lineWidth = 2; c.strokeStyle = C.p3; c.stroke(); }
        c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.lineWidth = 20; c.strokeStyle = m ? C.line : C.line2; c.stroke();
        c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + TAU * 0.96); c.lineCap = 'round';
        c.strokeStyle = grad(c, cx - r, cy - r, cx + r, cy + r, C.p1, C.p3); c.stroke();
        text(c, '96', cx, cy + 26, 84, 800, C.ink, 'center');
        text(c, 'ATS SCORE', cx, cy + 56, 13, 800, C.p2, 'center');
        // three bars
        var rows = [['Keywords', 0.9, C.ok], ['Formatting', 0.97, C.ok], ['Impact', 0.76, C.amber]];
        for (var i = 0; i < rows.length; i++) {
          var by = 404 + i * 44;
          text(c, rows[i][0], 104, by, 13, 700, C.ink);
          bar(c, 104, by + 10, 272, 9, m ? C.line : C.line2);
          bar(c, 104, by + 10, 272 * rows[i][1], 9, rows[i][2]);
        }
        star(c, 404, 84, 13, C.p3); star(c, 82, 120, 9, C.pink);
      },
    },
    {
      key: 'jobs', feature: 'jobTracker', title: 'Job tracker', sub: 'Every application in one board',
      draw: function (c, C, m) {
        var cols = [['Applied', C.p1, 3], ['Interview', C.amber, 2], ['Offer', C.ok, 1]];
        for (var k = 0; k < cols.length; k++) {
          var x = 56 + k * 128, y = 70;
          rr(c, x, y, 112, 30, 15); c.fillStyle = cols[k][1]; c.fill();
          if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; text(c, cols[k][0], x + 56, y + 20, 13, 800, '#000', 'center'); c.restore(); }
          else text(c, cols[k][0], x + 56, y + 20, 13, 800, '#ffffff', 'center');
          for (var i = 0; i < cols[k][2]; i++) {
            var cy = y + 46 + i * 92;
            card(c, m, C, x, cy, 112, 80, 14);
            bar(c, x + 14, cy + 16, 70, 8, C.ink);
            bar(c, x + 14, cy + 32, 54, 6, C.line);
            bar(c, x + 14, cy + 56, 34, 12, cols[k][1]);
            if (k === 2) {
              c.beginPath(); c.arc(x + 86, cy + 60, 13, 0, TAU); c.fillStyle = C.ok; c.fill();
              if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; check(c, x + 86, cy + 60, 12, '#000', 3.2); c.restore(); }
              else check(c, x + 86, cy + 60, 12, '#ffffff', 2.6);
            }
          }
        }
        // follow-up reminder bell card
        card(c, m, C, 120, 404, 240, 76, 18);
        c.beginPath(); c.arc(156, 442, 18, 0, TAU); c.fillStyle = grad(c, 138, 424, 174, 460, C.p1, C.p3); c.fill();
        (function () {
          if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; }
          var col = m ? '#000' : '#ffffff';
          c.beginPath(); c.moveTo(149, 448); c.quadraticCurveTo(149, 432, 156, 432); c.quadraticCurveTo(163, 432, 163, 448); c.closePath(); c.fillStyle = col; c.fill();
          c.beginPath(); c.arc(156, 451, 2.6, 0, TAU); c.fill();
          if (m) c.restore();
        })();
        bar(c, 186, 430, 140, 8, C.ink); bar(c, 186, 446, 104, 6, C.line);
        star(c, 404, 470, 10, C.p3); star(c, 70, 440, 8, C.pink);
      },
    },
    {
      key: 'refer', feature: 'referAndEarn', title: 'Refer & earn', sub: 'Rewards when friends join',
      draw: function (c, C, m) {
        // gift box
        var bx = 150, by = 262, bw = 180, bh = 158;
        rr(c, bx, by, bw, bh, 14); c.fillStyle = grad(c, bx, by, bx + bw, by + bh, C.p1, C.p2); c.fill();
        rr(c, bx - 14, by - 46, bw + 28, 50, 12); c.fillStyle = grad(c, bx, by - 46, bx + bw, by, C.p2, C.p3); c.fill();
        if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(bx - 16, by - 2, bw + 32, 6); c.restore(); }
        rr(c, bx + bw / 2 - 14, by - 46, 28, bh + 46, 4); c.fillStyle = C.pink; c.fill();
        // bow
        c.lineWidth = 9; c.strokeStyle = C.pink; c.lineCap = 'round';
        c.beginPath(); c.ellipse(bx + bw / 2 - 30, by - 70, 30, 18, -0.5, 0, TAU); c.stroke();
        c.beginPath(); c.ellipse(bx + bw / 2 + 30, by - 70, 30, 18, 0.5, 0, TAU); c.stroke();
        c.beginPath(); c.arc(bx + bw / 2, by - 58, 11, 0, TAU); c.fillStyle = C.pink; c.fill();
        // coins
        var coins = [[104, 168, 32], [384, 300, 28], [362, 128, 22], [96, 380, 20]];
        for (var i = 0; i < coins.length; i++) {
          var k = coins[i];
          c.beginPath(); c.arc(k[0], k[1], k[2], 0, TAU); c.fillStyle = C.amber; c.fill();
          c.beginPath(); c.arc(k[0], k[1], k[2] * 0.74, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = m ? C.p2 : 'rgba(255,255,255,0.55)'; c.stroke();
          if (m) { c.save(); c.globalCompositeOperation = 'destination-out'; text(c, '\u20B9', k[0], k[1] + k[2] * 0.36, k[2], 800, '#000', 'center'); c.restore(); }
          else text(c, '\u20B9', k[0], k[1] + k[2] * 0.36, k[2], 800, '#ffffff', 'center');
        }
        // reward chip
        card(c, m, C, 126, 448, 228, 58, 29);
        text(c, '+ Reward unlocked', 240, 484, 16, 800, C.dark ? C.p3 : C.p1, 'center');
        star(c, 260, 70, 16, C.p3); star(c, 410, 210, 10, C.pink); star(c, 70, 270, 11, C.p3); star(c, 214, 112, 8, C.amber);
      },
    },
  ];

  // Feature switches from the admin: site.js caches a CSS selector list of hidden features.
  (function () {
    var hide = '', off = [];
    try {
      hide = localStorage.getItem('lz-feat-hide') || '';
      var cache = JSON.parse(localStorage.getItem('lz-feat-v1') || 'null');
      if (cache && Array.isArray(cache.off)) off = cache.off;
    } catch (e) {}
    SCENES = SCENES.filter(function (s) {
      return !s.feature || (off.indexOf(s.feature) < 0 && hide.indexOf('"' + s.feature + '"') < 0);
    });
  })();

  // ── Palette for the dots (quantised so each colour is a pre-rendered sprite) ──
  var C = colors();
  var PAL = [];
  function hexRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function buildPalette() {
    PAL = [C.p1, C.p2, C.p3, C.line, C.ok, C.amber, C.pink, C.ink].map(function (h) { return { hex: h, rgb: hexRgb(h), sprite: null, glow: null }; });
  }
  function nearest(r, g, b) {
    var best = 0, bd = 1e9;
    for (var i = 0; i < PAL.length; i++) {
      var p = PAL[i].rgb, d = (p[0] - r) * (p[0] - r) + (p[1] - g) * (p[1] - g) + (p[2] - b) * (p[2] - b);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function makeSprite(hex, size, glow) {
    var s = document.createElement('canvas');
    s.width = s.height = size;
    var g = s.getContext('2d'), h = size / 2;
    var rgb = hexRgb(hex);
    var rad = g.createRadialGradient(h, h, 0, h, h, h);
    if (glow) {
      rad.addColorStop(0, 'rgba(' + rgb + ',0.55)');
      rad.addColorStop(0.35, 'rgba(' + rgb + ',0.22)');
      rad.addColorStop(1, 'rgba(' + rgb + ',0)');
    } else {
      rad.addColorStop(0, 'rgba(' + rgb + ',1)');
      rad.addColorStop(0.42, 'rgba(' + rgb + ',1)');
      rad.addColorStop(0.62, 'rgba(' + rgb + ',0.35)');
      rad.addColorStop(1, 'rgba(' + rgb + ',0)');
    }
    g.fillStyle = rad; g.fillRect(0, 0, size, size);
    return s;
  }
  function buildSprites() {
    for (var i = 0; i < PAL.length; i++) {
      PAL[i].sprite = makeSprite(PAL[i].hex, 32, false);
      // ink (text) dots glow in brand purple, not as a grey smudge
      PAL[i].glow = makeSprite(PAL[i].hex === C.ink ? C.p2 : PAL[i].hex, 64, true);
    }
  }

  // ── Sampling a scene into dot targets ────────────────────────────────────
  var mask = document.createElement('canvas');
  mask.width = DW; mask.height = DH;
  var mctx = mask.getContext('2d', { willReadFrequently: true });
  function sample(scene, want) {
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, DW, DH);
    scene.draw(mctx, C, true);
    var data = mctx.getImageData(0, 0, DW, DH).data;
    var step = 4, pts;
    for (var tries = 0; tries < 8; tries++) {
      pts = scan(data, step);
      if (pts.length <= want * 1.04) break;
      step += pts.length > want * 2 ? 1.5 : 0.5;
    }
    // links between grid neighbours: the dots "join" along them while the shape holds
    var links = [];
    var idx = pts.index;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var right = idx[(p.gx + 1) + ',' + p.gy], down = idx[p.gx + ',' + (p.gy + 1)];
      if (right !== undefined && pts[right].c === p.c) links.push(i, right);
      if (down !== undefined && pts[down].c === p.c) links.push(i, down);
    }
    return { pts: pts, links: links, step: step };
  }
  function scan(data, step) {
    var pts = [], index = {};
    var gy = 0;
    for (var y = step / 2; y < DH; y += step, gy++) {
      var gx = 0;
      for (var x = step / 2; x < DW; x += step, gx++) {
        var o = ((y | 0) * DW + (x | 0)) * 4;
        if (data[o + 3] > 140) {
          index[gx + ',' + gy] = pts.length;
          pts.push({ x: x, y: y, gx: gx, gy: gy, c: nearest(data[o], data[o + 1], data[o + 2]) });
        }
      }
    }
    pts.index = index;
    return pts;
  }

  // ── Canvas sizing ────────────────────────────────────────────────────────
  var W = 0, H = 0, dpr = 1, sc = 1, ox = 0, oy = 0;
  var small = false, N = 0;
  function resize() {
    // Layout size, not getBoundingClientRect: the intro-pop entrance scales the host.
    W = Math.max(200, host.clientWidth); H = Math.max(200, host.clientHeight);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    // a band at the bottom only when the label pill / step dots are on the page (removed for now)
    var band = (labelEl || stepsEl) ? (W < 520 ? 50 : 54) : 16;
    sc = Math.min(W / DW, (H - band) / DH) * 1.02;
    ox = (W - DW * sc) / 2; oy = Math.max(0, (H - band - DH * sc) / 2);
    small = W < 520;
    pictures = {};
  }

  // Crisp pictures (what the joined dots become), cached per scene at canvas resolution.
  var pictures = {};
  function picture(i) {
    if (pictures[i]) return pictures[i];
    var pad = 60;
    var p = document.createElement('canvas');
    p.width = Math.ceil((DW + pad * 2) * sc * dpr); p.height = Math.ceil((DH + pad * 2) * sc * dpr);
    var g = p.getContext('2d');
    g.setTransform(sc * dpr, 0, 0, sc * dpr, pad * sc * dpr, pad * sc * dpr);
    SCENES[i].draw(g, C, false);
    pictures[i] = { cv: p, pad: pad };
    return pictures[i];
  }

  // ── Particles ────────────────────────────────────────────────────────────
  var P = [];
  var shapes = [];
  function rand(a, b) { return a + Math.random() * (b - a); }
  function setup() {
    resize();
    N = small ? 640 : 1250;
    buildPalette(); buildSprites();
    shapes = SCENES.map(function (s) { return sample(s, N * 0.86); });
    P = [];
    for (var i = 0; i < N; i++) {
      P.push({
        x: rand(-0.2, 1.2) * DW, y: DH + rand(20, 260), vx: 0, vy: 0,
        tx: DW / 2, ty: DH / 2, t: -1, c: (Math.random() * 3) | 0, size: rand(0.85, 1.25),
        k: rand(26, 40), delay: 0, ph: rand(0, TAU), orbit: rand(0, TAU), orbitR: rand(0.9, 1.25), spin: rand(0.05, 0.16) * (Math.random() < 0.5 ? -1 : 1),
        glow: 0, alpha: 0,
      });
    }
  }

  // Stage machine: assemble → join → hold → bloom → next
  var T_ASSEMBLE = 1.7, T_JOIN = 0.7, T_HOLD = 2.5, T_BLOOM = 1.05;
  var stage = 0, phase = 'assemble', phaseT = 0, clock = 0, first = true;
  var pictureAlpha = 0, linkAlpha = 0, dotDim = 1, lift = 0;
  function assign(si, intro) {
    var sh = shapes[si], pts = sh.pts, n = pts.length;
    var order = [];
    for (var i = 0; i < N; i++) order.push(i);
    for (i = N - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
    sh.owner = new Int32Array(n);
    for (i = 0; i < N; i++) {
      var p = P[order[i]];
      if (i < n) {
        p.t = i; sh.owner[i] = order[i];
        p.tx = pts[i].x; p.ty = pts[i].y; p.c = pts[i].c;
      } else {
        p.t = -1; p.c = i % 3; // ambient dust orbiting the card
      }
      // flow in from the top-left to bottom-right so the card "prints" in
      var base = n ? (p.t >= 0 ? (pts[p.t].y / DH) * 0.55 + (pts[p.t].x / DW) * 0.15 : 0.4) : 0;
      p.delay = (intro ? 0.35 : 0) + base * (intro ? 1.1 : 0.75) + rand(0, 0.28);
    }
  }
  function setLabel(i, instant) {
    if (!labelEl) return;
    var s = SCENES[i];
    var apply = function () {
      labelEl.querySelector('.hd-title').textContent = s.title;
      labelEl.querySelector('.hd-sub').textContent = s.sub;
      labelEl.classList.remove('hd-out');
    };
    if (instant) { apply(); return; }
    labelEl.classList.add('hd-out');
    setTimeout(apply, 260);
    if (stepsEl) {
      var dots = stepsEl.children;
      for (var k = 0; k < dots.length; k++) dots[k].classList.toggle('on', k === i);
    }
  }
  function buildSteps() {
    if (!stepsEl) return;
    stepsEl.textContent = '';
    SCENES.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.className = i === 0 ? 'on' : '';
      b.setAttribute('aria-hidden', 'true');
      b.addEventListener('click', function (e) { e.stopPropagation(); goTo(i); });
      stepsEl.appendChild(b);
    });
  }
  function bloom() {
    phase = 'bloom'; phaseT = 0;
    var cx = DW / 2, cy = DH / 2;
    for (var i = 0; i < N; i++) {
      var p = P[i], dx = p.x - cx, dy = p.y - cy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var f = rand(90, 330);
      p.vx += dx / d * f + rand(-40, 40);
      p.vy += dy / d * f * 0.6 - rand(160, 330); // blooms upward
    }
  }
  var pendingStage = -1;
  function goTo(i) {
    if (phase === 'bloom') { pendingStage = i; return; }
    pendingStage = i; bloom();
  }
  function nextStage() {
    stage = pendingStage >= 0 ? pendingStage : (stage + 1) % SCENES.length;
    pendingStage = -1;
    phase = 'assemble'; phaseT = 0;
    assign(stage, false);
    setLabel(stage, false);
  }

  // ── Pointer ──────────────────────────────────────────────────────────────
  var ptr = { x: -1e4, y: -1e4, on: false, tx: 0, ty: 0, cx: 0, cy: 0 };
  function toDesign(e) {
    var r = canvas.getBoundingClientRect(), kx = W / (r.width || W), ky = H / (r.height || H);
    return { x: ((e.clientX - r.left) * kx - ox) / sc, y: ((e.clientY - r.top) * ky - oy) / sc, nx: (e.clientX - r.left) / r.width - 0.5, ny: (e.clientY - r.top) / r.height - 0.5 };
  }
  host.addEventListener('pointermove', function (e) {
    var d = toDesign(e);
    ptr.x = d.x; ptr.y = d.y; ptr.on = true; ptr.tx = d.nx; ptr.ty = d.ny;
    wake();
  }, { passive: true });
  host.addEventListener('pointerleave', function () { ptr.on = false; ptr.x = ptr.y = -1e4; ptr.tx = ptr.ty = 0; });
  host.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse') { var d = toDesign(e); ptr.x = d.x; ptr.y = d.y; ptr.on = true; }
  }, { passive: true });
  host.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { setTimeout(function () { ptr.on = false; ptr.x = ptr.y = -1e4; }, 350); } });
  host.addEventListener('click', function () { if (phase === 'hold' || phase === 'join') goTo((stage + 1) % SCENES.length); });

  // ── Frame ────────────────────────────────────────────────────────────────
  var last = 0, raf = 0, visible = true, running = false;
  function wake() { if (!raf && visible && !document.hidden && running) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function smooth(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }

  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; clock += dt; phaseT += dt;

    // phase transitions
    if (phase === 'assemble' && phaseT > T_ASSEMBLE + (first ? 1.2 : 0)) { phase = 'join'; phaseT = 0; first = false; }
    else if (phase === 'join' && phaseT > T_JOIN) { phase = 'hold'; phaseT = 0; }
    else if (phase === 'hold' && phaseT > T_HOLD) { bloom(); }
    else if (phase === 'bloom' && phaseT > T_BLOOM) { nextStage(); }

    var tgtPic = phase === 'hold' ? 1 : phase === 'join' ? Math.min(1, phaseT / T_JOIN) : 0;
    pictureAlpha = smooth(pictureAlpha, tgtPic, phase === 'bloom' ? 14 : 5, dt);
    linkAlpha = smooth(linkAlpha, phase === 'join' ? 1 : 0, 6, dt);
    // once joined, the dots dissolve into the crisp template (hover brings them back)
    dotDim = smooth(dotDim, phase === 'hold' ? 0.04 : phase === 'join' ? 0.5 : 1, phase === 'hold' ? 4.5 : 4, dt);
    lift = smooth(lift, ptr.on ? 1 : 0, 6, dt);
    ptr.cx = smooth(ptr.cx, ptr.tx, 5, dt); ptr.cy = smooth(ptr.cy, ptr.ty, 5, dt);

    // the formed card floats gently; its dots float with it
    var floatY = Math.sin(clock * 1.15) * 7, floatX = Math.cos(clock * 0.8) * 3;
    var cx = DW / 2, cy = DH / 2;
    var R = small ? 64 : 78, R2 = R * R;
    var bloomPhase = phase === 'bloom';

    for (var i = 0; i < N; i++) {
      var p = P[i];
      var ax = 0, ay = 0;
      if (bloomPhase) {
        // free flight: drag + a little lift and swirl
        ax = -p.vx * 1.5 + Math.sin(p.ph + clock * 3) * 40;
        ay = -p.vy * 1.5 - 70;
      } else if (phaseT < p.delay && phase === 'assemble') {
        // waiting to fly in: drift
        ax = -p.vx * 2 + Math.sin(p.ph + clock * 2) * 20;
        ay = -p.vy * 2 - 30;
      } else {
        var tx, ty;
        if (p.t >= 0) {
          tx = p.tx + floatX + Math.sin(clock * 2 + p.ph) * 0.7;
          ty = p.ty + floatY + Math.cos(clock * 1.7 + p.ph) * 0.7;
        } else {
          p.orbit += p.spin * dt;
          tx = cx + Math.cos(p.orbit) * 236 * p.orbitR;
          ty = cy + Math.sin(p.orbit) * 258 * p.orbitR + floatY;
        }
        var k = p.t >= 0 ? p.k : 3;
        ax = (tx - p.x) * k - p.vx * (p.t >= 0 ? 2 * Math.sqrt(k) * 0.8 : 2.4);
        ay = (ty - p.y) * k - p.vy * (p.t >= 0 ? 2 * Math.sqrt(k) * 0.8 : 2.4);
      }
      // pointer: push dots aside and light them up
      var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) {
        var d = Math.sqrt(d2) || 1, f = (1 - d / R);
        ax += dx / d * f * f * 5200;
        ay += dy / d * f * f * 5200;
        p.glow = Math.min(1, p.glow + f * 0.35);
      }
      p.glow *= Math.exp(-2.6 * dt);
      p.vx += ax * dt; p.vy += ay * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.alpha = smooth(p.alpha, 1, 3, dt);
    }

    draw(floatX, floatY);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function draw(fx, fy) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // tilt toward the pointer (cheap 2D shear + lift) so the card feels physical on hover
    var tiltX = ptr.cx * 0.05 * lift, tiltY = ptr.cy * 0.05 * lift, scl = 1 + 0.025 * lift;
    var mcx = ox + DW * sc / 2, mcy = oy + DH * sc / 2;
    ctx.translate(mcx, mcy);
    ctx.transform(scl, tiltY, tiltX, scl, 0, 0);
    ctx.translate(-mcx, -mcy);

    // crisp card
    if (pictureAlpha > 0.01) {
      var pic = picture(stage);
      ctx.globalAlpha = pictureAlpha;
      ctx.drawImage(pic.cv, ox - pic.pad * sc + fx * sc, oy - pic.pad * sc + fy * sc - lift * 6, pic.cv.width / dpr, pic.cv.height / dpr);
      ctx.globalAlpha = 1;
    }

    // links: the dots joining up
    if (linkAlpha > 0.02 && phase !== 'bloom') {
      var sh = shapes[stage], L = sh.links, own = sh.owner, maxD = sh.step * 1.9;
      ctx.beginPath();
      for (var i = 0; i < L.length; i += 2) {
        var a = P[own[L[i]]], b = P[own[L[i + 1]]];
        var ddx = a.x - b.x, ddy = a.y - b.y;
        if (ddx * ddx + ddy * ddy > maxD * maxD) continue;
        ctx.moveTo(ox + a.x * sc, oy + a.y * sc);
        ctx.lineTo(ox + b.x * sc, oy + b.y * sc);
      }
      ctx.globalAlpha = linkAlpha * 0.5;
      ctx.lineWidth = Math.max(0.6, sc * 0.9);
      ctx.strokeStyle = C.p3;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // dots
    var base = Math.max(1.6, sc * (small ? 3.4 : 3.1));
    var ambient = 0.45;
    for (var j = 0; j < N; j++) {
      var p = P[j], spr = p.glow > 0.22 ? PAL[1] : PAL[p.c]; // lit dots turn brand purple
      var x = ox + p.x * sc, y = oy + p.y * sc - (p.t >= 0 ? lift * 6 : 0);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      var s = base * p.size * (p.t >= 0 ? 1 : 0.7) * (1 + p.glow * 0.9);
      var a = p.alpha * (p.t >= 0 ? dotDim + (1 - dotDim) * p.glow : ambient);
      if (p.glow > 0.05) {
        ctx.globalAlpha = p.glow * 0.9;
        var gs = s * 4.2;
        ctx.drawImage(spr.glow, x - gs / 2, y - gs / 2, gs, gs);
      }
      ctx.globalAlpha = a;
      ctx.drawImage(spr.sprite, x - s, y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ── Reduced motion: one still, formed resume ────────────────────────────
  function still() {
    resize();
    var pic = picture(0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(pic.cv, (ox - pic.pad * sc) * dpr, (oy - pic.pad * sc) * dpr);
  }

  // ── Start ────────────────────────────────────────────────────────────────
  function start() {
    host.classList.add('hd-on');
    setLabel(0, true);
    if (reduceMotion) { still(); window.addEventListener('resize', still); return; }
    buildSteps();
    setup();
    assign(0, true);
    running = true;
    wake();
  }

  var fontsReady = document.fonts && document.fonts.load
    ? Promise.race([
        Promise.all([document.fonts.load('800 40px Inter'), document.fonts.load('700 13px Inter'), document.fonts.load('800 20px Inter', '\u20B9')]),
        new Promise(function (r) { setTimeout(r, 1200); }),
      ])
    : Promise.resolve();
  fontsReady.then(start, start);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; wake(); }, { rootMargin: '60px' }).observe(host);
  }
  document.addEventListener('visibilitychange', wake);

  var rt = 0;
  window.addEventListener('resize', function () {
    if (reduceMotion || !running) return;
    clearTimeout(rt);
    rt = setTimeout(function () {
      var wasSmall = small;
      resize();
      if (small !== wasSmall) { setup(); assign(stage, false); }
    }, 150);
  });

  // Theme toggle: recolour everything (dot palette, mask colours, crisp pictures)
  new MutationObserver(function () {
    var next = colors();
    if (next.dark === C.dark) return;
    C = next;
    pictures = {};
    if (reduceMotion) { still(); return; }
    if (!running) return;
    buildPalette(); buildSprites();
    shapes = SCENES.map(function (s) { return sample(s, N * 0.86); });
    assign(stage, false);
    if (phase === 'hold' || phase === 'join') { phase = 'assemble'; phaseT = 0; }
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
})();
