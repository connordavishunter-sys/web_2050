#!/usr/bin/env node
'use strict';
// Web 2050 static build. Reads content/, writes dist/.
// Exits non-zero (and leaves dist/ untouched) on any broken cross-site link
// or invalid content reference.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { SITES } = require('./config');
const { splitFrontmatter, slugify, stripTags, parseDate } = require('./util');
const md = require('./markdown');
const { shell } = require('./templates/shell');
const wiki = require('./templates/wiki');
const social = require('./templates/social');
const files = require('./templates/files');
const search = require('./templates/search');

const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');
const DIST = path.join(ROOT, 'dist');
// Optional URL prefix for hosting in a sub-folder, e.g. BASE_PATH=/web_2050 on GitHub Pages.
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '').replace(/^(?=[^/])/, '/');
const ASSETS = path.join(__dirname, 'assets');

const errors = [];   // content problems other than links
const broken = [];   // { source, link }

// ---- Load content -------------------------------------------------------

function readDir(dir, ext) {
  const full = path.join(CONTENT, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter((f) => f.endsWith(ext) && !f.startsWith('_')).sort()
    .map((f) => ({ file: f, text: fs.readFileSync(path.join(full, f), 'utf8') }));
}

function readJson(rel, fallback) {
  const full = path.join(CONTENT, rel);
  if (!fs.existsSync(full)) return fallback;
  try { return JSON.parse(fs.readFileSync(full, 'utf8')); }
  catch (e) { errors.push(`content/${rel}: invalid JSON: ${e.message}`); return fallback; }
}

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

const articles = readDir('wiki', '.md').map(({ file, text }) => {
  const { data, body } = splitFrontmatter(text, `content/wiki/${file}`);
  const slug = file.replace(/\.md$/, '').toLowerCase();
  if (!data.title) errors.push(`content/wiki/${file}: missing title`);
  return {
    file, slug, body,
    title: String(data.title || slug),
    updated: String(data.updated || ''),
    categories: asList(data.categories).map(String),
    infobox: data.infobox && typeof data.infobox === 'object' ? data.infobox : null,
    infobox_title: data.infobox_title,
    history: asList(data.history),
    featured: !!data.featured,
  };
});
const articleBySlug = new Map(articles.map((a) => [a.slug, a]));

const users = new Map();
for (const u of readJson('social/users.json', [])) {
  u.handle = String(u.handle || '').replace(/^@/, '');
  if (!u.handle || !u.name) { errors.push(`content/social/users.json: user needs handle and name: ${JSON.stringify(u)}`); continue; }
  if (users.has(u.handle)) errors.push(`content/social/users.json: duplicate handle @${u.handle}`);
  users.set(u.handle, u);
}

const posts = readJson('social/posts.json', []);
const postById = new Map();
for (const p of posts) {
  p.author = String(p.author || '').replace(/^@/, '');
  p.text = String(p.text || '');
  p.tags = asList(p.tags).map((t) => String(t).replace(/^#/, '').toLowerCase());
  p.inlineTags = p.deleted ? [] : [...p.text.matchAll(/(?:^|[\s(])#([a-zA-Z0-9_]+)/g)].map((m) => m[1].toLowerCase());
  p.children = [];
  if (!p.id) errors.push(`content/social/posts.json: post without id: ${JSON.stringify(p).slice(0, 80)}`);
  if (postById.has(p.id)) errors.push(`content/social/posts.json: duplicate post id ${p.id}`);
  if (!users.has(p.author)) errors.push(`content/social/posts.json (${p.id}): unknown author @${p.author}`);
  if (!parseDate(p.time)) errors.push(`content/social/posts.json (${p.id}): bad time "${p.time}"`);
  postById.set(p.id, p);
}
for (const p of posts) {
  if (!p.replyTo) continue;
  const parent = postById.get(p.replyTo);
  if (!parent) { errors.push(`content/social/posts.json (${p.id}): replyTo unknown post ${p.replyTo}`); continue; }
  p.parent = parent;
  parent.children.push(p);
}
const tags = new Map();
for (const p of posts) for (const t of new Set([...p.tags, ...p.inlineTags])) {
  if (!tags.has(t)) tags.set(t, []);
  tags.get(t).push(p);
}

const fileItems = readDir('files', '.md').map(({ file, text }) => {
  const { data, body } = splitFrontmatter(text, `content/files/${file}`);
  for (const k of ['id', 'filename', 'uploader', 'size', 'date']) if (!data[k]) errors.push(`content/files/${file}: missing ${k}`);
  return {
    file, body,
    id: String(data.id || file.replace(/\.md$/, '')),
    filename: String(data.filename || file),
    uploader: String(data.uploader || 'anonymous').replace(/^@/, ''),
    size: String(data.size || ''),
    date: String(data.date || ''),
    description: data.description || '',
    style: data.style,
    hash: 'blake3:' + crypto.createHash('sha256').update(body).digest('hex').slice(0, 24),
  };
});
const fileById = new Map();
for (const f of fileItems) {
  if (fileById.has(f.id)) errors.push(`content/files/${f.file}: duplicate file id ${f.id}`);
  fileById.set(f.id, f);
}
const uploaders = new Map();
for (const f of fileItems) (uploaders.get(f.uploader) || uploaders.set(f.uploader, []).get(f.uploader)).push(f);

// ---- Link resolution ----------------------------------------------------

function resolve(kind, target) {
  switch (kind) {
    case 'wiki': {
      const [slug, anchor] = target.split('#');
      const a = articleBySlug.get(slug.toLowerCase());
      return a && { href: wiki.href.article(a.slug) + (anchor ? `#${slugify(anchor)}` : ''), text: a.title };
    }
    case 'post': {
      const p = postById.get(target);
      return p && { href: social.href.post(p.id), text: `@${p.author}'s post` };
    }
    case 'user': {
      const h = target.replace(/^@/, '');
      return users.has(h) && { href: social.href.user(h), text: `@${h}` };
    }
    case 'file': {
      const f = fileById.get(target);
      return f && { href: files.href.file(f.id), text: f.filename };
    }
    case 'tag': {
      const t = target.replace(/^#/, '').toLowerCase();
      return tags.has(t) && { href: social.href.tag(t), text: `#${t}` };
    }
    case 'search':
      return target && { href: `/seek/search/?q=${encodeURIComponent(target)}`, text: target };
  }
  return null;
}

// Renderer handed to templates. Collects broken links as it goes.
const R = {
  block: (text, source, opts = {}) => md.render(text, { resolve, broken, source, ...opts }),
  inline: (text, source, opts = {}) => md.renderInline(text, { resolve, broken, source, ...opts }),
};
// Plain text for the search index (links already checked by the page render).
const plain = (text, opts = {}) => stripTags(md.render(text, { resolve, ...opts }));

// ---- Pages --------------------------------------------------------------

const out = new Map();   // dist-relative file path -> contents
const routes = {};       // fake URL -> real path

function page(site, p, extra = {}) {
  const fakeUrl = site.domain + (p.fakePath ? `/${p.fakePath}` : '');
  const real = `/${site.key}/` + (p.fakePath ? `${p.fakePath}/` : '');
  routes[fakeUrl.toLowerCase()] = real;
  out.set(path.join(site.key, p.fakePath, 'index.html'), shell({ site, title: p.title, fakeUrl, body: p.body, ...extra }));
  return { fakeUrl, real };
}

const index = [];   // search index entries
const add = (type, title, loc, date, text) =>
  index.push({ type, title, url: BASE + loc.real, fake: loc.fakeUrl, date: date || '', text: text.slice(0, 4000) });

// Commonpedia
page(SITES.wiki, wiki.mainPage(articles, R));
page(SITES.wiki, wiki.index(articles));
for (const a of articles) {
  const loc = page(SITES.wiki, wiki.article(a, R));
  add('wiki', a.title, loc, a.updated, plain(a.body));
  if (a.history.length) page(SITES.wiki, wiki.history(a, R));
}
const cats = new Map();
for (const a of articles) for (const c of a.categories) (cats.get(c) || cats.set(c, []).get(c)).push(a);
for (const [c, list] of cats) page(SITES.wiki, wiki.category(c, list));

// Chorus
const S = { users, posts, tags };
page(SITES.social, social.feed(S, R));
for (const p of posts) {
  if (!users.has(p.author)) continue;
  const loc = page(SITES.social, social.postPage(p, S, R));
  if (!p.deleted) {
    const u = users.get(p.author);
    add('chorus', `${u.name} (@${u.handle})`, loc, p.time, plain(p.text, { breaks: true, autolink: true }));
  }
}
for (const u of users.values()) {
  const loc = page(SITES.social, social.profile(u, S, R, uploaders.has(u.handle)));
  add('chorus', `${u.name} (@${u.handle}) · profile`, loc, u.joined, plain(u.bio || ''));
}
for (const [t, list] of tags) page(SITES.social, social.tagPage(t, list, S, R));

// Driftbox
page(SITES.files, files.listing(fileItems));
for (const f of fileItems) {
  const loc = page(SITES.files, files.filePage(f, R, users.has(f.uploader)));
  add('driftbox', f.filename, loc, f.date, `${plain(String(f.description))} ${plain(f.body)}`);
}
for (const [h, list] of uploaders) page(SITES.files, files.uploaderPage(h, list, users.has(h)));

// Seek
page(SITES.search, search.home(index.length));
page(SITES.search, search.results(), { scripts: ['seek.js'], keepQuery: true });

// Landing page and in-world 404 (served by static hosts as /404.html)
const st = search.start(SITES);
out.set('index.html', shell({ site: SITES.start, title: st.title, fakeUrl: '', body: st.body }));
const nf = search.notFound();
out.set('404.html', shell({ site: SITES.error, title: nf.title, fakeUrl: '', body: nf.body, scripts: ['notfound.js'] }));

out.set(path.join('seek', 'search-index.json'), JSON.stringify(index));
const domains = Object.values(SITES).filter((s) => s.domain).map((s) => s.domain);
out.set(path.join('assets', 'routes.js'),
  `// Generated by src/build.js: fake URL -> real path.\nwindow.W50_BASE = ${JSON.stringify(BASE)};\nwindow.W50_ROUTES = ${JSON.stringify(Object.fromEntries(Object.entries(routes).map(([k, v]) => [k, BASE + v])), null, 0)};\nwindow.W50_DOMAINS = ${JSON.stringify(domains)};\n`);

// ---- Report & write ------------------------------------------------------

const uniq = (arr) => [...new Set(arr)];
if (errors.length || broken.length) {
  for (const e of uniq(errors)) console.error(`✗ ${e}`);
  for (const b of uniq(broken.map((b) => `${b.source}: broken link ${b.link}`))) console.error(`✗ ${b}`);
  console.error(`\nBuild failed: ${uniq(errors).length} content error(s), ${uniq(broken.map((b) => b.source + b.link)).length} broken link(s). dist/ was not changed.`);
  process.exit(1);
}

fs.rmSync(DIST, { recursive: true, force: true });
for (const [rel, contents] of out) {
  const full = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  // Prefix root-relative links (href="/…", src="/…", action="/…") with BASE.
  fs.writeFileSync(full, BASE && rel.endsWith('.html') ? contents.replace(/(\s(?:href|src|action)=")\/(?!\/)/g, `$1${BASE}/`) : contents);
}
fs.cpSync(ASSETS, path.join(DIST, 'assets'), { recursive: true });

console.log(`✓ Built ${out.size} files: ${articles.length} articles, ${posts.length} posts, ${users.size} users, ${fileItems.length} files, ${index.length} search entries.`);
