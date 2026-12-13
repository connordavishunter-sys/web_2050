'use strict';
// World-wide settings. Every site lives in dist/<key>/ and is shown in the
// fake address bar as <domain>/<path>.

// In-world "now". The browser clock shows this date; relative post times
// ("4h", "2d") are computed against it.
const WORLD_NOW = '2050-03-14 09:41';

const glyph = (letter, bg, fg = '#fff', radius = 7) =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="${bg}"/>` +
    `<text x="16" y="22.5" font-family="system-ui,sans-serif" font-size="18" font-weight="700" text-anchor="middle" fill="${fg}">${letter}</text></svg>`);

const SITES = {
  wiki: { key: 'commonpedia', domain: 'commonpedia.org', name: 'Commonpedia', badge: 'Wiki', icon: glyph('C', '#2f5d50', '#f4f1e8', 4) },
  social: { key: 'chorus', domain: 'chorus.social', name: 'Chorus', badge: 'Chorus', icon: glyph('c', '#7b5cff', '#fff', 16) },
  files: { key: 'driftbox', domain: 'driftbox.net', name: 'Driftbox', badge: 'Driftbox', icon: glyph('D', '#1d2b33', '#f2b84b', 3) },
  search: { key: 'seek', domain: 'seek.io', name: 'Seek', badge: 'Seek', icon: glyph('S', '#ffffff', '#1c6cff', 16) },
  start: { key: 'start', domain: '', name: 'New tab', badge: '', icon: glyph('◐', '#20242c', '#9fd3ff', 16) },
  error: { key: 'error', domain: '', name: 'Page not found', badge: '', icon: glyph('!', '#5b6270', '#fff', 16) },
};

const DISCLAIMER = 'This website is fictional, part of the Web 2050 story project. None of the people, organizations, or events are real.';

module.exports = { WORLD_NOW, SITES, DISCLAIMER };
