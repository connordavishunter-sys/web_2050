'use strict';
// Shared helpers: escaping, slugs, dates, and a small YAML-subset frontmatter parser.

const { WORLD_NOW } = require('./config');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function stripTags(html) {
  return String(html)
    .replace(/<(br|hr)\b[^>]*>|<\/(p|li|h\d|td|th|tr|blockquote|pre|div|ul|ol|table)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---- Dates -------------------------------------------------------------
// Content dates are naive in-world times: "2050-03-12" or "2050-03-12 14:05".
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function parseDate(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] ? +m[4] : null, mi: m[5] ? +m[5] : null,
    ms: Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) };
}

function pad(n) { return String(n).padStart(2, '0'); }

// "12 Mar 2050" or "12 Mar 2050 · 14:05"
function fmtDate(s, { time = true, long = false } = {}) {
  const p = parseDate(s);
  if (!p) return esc(s || '');
  const mon = long ? MONTHS_LONG[p.mo - 1] : MONTHS[p.mo - 1];
  let out = `${p.d} ${mon} ${p.y}`;
  if (time && p.h != null) out += ` · ${pad(p.h)}:${pad(p.mi)}`;
  return out;
}

// Relative to the in-world "now": "4h", "2d", or a short date.
function fmtRelative(s) {
  const p = parseDate(s);
  const now = parseDate(WORLD_NOW);
  if (!p || !now) return esc(s || '');
  const mins = Math.round((now.ms - p.ms) / 60000);
  if (mins < 0) return fmtDate(s, { time: false });
  if (mins < 60) return `${Math.max(mins, 1)}m`;
  if (mins < 60 * 24) return `${Math.floor(mins / 60)}h`;
  if (mins < 60 * 24 * 7) return `${Math.floor(mins / 1440)}d`;
  const dt = `${p.d} ${MONTHS[p.mo - 1]}`;
  return p.y === now.y ? dt : `${dt} ${p.y}`;
}

function byDateDesc(get) {
  return (a, b) => (parseDate(get(b))?.ms || 0) - (parseDate(get(a))?.ms || 0);
}

// ---- Frontmatter -------------------------------------------------------
function splitFrontmatter(text, file) {
  const src = text.replace(/\r\n/g, '\n');
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing frontmatter (--- ... ---)`);
  let data;
  try { data = parseYaml(m[1]); } catch (e) { throw new Error(`${file}: ${e.message}`); }
  return { data: data || {}, body: m[2] };
}

// YAML subset: maps, block lists, lists of maps, flow lists [a, b],
// quoted strings, true/false/null, and | / > block literals.
function parseYaml(src) {
  const lines = src.replace(/\t/g, '  ').split('\n');
  let i = 0;
  const ind = (l) => l.match(/^ */)[0].length;
  const isBlank = (l) => /^\s*$/.test(l) || /^\s*#(\s|$)/.test(l);
  const isItem = (l) => /^\s*-( |$)/.test(l);
  const skip = () => { while (i < lines.length && isBlank(lines[i])) i++; };

  function block(minIndent) {
    skip();
    if (i >= lines.length) return null;
    const l = lines[i];
    const n = ind(l);
    if (n < minIndent) return null;
    return isItem(l) ? list(n) : map(n);
  }

  function list(n) {
    const out = [];
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const l = lines[i];
      if (ind(l) !== n || !isItem(l)) break;
      const rest = l.slice(n + 1).replace(/^ /, '');
      if (rest === '') { i++; out.push(block(n + 1)); }
      else if (/^[^"'\[\s][^:]*?:( |$)/.test(rest)) {
        lines[i] = ' '.repeat(n + 2) + rest; // re-read "- key: v" as a map at n+2
        out.push(map(n + 2));
      } else { i++; out.push(scalar(rest)); }
    }
    return out;
  }

  function map(n) {
    const out = {};
    for (;;) {
      skip();
      if (i >= lines.length) break;
      const l = lines[i];
      if (ind(l) !== n || isItem(l)) break;
      const m = l.slice(n).match(/^([^:]+?):(?:\s+(.*))?$/);
      if (!m) throw new Error(`frontmatter line ${i + 1}: cannot parse "${l.trim()}"`);
      i++;
      const key = m[1].trim();
      const v = m[2] === undefined ? '' : m[2].trim();
      if (v === '') {
        skip();
        if (i < lines.length && ind(lines[i]) === n && isItem(lines[i])) out[key] = list(n);
        else { const b = block(n + 1); out[key] = b === null ? '' : b; }
      } else if (v === '|' || v === '>') {
        out[key] = literal(n, v);
      } else out[key] = scalar(v);
    }
    return out;
  }

  function literal(n, style) {
    const buf = [];
    while (i < lines.length && (/^\s*$/.test(lines[i]) || ind(lines[i]) > n)) buf.push(lines[i++]);
    while (buf.length && !buf[buf.length - 1].trim()) buf.pop();
    const min = Math.min(...buf.filter((l) => l.trim()).map(ind));
    const body = buf.map((l) => l.slice(min));
    return style === '|' ? body.join('\n') : body.join(' ').replace(/\s+/g, ' ').trim();
  }

  function scalar(v) {
    v = v.trim();
    if (/^".*"$/.test(v)) return JSON.parse(v);
    if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
    if (v.startsWith('[') && !v.startsWith('[[') && v.endsWith(']')) {
      const inner = v.slice(1, -1).trim();
      if (!inner) return [];
      const parts = [];
      let cur = '', q = null, depth = 0;
      for (const ch of inner) {
        if (q) { cur += ch; if (ch === q) q = null; continue; }
        if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
        if (ch === '[') depth++;
        if (ch === ']') depth--;
        if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
        cur += ch;
      }
      parts.push(cur);
      return parts.map(scalar);
    }
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 'null' || v === '~') return null;
    return v;
  }

  return block(0);
}

module.exports = { esc, slugify, stripTags, parseDate, fmtDate, fmtRelative, byDateDesc, splitFrontmatter, parseYaml };
