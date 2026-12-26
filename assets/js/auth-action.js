/* Lyzavo custom Firebase Authentication action handler (/auth-action).
 * Uses Firebase Identity Toolkit REST endpoints (whitelisted by CSP connect-src)
 * so password reset, email verification and email recovery stay 100% branded on lyzavo.xyz.
 */
(function () {
  'use strict';

  var rootEl = document.getElementById('auth-action');
  if (!rootEl) return;

  var qs = new URLSearchParams(window.location.search);
  var mode = (qs.get('mode') || '').trim();
  var oobCode = (qs.get('oobCode') || '').trim();
  var apiKey = (qs.get('apiKey') || '').trim();
  var rawContinue = (qs.get('continueUrl') || '').trim();

  var VIEWS = ['loading', 'reset', 'done', 'error'];
  // REST methods live under /v1/accounts:<method> (e.g. accounts:resetPassword, accounts:update).
  // Without the "accounts:" prefix Google answers 404 and every link showed the error view.
  var API_BASE = 'https://identitytoolkit.googleapis.com/v1/accounts:';
  var DEFAULT_LOGIN_URL = /(^|\.)lyzavo\.xyz$/.test(location.hostname) && location.protocol === 'https:'
    ? location.origin + '/web/login?type=login'
    : 'https://www.lyzavo.xyz/web/login?type=login';

  function $(id) { return document.getElementById(id); }

  function showView(name) {
    VIEWS.forEach(function (v) {
      var node = rootEl.querySelector('[data-aa-view="' + v + '"]');
      if (node) node.hidden = v !== name;
    });
  }

  function setSide(title, copy) {
    var t = $('aa-side-title');
    var c = $('aa-side-copy');
    if (t && title) t.textContent = title;
    if (c && copy) c.textContent = copy;
  }

  function safeContinueUrl(value) {
    if (!value) return null;
    try {
      var u = new URL(value, window.location.origin);
      if (u.protocol !== 'https:' || u.username || u.password) return null;
      var h = u.hostname.toLowerCase();
      if (h === 'lyzavo.xyz' || h === 'www.lyzavo.xyz' || h === 'resumebuilder-ce6ec.firebaseapp.com') {
        if (h === 'resumebuilder-ce6ec.firebaseapp.com') return DEFAULT_LOGIN_URL;
        return u.toString();
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function scrubCodeFromUrl() {
    try {
      if (!window.history || !window.history.replaceState) return;
      var clean = window.location.pathname + (mode ? '?mode=' + encodeURIComponent(mode) : '');
      window.history.replaceState(null, '', clean);
    } catch (e) {}
  }

  function fbPost(endpoint, payload) {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 12000);
    return fetch(API_BASE + endpoint + '?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ctrl && ctrl.signal,
      body: JSON.stringify(payload),
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var rawMsg = (data && data.error && data.error.message) || 'UNKNOWN';
          var err = new Error(rawMsg);
          err.code = String(rawMsg).split(':')[0].trim();
          throw err;
        }
        return data || {};
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function friendlyError(err) {
    var code = (err && err.code) || '';
    if (code === 'EXPIRED_OOB_CODE') {
      return {
        title: 'This link has expired',
        text: 'For your security, email links expire after a short time. Request a new link and try again.',
      };
    }
    if (code === 'INVALID_OOB_CODE') {
      return {
        title: 'This link is no longer valid',
        text: 'It may have already been used or replaced by a newer link. Request a fresh one to continue.',
      };
    }
    if (code === 'USER_DISABLED') {
      return {
        title: 'Account unavailable',
        text: 'This account has been disabled. Contact support@lyzavo.xyz if you think this is a mistake.',
      };
    }
    if (code === 'USER_NOT_FOUND') {
      return {
        title: 'Account not found',
        text: 'We could not find the account linked to this request.',
      };
    }
    if (code === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
      return {
        title: 'Too many attempts',
        text: 'Please wait a moment and request a new link.',
      };
    }
    if (err && err.name === 'AbortError') {
      return {
        title: 'Request timed out',
        text: 'Please check your internet connection and reload this page.',
      };
    }
    return {
      title: 'Could not verify this link',
      text: 'The link appears incomplete or invalid. Please request a new email link from Lyzavo.',
    };
  }

  function showError(title, text) {
    var t = $('aa-err-title');
    var p = $('aa-err-text');
    if (t && title) t.textContent = title;
    if (p && text) p.textContent = text;
    var cta = $('aa-err-cta');
    if (cta) cta.href = safeContinueUrl(rawContinue) || DEFAULT_LOGIN_URL;
    showView('error');
  }

  function showDone(title, text, secondaryHref, secondaryLabel) {
    var t = $('aa-done-title');
    var p = $('aa-done-text');
    var c = $('aa-continue-btn');
    var s = $('aa-secondary-btn');
    if (t) t.textContent = title;
    if (p) p.textContent = text;
    if (c) c.href = safeContinueUrl(rawContinue) || DEFAULT_LOGIN_URL;
    if (s) {
      s.href = secondaryHref || '/';
      s.textContent = secondaryLabel || 'Back to Home';
    }
    scrubCodeFromUrl();
    showView('done');
  }

  // Validate required link parameters before making network calls.
  if (!mode || !oobCode || !apiKey) {
    setSide('Account Security', 'This page handles password resets and email verification links sent by Lyzavo.');
    showError(
      'No active action link',
      'Open this page directly from the link in your Lyzavo email, or sign in to request a new one.'
    );
    return;
  }

  // ── 1. Password Reset ─────────────────────────────────────────────────────
  if (mode === 'resetPassword') {
    setSide('Reset Password', 'Create a fresh password for your Lyzavo account and get right back to your resumes.');
    var lt = $('aa-loading-title');
    var lp = $('aa-loading-text');
    if (lt) lt.textContent = 'Verifying reset link…';
    if (lp) lp.textContent = 'Making sure your password reset code is valid.';
    showView('loading');

    fbPost('resetPassword', { oobCode: oobCode }).then(function (info) {
      var emailPill = $('aa-reset-email');
      if (emailPill && info && info.email) {
        var span = emailPill.querySelector('span');
        if (span) span.textContent = info.email;
        emailPill.hidden = false;
      }

      var form = $('aa-reset-form');
      var msgEl = $('aa-reset-msg');
      var submitBtn = $('aa-reset-btn');
      var pwInput = form && form.elements.password;
      var confirmInput = form && form.elements.confirm;
      var toggleBtn = form && form.querySelector('.pw-toggle');

      function setMsg(text) {
        if (!msgEl) return;
        msgEl.textContent = text || '';
        msgEl.hidden = !text;
      }

      function setBusy(on) {
        if (!submitBtn) return;
        submitBtn.disabled = on;
        submitBtn.classList.toggle('is-busy', on);
      }

      if (toggleBtn && pwInput && confirmInput) {
        toggleBtn.addEventListener('click', function () {
          var show = pwInput.type === 'password';
          pwInput.type = show ? 'text' : 'password';
          confirmInput.type = show ? 'text' : 'password';
          toggleBtn.setAttribute('aria-pressed', String(show));
          toggleBtn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        });
      }

      if (form) {
        form.addEventListener('input', function () {
          if (msgEl && !msgEl.hidden) setMsg('');
        });

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var pw = pwInput ? pwInput.value : '';
          var confirm = confirmInput ? confirmInput.value : '';
          if (pw.length < 8) {
            setMsg('Password must be at least 8 characters long.');
            pwInput && pwInput.focus();
            return;
          }
          if (pw !== confirm) {
            setMsg('Passwords do not match.');
            confirmInput && confirmInput.focus();
            return;
          }

          setMsg('');
          setBusy(true);
          fbPost('resetPassword', { oobCode: oobCode, newPassword: pw }).then(function (doneInfo) {
            setBusy(false);
            var targetEmail = (doneInfo && doneInfo.email) || (info && info.email) || '';
            showDone(
              'Password updated',
              targetEmail
                ? 'Your password for ' + targetEmail + ' has been changed. You can now sign in with your new password.'
                : 'Your password has been updated. You can now sign in with your new password.'
            );
          }, function (err) {
            setBusy(false);
            var code = (err && err.code) || '';
            if (code === 'WEAK_PASSWORD') {
              setMsg('Choose a stronger password (at least 8 characters with letters and numbers).');
            } else if (code === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
              setMsg('Too many attempts. Please wait a minute and try again.');
            } else if (code === 'EXPIRED_OOB_CODE' || code === 'INVALID_OOB_CODE') {
              var mapped = friendlyError(err);
              showError(mapped.title, mapped.text);
            } else {
              setMsg('Could not update password. Please check your connection and try again.');
            }
          });
        });
      }

      showView('reset');
      pwInput && pwInput.focus();
    }, function (err) {
      var mapped = friendlyError(err);
      showError(mapped.title, mapped.text);
    });
    return;
  }

  // ── 2. Verify Email ───────────────────────────────────────────────────────
  if (mode === 'verifyEmail') {
    setSide('Email Verification', 'Confirming your email address keeps your Lyzavo resumes and data protected.');
    var vt = $('aa-loading-title');
    var vp = $('aa-loading-text');
    if (vt) vt.textContent = 'Verifying your email…';
    if (vp) vp.textContent = 'Confirming your email address with Lyzavo.';
    showView('loading');

    fbPost('update', { oobCode: oobCode }).then(function (info) {
      var email = info && info.email ? info.email : '';
      showDone(
        'Email verified',
        email
          ? email + ' is now verified. You are all set to continue building with Lyzavo.'
          : 'Your email address is now verified. You are all set to continue building with Lyzavo.'
      );
    }, function (err) {
      var mapped = friendlyError(err);
      showError(mapped.title, mapped.text);
    });
    return;
  }

  // ── 3. Verify & Change Email ──────────────────────────────────────────────
  if (mode === 'verifyAndChangeEmail') {
    setSide('Email Change', 'Confirming the new email address linked to your Lyzavo account.');
    var ct = $('aa-loading-title');
    var cp = $('aa-loading-text');
    if (ct) ct.textContent = 'Updating your email…';
    if (cp) cp.textContent = 'Confirming your new email address.';
    showView('loading');

    fbPost('update', { oobCode: oobCode }).then(function (info) {
      var email = info && info.email ? info.email : '';
      showDone(
        'Email address updated',
        email
          ? 'Your Lyzavo account email has been updated and verified as ' + email + '.'
          : 'Your Lyzavo account email has been updated and verified.'
      );
    }, function (err) {
      var mapped = friendlyError(err);
      showError(mapped.title, mapped.text);
    });
    return;
  }

  // ── 4. Recover Email ──────────────────────────────────────────────────────
  if (mode === 'recoverEmail') {
    setSide('Recover Account', 'Reverting an unauthorized email change on your Lyzavo account.');
    var rt = $('aa-loading-title');
    var rp = $('aa-loading-text');
    if (rt) rt.textContent = 'Restoring your email…';
    if (rp) rp.textContent = 'Reverting the email change on your account.';
    showView('loading');

    fbPost('update', { oobCode: oobCode }).then(function (info) {
      var email = info && info.email ? info.email : '';
      showDone(
        'Email address restored',
        (email ? 'Your Lyzavo email has been restored to ' + email + '. ' : 'Your Lyzavo email has been restored. ') +
          'If you did not make that change, reset your password right away to keep your account safe.',
        DEFAULT_LOGIN_URL,
        'Reset Password on Login'
      );
    }, function (err) {
      var mapped = friendlyError(err);
      showError(mapped.title, mapped.text);
    });
    return;
  }

  // ── 5. Unknown mode ───────────────────────────────────────────────────────
  showError('Unsupported action link', 'This link does not match a supported Lyzavo account action.');
})();
