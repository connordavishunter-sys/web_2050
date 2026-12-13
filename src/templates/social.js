'use strict';
// Chorus (chorus.social): rounded, colourful social network.

const { esc, fmtDate, fmtRelative, byDateDesc } = require('../util');

const href = {
  feed: '/chorus/',
  post: (id) => `/chorus/post/${id}/`,
  user: (h) => `/chorus/@${h}/`,
  tag: (t) => `/chorus/tag/${t}/`,
};

const initials = (name) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function avatar(u, size = '') {
  return `<a class="ch-av ${size}" href="${href.user(u.handle)}" style="--av:${esc(u.color || '#7b5cff')}" aria-hidden="true" tabindex="-1">${esc(initials(u.name))}</a>`;
}

function frame(inner, S, { title } = {}) {
  const trending = [...S.tags.entries()]
    .map(([t, list]) => [t, list.filter((p) => !p.deleted).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8);
  return `<div class="ch">
  <aside class="ch-left">
    <a class="ch-logo" href="${href.feed}">chorus<i></i></a>
    <nav>
      <a href="${href.feed}">Home</a>
      <a href="/seek/search/?q=chorus">Explore</a>
    </nav>
    <div class="ch-note">Read-only mirror · posting disabled</div>
  </aside>
  <main class="ch-main">
    ${title ? `<h1 class="ch-h">${title}</h1>` : ''}
    ${inner}
  </main>
  <aside class="ch-right">
    <section class="ch-box"><h2>Trending</h2>
      ${trending.map(([t, n]) => `<a class="ch-trend" href="${href.tag(t)}">#${esc(t)}<small>${n} post${n === 1 ? '' : 's'}</small></a>`).join('')}
    </section>
    <section class="ch-box"><h2>People</h2>
      ${[...S.users.values()].map((u) => `<a class="ch-person" href="${href.user(u.handle)}"><span class="ch-av sm" style="--av:${esc(u.color || '#7b5cff')}" aria-hidden="true">${esc(initials(u.name))}</span><span><b>${esc(u.name)}</b><small>@${esc(u.handle)}</small></span></a>`).join('')}
    </section>
  </aside>
</div>`;
}

function postCard(p, S, R, { focus = false, showContext = true } = {}) {
  const u = S.users.get(p.author);
  const src = `content/social/posts.json (${p.id})`;
  const head = `<header>${avatar(u)}<a class="ch-name" href="${href.user(u.handle)}">${esc(u.name)}</a> <span class="ch-handle">@${esc(u.handle)}</span>
    <a class="ch-time" href="${href.post(p.id)}" title="${fmtDate(p.time)}">${focus ? fmtDate(p.time) : fmtRelative(p.time)}</a></header>`;
  const ctx = showContext && p.parent
    ? `<div class="ch-ctx">Replying to <a href="${href.post(p.parent.id)}">@${esc(p.parent.author)}</a></div>` : '';

  if (p.deleted) {
    const who = p.deleted === 'moderator' ? 'moderators' : 'author';
    return `<article class="ch-post is-removed${focus ? ' is-focus' : ''}" id="${p.id}">
  ${head}${ctx}
  <p class="ch-removed">[removed by ${who}]</p>
  ${footer(p)}
</article>`;
  }

  const tagChips = (p.tags || []).filter((t) => !p.inlineTags.includes(t))
    .map((t) => `<a class="ch-chip" href="${href.tag(t)}">#${esc(t)}</a>`).join('');
  let edit = '';
  if (p.edited) {
    const when = typeof p.edited === 'string' ? ` ${fmtDate(p.edited)}` : '';
    edit = p.previousText
      ? `<details class="ch-edit"><summary>edited${when} · show earlier version</summary><div class="ch-prev">${R.block(p.previousText, src + ' previousText', { breaks: true, autolink: true })}</div></details>`
      : `<span class="ch-edit">edited${when}</span>`;
  }
  return `<article class="ch-post${focus ? ' is-focus' : ''}" id="${p.id}">
  ${head}${ctx}
  <div class="ch-text">${R.block(p.text, src, { breaks: true, autolink: true })}</div>
  ${tagChips ? `<div class="ch-chips">${tagChips}</div>` : ''}
  ${edit}
  ${footer(p)}
</article>`;

  function footer(post) {
    const n = post.children.length;
    return `<footer><a href="${href.post(post.id)}">${n ? `${n} repl${n === 1 ? 'y' : 'ies'}` : 'Reply'}</a><span>${esc(post.id)}</span></footer>`;
  }
}

function thread(p, S, R) {
  if (!p.children.length) return '';
  return `<div class="ch-replies">${[...p.children].sort((a, b) => a.time.localeCompare(b.time))
    .map((c) => `<div class="ch-reply">${postCard(c, S, R, { showContext: false })}${thread(c, S, R)}</div>`).join('')}</div>`;
}

function feed(S, R) {
  const posts = S.posts.filter((p) => !p.replyTo && !p.deleted).sort(byDateDesc((p) => p.time));
  return { fakePath: '', title: 'Home', body: frame(posts.map((p) => postCard(p, S, R)).join('\n'), S, { title: 'Latest' }) };
}

function postPage(p, S, R) {
  const chain = [];
  for (let a = p.parent; a; a = a.parent) chain.unshift(a);
  const body = `${chain.length ? `<div class="ch-chain">${chain.map((a) => postCard(a, S, R, { showContext: false })).join('')}</div>` : ''}
${postCard(p, S, R, { focus: true, showContext: !chain.length })}
${thread(p, S, R)}`;
  const u = S.users.get(p.author);
  const title = p.deleted ? `Removed post` : `${u.name}: “${p.text.replace(/\[\[[^\]]*\]\]/g, '…').slice(0, 48)}${p.text.length > 48 ? '…' : ''}”`;
  return { fakePath: `post/${p.id}`, title, body: frame(body, S, { title: 'Post' }) };
}

function profile(u, S, R, hasDriftbox) {
  const posts = S.posts.filter((p) => p.author === u.handle && !p.deleted).sort(byDateDesc((p) => p.time));
  const src = `content/social/users.json (@${u.handle})`;
  const body = `<section class="ch-profile" style="--av:${esc(u.color || '#7b5cff')}">
  <div class="ch-banner"></div>
  ${avatar(u, 'lg')}
  <h1>${esc(u.name)}${u.verified ? ' <span class="ch-verified" title="Verified">✓</span>' : ''}</h1>
  <p class="ch-handle">@${esc(u.handle)}</p>
  ${u.bio ? `<div class="ch-bio">${R.inline(u.bio, src)}</div>` : ''}
  <p class="ch-meta">${u.location ? `<span>${esc(u.location)}</span>` : ''}${u.joined ? `<span>Joined ${fmtDate(u.joined, { time: false })}</span>` : ''}<span>${posts.length} post${posts.length === 1 ? '' : 's'}</span>${
    hasDriftbox ? `<a href="/driftbox/u/${esc(u.handle)}/">Files on Driftbox</a>` : ''}</p>
</section>
${posts.map((p) => postCard(p, S, R)).join('\n') || '<p class="ch-empty">No posts yet.</p>'}`;
  return { fakePath: `@${u.handle}`, title: `${u.name} (@${u.handle})`, body: frame(body, S) };
}

function tagPage(tag, list, S, R) {
  const posts = list.filter((p) => !p.deleted).sort(byDateDesc((p) => p.time));
  const body = posts.map((p) => postCard(p, S, R)).join('\n') || '<p class="ch-empty">Nothing here any more.</p>';
  return { fakePath: `tag/${tag}`, title: `#${tag}`, body: frame(body, S, { title: `#${esc(tag)}` }) };
}

module.exports = { feed, postPage, profile, tagPage, href };
