'use strict';
// Commonpedia (commonpedia.org): calm, text-heavy knowledge commons.

const { esc, slugify, fmtDate, byDateDesc } = require('../util');

const href = {
  article: (slug) => `/commonpedia/wiki/${slug}/`,
  history: (slug) => `/commonpedia/wiki/${slug}/history/`,
  category: (name) => `/commonpedia/category/${slugify(name)}/`,
  index: '/commonpedia/index/',
  main: '/commonpedia/',
};

function frame(inner, { tabs = '' } = {}) {
  return `<div class="cp">
  <aside class="cp-side">
    <a class="cp-logo" href="${href.main}"><span class="cp-mark">C</span><span class="cp-word">Commonpedia<small>the knowledge commons</small></span></a>
    <nav>
      <a href="${href.main}">Main page</a>
      <a href="${href.index}">All articles</a>
      <a href="/seek/search/?q=commonpedia">About</a>
    </nav>
  </aside>
  <main class="cp-main">
    <div class="cp-top">
      ${tabs}
      <form class="cp-search" action="/seek/search/" method="get">
        <input name="q" placeholder="Search Commonpedia" aria-label="Search Commonpedia"><button>Search</button>
      </form>
    </div>
    ${inner}
  </main>
</div>`;
}

function tabsFor(a, active) {
  const t = (name, url, on) => `<a class="${on ? 'on' : ''}" href="${url}">${name}</a>`;
  return `<nav class="cp-tabs">${t('Article', href.article(a.slug), active === 'article')}${
    a.history.length ? t('View history', href.history(a.slug), active === 'history') : ''}</nav>`;
}

function article(a, R) {
  const src = `content/wiki/${a.file}`;
  const box = a.infobox && Object.keys(a.infobox).length
    ? `<table class="cp-infobox">
  <caption>${esc(a.infobox_title || a.title)}</caption>
  ${Object.entries(a.infobox).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${R.inline(String(v), src)}</td></tr>`).join('\n  ')}
</table>` : '';
  const cats = a.categories.length
    ? `<div class="cp-cats"><b>Categories:</b> ${a.categories.map((c) => `<a href="${href.category(c)}">${esc(c)}</a>`).join(' · ')}</div>` : '';
  const body = `<article class="cp-article">
  <h1>${esc(a.title)}</h1>
  <p class="cp-from">From Commonpedia, the knowledge commons anyone can edit</p>
  ${box}
  ${R.block(a.body, src)}
  ${cats}
  <p class="cp-updated">This page was last edited on ${fmtDate(a.updated, { long: true })}.${
    a.history.length ? ` <a href="${href.history(a.slug)}">View history</a>` : ''}</p>
</article>`;
  return { fakePath: `wiki/${a.slug}`, title: a.title, body: frame(body, { tabs: tabsFor(a, 'article') }) };
}

function history(a, R) {
  const src = `content/wiki/${a.file} (history)`;
  const rows = [...a.history].sort(byDateDesc((h) => h.time)).map((h) => {
    const delta = String(h.delta || '');
    const cls = delta.startsWith('-') ? 'neg' : delta.startsWith('+') ? 'pos' : '';
    const diff = (h.removed || h.added) ? `<div class="cp-diff">${
      h.removed ? `<div class="del"><span>−</span>${R.inline(String(h.removed), src)}</div>` : ''}${
      h.added ? `<div class="ins"><span>+</span>${R.inline(String(h.added), src)}</div>` : ''}</div>` : '';
    return `<li>
  <span class="cp-h-time">${fmtDate(h.time)}</span>
  <span class="cp-h-user">${esc(h.user || 'anonymous')}</span>
  ${delta ? `<span class="cp-h-delta ${cls}">${esc(delta)}</span>` : ''}
  ${h.tag ? `<span class="cp-h-tag">${esc(h.tag)}</span>` : ''}
  <span class="cp-h-sum">${h.summary ? `(${R.inline(String(h.summary), src)})` : ''}</span>
  ${diff}
</li>`;
  });
  const body = `<article class="cp-article">
  <h1>${esc(a.title)}: Revision history</h1>
  <p class="cp-from">Newest edits first. Struck-through text was removed; underlined text was added.</p>
  <ul class="cp-history">
  ${rows.join('\n  ')}
  </ul>
</article>`;
  return { fakePath: `wiki/${a.slug}/history`, title: `${a.title}: Revision history`, body: frame(body, { tabs: tabsFor(a, 'history') }) };
}

function excerpt(a, R) {
  const para = a.body.split(/\n\s*\n/).find((p) => p.trim() && !/^\s*(#|>|\||[-*+]\s|\d+[.)]\s|```|---)/.test(p));
  return para ? R.inline(para.replace(/\n/g, ' '), `content/wiki/${a.file}`) : '';
}

function mainPage(articles, R) {
  const featured = articles.find((a) => a.featured) || articles[0];
  const recent = [...articles].sort(byDateDesc((a) => a.updated)).slice(0, 8);
  const cats = [...new Set(articles.flatMap((a) => a.categories))].sort();
  const body = `<section class="cp-welcome">
  <h1>Welcome to Commonpedia</h1>
  <p>the knowledge commons that anyone can edit · <b>${articles.length}</b> articles in English</p>
</section>
<div class="cp-grid">
  <section class="cp-card">
    <h2>Featured article</h2>
    ${featured ? `<h3><a href="${href.article(featured.slug)}">${esc(featured.title)}</a></h3>
    <p>${excerpt(featured, R)}</p>
    <p><a href="${href.article(featured.slug)}">Read more →</a></p>` : '<p>No articles yet.</p>'}
  </section>
  <section class="cp-card">
    <h2>Recently updated</h2>
    <ul>${recent.map((a) => `<li><a href="${href.article(a.slug)}">${esc(a.title)}</a> <span class="cp-muted">${fmtDate(a.updated, { time: false })}</span></li>`).join('')}</ul>
  </section>
  <section class="cp-card cp-wide">
    <h2>Browse by category</h2>
    <p class="cp-catlist">${cats.map((c) => `<a href="${href.category(c)}">${esc(c)}</a>`).join(' ')}</p>
  </section>
</div>`;
  return { fakePath: '', title: 'Main page', body: frame(body) };
}

function index(articles) {
  const sorted = [...articles].sort((a, b) => a.title.localeCompare(b.title));
  const groups = {};
  for (const a of sorted) (groups[a.title[0].toUpperCase()] ||= []).push(a);
  const body = `<article class="cp-article">
  <h1>All articles</h1>
  ${Object.entries(groups).map(([L, list]) => `<h2>${esc(L)}</h2><ul class="cp-cols">${list.map((a) => `<li><a href="${href.article(a.slug)}">${esc(a.title)}</a></li>`).join('')}</ul>`).join('\n')}
</article>`;
  return { fakePath: 'index', title: 'All articles', body: frame(body) };
}

function category(name, list) {
  const body = `<article class="cp-article">
  <h1>Category: ${esc(name)}</h1>
  <p class="cp-from">${list.length} page${list.length === 1 ? '' : 's'} in this category</p>
  <ul class="cp-cols">${[...list].sort((a, b) => a.title.localeCompare(b.title)).map((a) => `<li><a href="${href.article(a.slug)}">${esc(a.title)}</a></li>`).join('')}</ul>
</article>`;
  return { fakePath: `category/${slugify(name)}`, title: `Category: ${name}`, body: frame(body) };
}

module.exports = { article, history, mainPage, index, category, href };
