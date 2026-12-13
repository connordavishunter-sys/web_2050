// Seek: client-side search over /seek/search-index.json.
// Scoring: exact phrase beats separate words, and title matches beat text matches.
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var q = (params.get('q') || '').trim();
  var type = params.get('type') || '';
  var box = document.getElementById('sk-q');
  var list = document.getElementById('sk-results');
  var count = document.getElementById('sk-count');
  var filters = document.getElementById('sk-filters');
  box.value = q;
  if (q && window.W50_retitle) window.W50_retitle(q + ' · Seek');

  var LABEL = { wiki: 'Commonpedia', chorus: 'Chorus', driftbox: 'Driftbox' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function count_(hay, needle) {
    var n = 0, i = 0;
    while ((i = hay.indexOf(needle, i)) >= 0) { n++; i += needle.length; }
    return n;
  }

  var phrase = q.toLowerCase().replace(/^"|"$/g, '');
  var terms = phrase.split(/\s+/).filter(function (t) { return t.length > 1 || /\d/.test(t); });
  var STOP = ['a', 'an', 'and', 'are', 'at', 'by', 'for', 'from', 'in', 'is', 'it', 'of', 'on', 'or', 'the', 'to', 'was', 'what', 'who', 'with'];
  var content = terms.filter(function (t) { return STOP.indexOf(t) < 0; });
  if (content.length) terms = content;
  if (!terms.length && phrase) terms = [phrase];

  function score(e) {
    var title = e.title.toLowerCase();
    var text = e.text.toLowerCase();
    var s = 0;
    var multi = terms.length > 1;
    if (multi && title.indexOf(phrase) >= 0) s += 40;
    if (multi && text.indexOf(phrase) >= 0) s += 20 + Math.min(count_(text, phrase), 5) * 2;
    var hits = 0;
    terms.forEach(function (t) {
      var inTitle = title.indexOf(t) >= 0;
      var n = count_(text, t);
      if (inTitle || n) hits++;
      if (inTitle) s += 10;
      s += Math.min(n, 8);
    });
    if (!hits) return 0;
    // Every word present is worth more than a pile of one word.
    if (hits === terms.length) s += 6 * terms.length;
    else s *= hits / terms.length / 2;
    return s;
  }

  function snippet(e) {
    var text = e.text;
    var low = text.toLowerCase();
    var at = low.indexOf(phrase);
    if (at < 0) {
      for (var i = 0; i < terms.length && at < 0; i++) at = low.indexOf(terms[i]);
    }
    var start = Math.max(0, at - 70);
    var end = Math.min(text.length, (at < 0 ? 0 : at) + 190);
    if (start > 0) { var sp = text.indexOf(' ', start); if (sp > 0 && sp < start + 20) start = sp + 1; }
    var cut = text.slice(start, end);
    var html = esc(cut);
    var words = [phrase].concat(terms).filter(Boolean).sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp('(' + words.map(function (w) { return reEsc(esc(w)); }).join('|') + ')', 'gi');
    html = html.replace(re, '<mark>$1</mark>');
    return (start > 0 ? '… ' : '') + html + (end < text.length ? ' …' : '');
  }

  function fmtDate(d) {
    var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1];
  }

  if (!q) {
    count.textContent = 'Type something to seek.';
    return;
  }

  fetch((window.W50_BASE || '') + '/seek/search-index.json').then(function (r) { return r.json(); }).then(function (index) {
    var scored = index.map(function (e) { return { e: e, s: score(e) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || (b.e.date > a.e.date ? 1 : -1); });

    var byType = {};
    scored.forEach(function (x) { byType[x.e.type] = (byType[x.e.type] || 0) + 1; });
    var base = (window.W50_BASE || '') + '/seek/search/?q=' + encodeURIComponent(q);
    var chips = ['<a class="' + (type ? '' : 'on') + '" href="' + base + '">All <small>' + scored.length + '</small></a>'];
    Object.keys(LABEL).forEach(function (t) {
      if (byType[t]) chips.push('<a class="' + (type === t ? 'on' : '') + '" href="' + base + '&type=' + t + '">' + LABEL[t] + ' <small>' + byType[t] + '</small></a>');
    });
    filters.innerHTML = scored.length ? chips.join('') : '';

    var shown = type ? scored.filter(function (x) { return x.e.type === type; }) : scored;
    count.textContent = shown.length
      ? 'About ' + shown.length + ' result' + (shown.length === 1 ? '' : 's')
      : '';
    if (!shown.length) {
      list.innerHTML = '<li class="sk-none"><b>No results for “' + esc(q) + '”.</b><br>Try fewer or different words. Seek does not index removed posts.</li>';
      return;
    }
    list.innerHTML = shown.map(function (x) {
      var e = x.e;
      return '<li class="sk-r">' +
        '<div class="sk-src"><span class="sk-badge sk-' + e.type + '">' + LABEL[e.type] + '</span><span class="sk-url">' + esc(e.fake) + '</span></div>' +
        '<a class="sk-title" href="' + esc(e.url) + '">' + esc(e.title) + '</a>' +
        '<p class="sk-snip">' + (e.date ? '<span class="sk-date">' + fmtDate(e.date) + ' — </span>' : '') + snippet(e) + '</p>' +
        '</li>';
    }).join('');
  }).catch(function () {
    count.textContent = 'Seek is having trouble reaching its index. Try reloading.';
  });
})();
