// Web 2050 browser shell: address bar, history buttons, tabs, in-world clock.
(function () {
  'use strict';
  var ROUTES = window.W50_ROUTES || {};
  var DOMAINS = window.W50_DOMAINS || [];
  var B = window.W50_BASE || '';   // site prefix, e.g. "/web_2050" on GitHub Pages
  var body = document.body;
  var $ = function (id) { return document.getElementById(id); };

  // ---- Address bar ------------------------------------------------------
  var fake = body.getAttribute('data-fake-url') || '';
  if (body.hasAttribute('data-keep-query') && location.search) fake += location.search;
  var input = $('w50-url');
  try { input.value = decodeURIComponent(fake.replace(/\+/g, ' ')); } catch (e) { input.value = fake; }
  input.addEventListener('focus', function () { input.select(); });

  function normalise(raw) {
    return raw.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^www\./i, '');
  }

  // Exposed for the 404 page and anything else that needs it.
  window.W50_resolve = function (raw) {
    var s = normalise(raw);
    if (!s) return null;
    var q = '';
    var qi = s.search(/[?#]/);
    if (qi >= 0) { q = s.slice(qi); s = s.slice(0, qi); }
    var p = s.replace(/\/+$/, '').toLowerCase();
    try { p = decodeURIComponent(p); } catch (e) { /* keep as typed */ }
    if (ROUTES[p]) return ROUTES[p] + q;
    var domain = p.split('/')[0];
    if (DOMAINS.indexOf(domain) >= 0) return B + '/404.html?u=' + encodeURIComponent(s + q);
    // Looks like an address on some other (non-existent) site?
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/.test(p) && !/\s/.test(raw.trim())) return B + '/404.html?u=' + encodeURIComponent(s + q);
    return B + '/seek/search/?q=' + encodeURIComponent(raw.trim());
  };

  $('w50-address').addEventListener('submit', function (e) {
    e.preventDefault();
    var dest = window.W50_resolve(input.value);
    if (dest) location.href = dest;
  });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); input.focus(); }
  });

  $('w50-back').addEventListener('click', function () { history.back(); });
  $('w50-fwd').addEventListener('click', function () { history.forward(); });
  $('w50-reload').addEventListener('click', function () { location.reload(); });

  // ---- Clock: in-world date, real time of day ------------------------------
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var m = (body.getAttribute('data-world-now') || '2050-03-14').match(/(\d{4})-(\d{2})-(\d{2})/);
  var world = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  function tick() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, '0');
    var mm = String(now.getMinutes()).padStart(2, '0');
    $('w50-clock').textContent = DAYS[world.getUTCDay()] + ' ' + world.getUTCDate() + ' ' +
      MONTHS[world.getUTCMonth()] + ' ' + world.getUTCFullYear() + '  ' + hh + ':' + mm;
  }
  tick();
  setInterval(tick, 15000);

  // ---- Tabs (kept in sessionStorage) -------------------------------------
  var store = window.sessionStorage;
  var tabs, active;
  try { tabs = JSON.parse(store.getItem('w50.tabs') || '[]'); } catch (e) { tabs = []; }
  active = store.getItem('w50.active');
  var here = {
    url: location.pathname + location.search + location.hash,
    title: document.title,
    icon: body.getAttribute('data-icon') || ''
  };
  var cur = null;
  for (var i = 0; i < tabs.length; i++) if (tabs[i].id === active) cur = tabs[i];
  if (store.getItem('w50.newtab') || !cur) {
    cur = { id: 't' + Date.now().toString(36) };
    tabs.push(cur);
    store.removeItem('w50.newtab');
  }
  cur.url = here.url; cur.title = here.title; cur.icon = here.icon;
  active = cur.id;
  function save() {
    store.setItem('w50.tabs', JSON.stringify(tabs));
    store.setItem('w50.active', active);
  }
  save();

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function renderTabs() {
    var strip = $('w50-tabs');
    strip.innerHTML = '';
    tabs.forEach(function (t) {
      var a = el('a', 'w50-tab' + (t.id === active ? ' is-active' : ''));
      a.href = t.url;
      a.title = t.title;
      var img = el('img'); img.src = t.icon; img.alt = '';
      a.appendChild(img);
      a.appendChild(el('span', '', t.title));
      var x = el('button', 'w50-tab-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'Close tab');
      x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); closeTab(t.id); });
      a.appendChild(x);
      a.addEventListener('click', function (e) {
        if (t.id === active) { e.preventDefault(); return; }
        active = t.id; save();
      });
      strip.appendChild(a);
    });
    var plus = el('a', 'w50-newtab', '+');
    plus.href = B + '/';
    plus.title = 'New tab';
    plus.addEventListener('click', function () { store.setItem('w50.newtab', '1'); });
    strip.appendChild(plus);
  }

  function closeTab(id) {
    var idx = -1;
    for (var j = 0; j < tabs.length; j++) if (tabs[j].id === id) idx = j;
    if (idx < 0) return;
    tabs.splice(idx, 1);
    if (id !== active) { save(); renderTabs(); return; }
    if (!tabs.length) { save(); store.setItem('w50.newtab', '1'); location.href = B + '/'; return; }
    var next = tabs[Math.min(idx, tabs.length - 1)];
    active = next.id; save();
    location.href = next.url;
  }

  renderTabs();

  // Pages that change their title after load (Seek results) call this.
  window.W50_retitle = function (title) {
    document.title = title;
    cur.title = title;
    save();
    renderTabs();
  };
})();
