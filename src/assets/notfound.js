// In-world 404: show the address that was asked for and offer a Seek search.
(function () {
  'use strict';
  var u = new URLSearchParams(location.search).get('u');
  if (!u) return;
  document.getElementById('nf-url').textContent = u;
  document.getElementById('w50-url').value = u;
  var words = u.replace(/^[^/]+\/?/, '').replace(/[\/_\-.@?=&#]+/g, ' ').trim() || u;
  var a = document.getElementById('nf-search');
  a.href = (window.W50_BASE || '') + '/seek/search/?q=' + encodeURIComponent(words);
  a.textContent = 'Search Seek for “' + words + '”';
})();
