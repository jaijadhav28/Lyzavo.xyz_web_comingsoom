/* Runs before first paint (blocking, tiny) so the saved theme never flashes. */
(function () {
  var root = document.documentElement;
  root.classList.remove('no-js');
  try {
    var t = localStorage.getItem('lz-theme');
    var dark = t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {
    root.setAttribute('data-theme', 'light');
  }
  // Signed in on this site before: show "Open app" instead of "Sign in" from the first paint.
  // site.js confirms the session with Firebase and clears this if it has ended.
  try { if (localStorage.getItem('lz-user')) root.classList.add('lz-in'); } catch (e) {}
})();
/* Sections, buttons and pages switched off in the admin stay hidden from the first paint. */
(function () {
  try {
    var hide = localStorage.getItem('lz-hide');
    if (!hide || hide.length > 20000 || /[{}<>]/.test(hide)) return;
    // constructable stylesheet: allowed by the site's CSP (inline <style> elements are not)
    if (!('adoptedStyleSheets' in document) || typeof CSSStyleSheet !== 'function') return;
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(hide + '{display:none!important}');
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);
    window.__lzHideSheet = sheet; // site.js empties it once the live switches are applied
  } catch (e) {}
})();
/* App features switched off in the admin (Admin → Config) stay hidden from the first paint.
   site.js empties this sheet as soon as it has applied the live (or cached) switches. */
(function () {
  try {
    var hide = localStorage.getItem('lz-feat-hide');
    if (!hide || hide.length > 4000 || !/^[\w\[\]="~,-]+$/.test(hide)) return;
    if (!('adoptedStyleSheets' in document) || typeof CSSStyleSheet !== 'function') return;
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(hide + '{display:none!important}');
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);
    window.__lzFeatSheet = sheet;
  } catch (e) {}
})();
