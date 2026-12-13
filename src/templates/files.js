'use strict';
// Driftbox (driftbox.net): utilitarian public file drop.

const { esc, fmtDate, byDateDesc } = require('../util');

const href = {
  home: '/driftbox/',
  file: (id) => `/driftbox/f/${id}/`,
  uploader: (h) => `/driftbox/u/${h}/`,
};

const ext = (name) => (String(name).match(/\.([a-z0-9]+)$/i) || [, 'file'])[1].toLowerCase();

function frame(inner) {
  return `<div class="db">
  <header class="db-head">
    <a class="db-logo" href="${href.home}"><span>▲</span>driftbox</a>
    <span class="db-tag">public drop · no accounts · files expire never</span>
    <form class="db-find" action="/seek/search/" method="get"><input name="q" placeholder="find files" aria-label="Find files"></form>
  </header>
  <main class="db-main">${inner}</main>
</div>`;
}

function rows(files) {
  return `<table class="db-list">
  <thead><tr><th>Name</th><th>Uploader</th><th class="r">Size</th><th>Date</th></tr></thead>
  <tbody>
  ${files.map((f) => `<tr>
    <td><span class="db-ext">${esc(ext(f.filename))}</span><a href="${href.file(f.id)}">${esc(f.filename)}</a></td>
    <td><a href="${href.uploader(f.uploader)}">${esc(f.uploader)}</a></td>
    <td class="r mono">${esc(f.size)}</td>
    <td class="mono">${fmtDate(f.date, { time: false })}</td>
  </tr>`).join('\n  ')}
  </tbody>
</table>`;
}

function listing(files) {
  const sorted = [...files].sort(byDateDesc((f) => f.date));
  return { fakePath: '', title: 'Recent drops', body: frame(`<h1 class="db-h">Recent drops <small>${files.length} files</small></h1>${rows(sorted)}`) };
}

function filePage(f, R, hasChorus) {
  const src = `content/files/${f.file}`;
  const body = `<div class="db-file">
  <aside class="db-meta">
    <h1>${esc(f.filename)}</h1>
    <dl>
      <dt>Uploaded by</dt><dd><a href="${href.uploader(f.uploader)}">${esc(f.uploader)}</a>${
        hasChorus ? ` · <a href="/chorus/@${esc(f.uploader)}/">Chorus</a>` : ''}</dd>
      <dt>Date</dt><dd class="mono">${fmtDate(f.date)}</dd>
      <dt>Size</dt><dd class="mono">${esc(f.size)}</dd>
      <dt>Drop ID</dt><dd class="mono">${esc(f.id)}</dd>
      <dt>Checksum</dt><dd class="mono db-hash">${esc(f.hash)}</dd>
    </dl>
    ${f.description ? `<div class="db-desc">${R.inline(String(f.description), src)}</div>` : ''}
    <button class="db-dl" type="button" disabled title="Downloads are disabled in this archive">Download</button>
  </aside>
  <section class="db-preview">
    <div class="db-preview-bar"><span>Preview</span><span class="mono">${esc(f.filename)}</span></div>
    <div class="db-paper paper-${esc(f.style || 'doc')}">
      ${R.block(f.body, src)}
    </div>
  </section>
</div>`;
  return { fakePath: `f/${f.id}`, title: f.filename, body: frame(body) };
}

function uploaderPage(handle, files, hasChorus) {
  const sorted = [...files].sort(byDateDesc((f) => f.date));
  const body = `<h1 class="db-h">${esc(handle)} <small>${files.length} public file${files.length === 1 ? '' : 's'}</small></h1>
${hasChorus ? `<p class="db-also">Also on Chorus: <a href="/chorus/@${esc(handle)}/">@${esc(handle)}</a></p>` : ''}
${rows(sorted)}`;
  return { fakePath: `u/${handle}`, title: `${handle}'s files`, body: frame(body) };
}

module.exports = { listing, filePage, uploaderPage, href };
