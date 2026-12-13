'use strict';
// Seek (seek.io): minimal search engine. Results are computed client-side
// from /seek/search-index.json by /assets/seek.js.

const { esc } = require('../util');

// Starter searches on the Seek home page: the player's first way in.
const TRENDING = ['Tharsis-2', 'Sol Kitchen', 'Saltmere pier memorial', 'Continuity Act', 'Halcyon'];

function home(count) {
  const body = `<div class="sk-home">
  <h1 class="sk-logo">seek<span>.</span></h1>
  <form class="sk-form" action="/seek/search/" method="get">
    <input name="q" autofocus placeholder="Search the open net" aria-label="Search">
    <button>Seek</button>
  </form>
  <p class="sk-stat">${count.toLocaleString('en-US')} pages indexed across Commonpedia, Chorus and Driftbox</p>
  <nav class="sk-trending" aria-label="Trending searches"><span>Trending</span>${
    TRENDING.map((q) => `<a href="/seek/search/?q=${encodeURIComponent(q)}">${esc(q)}</a>`).join('')}</nav>
</div>`;
  return { fakePath: '', title: 'Seek', body };
}

function results() {
  const body = `<div class="sk-results-page">
  <header class="sk-bar">
    <a class="sk-logo sm" href="/seek/">seek<span>.</span></a>
    <form class="sk-form" action="/seek/search/" method="get">
      <input name="q" id="sk-q" aria-label="Search"><button>Seek</button>
    </form>
  </header>
  <div class="sk-filters" id="sk-filters"></div>
  <p class="sk-count" id="sk-count">Searching…</p>
  <ol class="sk-results" id="sk-results"></ol>
  <noscript><p>Seek needs JavaScript to search.</p></noscript>
</div>`;
  return { fakePath: 'search', title: 'Results', body };
}

function start(SITES) {
  const tile = (s, href, line) => `<a class="st-tile" href="${href}"><img src="${esc(s.icon)}" alt=""><b>${esc(s.name)}</b><small>${esc(s.domain)}</small><span>${esc(line)}</span></a>`;
  const body = `<div class="st">
  <h1>Web 2050</h1>
  <p class="st-lede">A small, fictional, read-only slice of the internet in March 2050. Nothing here is real, and nothing here is complete: it is a story you find by browsing.</p>
  <div class="st-tiles">
    ${tile(SITES.search, '/seek/', 'Search everything. A good place to start.')}
    ${tile(SITES.wiki, '/commonpedia/', 'The knowledge commons. Check the edit history.')}
    ${tile(SITES.social, '/chorus/', 'What people said, and what they took back.')}
    ${tile(SITES.files, '/driftbox/', 'Documents someone wanted to be found.')}
  </div>
  <section class="st-how">
    <h2>How to browse</h2>
    <ul>
      <li>Use the address bar like a normal browser: type a 2050 address such as <code>commonpedia.org</code>, or type anything else to search Seek.</li>
      <li>Back, forward, reload and tabs work. Links cross between sites.</li>
      <li>There is no win screen. Read, search, follow the gaps, and make up your own mind.</li>
    </ul>
  </section>
</div>`;
  return { title: 'New tab', body };
}

function notFound() {
  const body = `<div class="nf">
  <div class="nf-code">404</div>
  <h1>This page doesn't exist on the 2050 net</h1>
  <p>Nothing answers at <code id="nf-url">this address</code>. It may have been moved, deleted, or never existed.</p>
  <p><a id="nf-search" href="/seek/">Search Seek instead</a> · <a href="/">New tab</a></p>
</div>`;
  return { title: 'Page not found', body };
}

module.exports = { home, results, start, notFound };
