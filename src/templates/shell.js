'use strict';
// The fake 2050 browser around every page: tab strip, back/forward/reload,
// address bar, bookmarks, in-world clock, and the fiction disclaimer.

const { esc } = require('../util');
const { SITES, DISCLAIMER, WORLD_NOW } = require('../config');

const BOOKMARKS = [
  { site: SITES.search, href: '/seek/' },
  { site: SITES.wiki, href: '/commonpedia/' },
  { site: SITES.social, href: '/chorus/' },
  { site: SITES.files, href: '/driftbox/' },
];

const ICONS = {
  back: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fwd: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  reload: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 10a5.5 5.5 0 1 1-1.8-4.1M15.5 3.5v3.2h-3.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="9" width="10" height="7.5" rx="2" fill="currentColor"/><path d="M7.2 9V7a2.8 2.8 0 0 1 5.6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

/**
 * @param {object} p
 * @param {object} p.site       entry from SITES
 * @param {string} p.title      page title (tab + <title>)
 * @param {string} p.fakeUrl    address shown in the bar, e.g. "commonpedia.org/wiki/x"
 * @param {string} p.body       page HTML
 * @param {string[]} [p.scripts] extra scripts under /assets/
 * @param {boolean} [p.keepQuery] append location.search to the address (Seek results)
 */
function shell({ site, title, fakeUrl, body, scripts = [], keepQuery = false }) {
  const fullTitle = site.domain && title !== site.name ? `${title} · ${site.name}` : title;
  const css = ['shell', site.key].map((n) => `<link rel="stylesheet" href="/assets/${n}.css">`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<link rel="icon" href="${esc(site.icon)}">
${css}
</head>
<body class="site-${site.key}" data-fake-url="${esc(fakeUrl)}" data-site="${site.key}" data-icon="${esc(site.icon)}" data-world-now="${esc(WORLD_NOW)}"${keepQuery ? ' data-keep-query="1"' : ''}>
<header class="w50-chrome">
  <div class="w50-tabs" id="w50-tabs">
    <div class="w50-tab is-active"><img src="${esc(site.icon)}" alt=""><span>${esc(fullTitle)}</span></div>
    <a class="w50-newtab" href="/" title="New tab" aria-label="New tab">+</a>
  </div>
  <div class="w50-toolbar">
    <button type="button" class="w50-btn" id="w50-back" title="Back" aria-label="Back">${ICONS.back}</button>
    <button type="button" class="w50-btn" id="w50-fwd" title="Forward" aria-label="Forward">${ICONS.fwd}</button>
    <button type="button" class="w50-btn" id="w50-reload" title="Reload" aria-label="Reload">${ICONS.reload}</button>
    <form class="w50-address" id="w50-address" role="search">
      <span class="w50-lock" title="Secure connection (quantum-safe)">${ICONS.lock}</span>
      <input id="w50-url" name="u" value="${esc(fakeUrl)}" autocomplete="off" spellcheck="false"
        placeholder="Search Seek or type a 2050 address" aria-label="Address">
    </form>
    <div class="w50-clock" id="w50-clock" title="In-world time">14 Mar 2050</div>
  </div>
  <nav class="w50-bookmarks" aria-label="Bookmarks">
    ${BOOKMARKS.map((b) => `<a href="${b.href}"><img src="${esc(b.site.icon)}" alt="">${esc(b.site.name)}</a>`).join('\n    ')}
    <a href="/" class="w50-bm-start"><img src="${esc(SITES.start.icon)}" alt="">About Web 2050</a>
  </nav>
</header>
<div class="w50-viewport">
${body}
</div>
<footer class="w50-disclaimer">${esc(DISCLAIMER)}</footer>
<script src="/assets/routes.js"></script>
<script src="/assets/shell.js"></script>
${scripts.map((s) => `<script src="/assets/${s}"></script>`).join('\n')}
</body>
</html>
`;
}

module.exports = { shell };
