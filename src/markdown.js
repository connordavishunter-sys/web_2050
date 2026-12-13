'use strict';
// A small Markdown subset plus the Web 2050 cross-site link syntax.
//
// Blocks:  # headings, paragraphs, - / 1. lists (nested by indent), > quotes,
//          ``` code fences, --- rules, | pipe | tables |
// Inline:  **bold**, *italic* / _italic_, ~~strike~~, `code`
// Links:   [[wiki:slug|text]]  [[post:id]]  [[user:@handle]]  [[file:id]]
//          [[tag:name]]  [[search:query]]   (|text is optional on all of them)
//
// render(md, opts) options:
//   resolve(kind, target) -> { href, text } | null    (null = broken link)
//   broken:   array that collects { source, link } for unresolved links
//   source:   label for error messages (e.g. "content/wiki/foo.md")
//   breaks:   single newlines become <br> (social posts)
//   autolink: link bare #hashtags and @mentions (social posts)

const { esc, slugify } = require('./util');

const LINK_KINDS = ['wiki', 'post', 'user', 'file', 'tag', 'search'];
const LI = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const indentOf = (l) => l.match(/^ */)[0].length;

function render(md, opts = {}) {
  const lines = String(md || '').replace(/\r\n/g, '\n').replace(/\t/g, '    ').split('\n');
  return blocks(lines, opts).join('\n');
}

function renderInline(text, opts = {}) {
  return inline(String(text == null ? '' : text), opts);
}

function isBlockStart(l) {
  return /^\s*(```|~~~)/.test(l) || /^#{1,6}\s/.test(l) || /^\s*>/.test(l) || LI.test(l) || HR.test(l);
}

function blocks(lines, opts) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) { i++; continue; }

    if ((m = line.match(/^\s*(```|~~~)\s*(\S*)/))) {
      const fence = m[1];
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
      const n = m[1].length;
      const html = inline(m[2], opts);
      out.push(`<h${n} id="${slugify(html)}">${html}</h${n}>`);
      i++;
      continue;
    }
    if (HR.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*> ?/, ''));
      out.push(`<blockquote>${blocks(buf, opts).join('\n')}</blockquote>`);
      continue;
    }
    if (LI.test(line)) {
      const r = list(lines, i, opts);
      out.push(r.html);
      i = r.next;
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      const r = table(lines, i, opts);
      out.push(r.html);
      i = r.next;
      continue;
    }
    const buf = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++].trim());
    // A line ending in a backslash is a hard line break (standard Markdown).
    const joined = buf.map((l, k) => {
      const hard = l.endsWith('\\');
      const html = inline(hard ? l.slice(0, -1).trimEnd() : l, opts);
      return k === buf.length - 1 ? html : html + (opts.breaks || hard ? '<br>\n' : '\n');
    }).join('');
    out.push(`<p>${joined}</p>`);
  }
  return out;
}

function list(lines, start, opts) {
  const m0 = lines[start].match(LI);
  const base = m0[1].length;
  const ordered = /\d/.test(m0[2]);
  const items = [];
  let i = start;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const nx = lines[j];
      if (nx !== undefined && items.length && (indentOf(nx) > base || (LI.test(nx) && indentOf(nx) === base))) {
        items[items.length - 1].push('');
        i++;
        continue;
      }
      break;
    }
    const m = l.match(LI);
    if (m && m[1].length === base) { items.push([m[3]]); i++; continue; }
    if (indentOf(l) > base && items.length) {
      items[items.length - 1].push(l.slice(Math.min(indentOf(l), base + (ordered ? 3 : 2))));
      i++;
      continue;
    }
    break;
  }
  const lis = items.map((item) => {
    // Leading plain lines are the item's text; anything after is nested blocks.
    let k = 1;
    while (k < item.length && item[k].trim() && !isBlockStart(item[k])) k++;
    const head = item.slice(0, k).map((t) => inline(t.trim(), opts)).join(' ');
    const rest = item.slice(k);
    const nested = rest.some((t) => t.trim()) ? '\n' + blocks(rest, opts).join('\n') : '';
    return `<li>${head}${nested}</li>`;
  });
  const tag = ordered ? 'ol' : 'ul';
  return { html: `<${tag}>\n${lis.join('\n')}\n</${tag}>`, next: i };
}

function table(lines, start, opts) {
  const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const head = cells(lines[start]);
  const align = cells(lines[start + 1]).map((c) =>
    c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : '');
  const al = (j) => (align[j] ? ` style="text-align:${align[j]}"` : '');
  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
  const thead = `<tr>${head.map((c, j) => `<th${al(j)}>${inline(c, opts)}</th>`).join('')}</tr>`;
  const tbody = rows.map((r) => `<tr>${head.map((_, j) => `<td${al(j)}>${inline(r[j] || '', opts)}</td>`).join('')}</tr>`).join('\n');
  return { html: `<div class="table-wrap"><table>\n<thead>${thead}</thead>\n<tbody>\n${tbody}\n</tbody>\n</table></div>`, next: i };
}

// ---- Inline ------------------------------------------------------------

function crossLink(kind, target, label, opts) {
  const raw = `[[${kind}:${target}${label != null ? '|' + label : ''}]]`;
  const k = kind.trim().toLowerCase();
  const res = LINK_KINDS.includes(k) && opts.resolve ? opts.resolve(k, target.trim()) : null;
  if (!res) {
    if (opts.broken) opts.broken.push({ source: opts.source || '(unknown)', link: raw });
    return `<span class="xl xl-broken">${esc(label != null ? label : target)}</span>`;
  }
  const text = label != null ? label : res.text;
  return `<a class="xl xl-${k}" href="${esc(res.href)}">${esc(text)}</a>`;
}

function inline(text, opts) {
  const tokens = [];
  const hold = (html) => `\u0000${tokens.push(html) - 1}\u0000`;

  let s = text
    .replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`))
    .replace(/\[\[([a-zA-Z]+):([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, k, t, l) => hold(crossLink(k, t, l, opts)));

  s = esc(s);

  if (opts.autolink) {
    s = s
      .replace(/(^|[\s(])#([a-zA-Z0-9_]+)/g, (_, pre, tag) => pre + hold(crossLink('tag', tag, '#' + tag, opts)))
      .replace(/(^|[\s(])@([a-z0-9][a-z0-9._-]*[a-z0-9])/gi, (_, pre, h) => pre + hold(crossLink('user', '@' + h, '@' + h, opts)));
  }

  s = s
    .replace(/\*\*(?!\s)(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/~~(?!\s)(.+?)~~/g, '<del>$1</del>')
    .replace(/\*(?!\s)([^*]+?)\*/g, '<em>$1</em>')
    .replace(/(^|[^\w])_(?!\s)([^_]+?)_(?!\w)/g, '$1<em>$2</em>');

  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[+n]);
}

module.exports = { render, renderInline, LINK_KINDS };
