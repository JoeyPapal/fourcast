/* FourCast app — DOM wiring: routes, storage, fetch. Logic lives in core.js, text + HTML in view.js. */
(function () {
  'use strict';

  var VERSION = '1.1.0';
  var DEFAULT_PLACE = { id: '49.013,12.102', name: 'Regensburg', admin1: 'Bayern', country: '', lat: 49.0134, lon: 12.1016 };
  var LS = { place: 'fc.place', lang: 'fc.lang', recent: 'fc.recent', cache: 'fc.cache' };
  var STALE_MS = 10 * 60 * 1000;   // refresh when the page comes back after this long
  var FETCH_TIMEOUT_MS = 20000;
  var MAX_RECENT = 6;

  /* ---- storage (never let a blocked localStorage break the page) ---- */
  function load(key, fallback) {
    try {
      var s = localStorage.getItem(key);
      return s === null ? fallback : JSON.parse(s);
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full or blocked */ }
  }

  /* ---- state ---- */
  var langPref = load(LS.lang, 'auto');
  if (langPref !== 'de' && langPref !== 'en') langPref = 'auto';
  /* Every open starts on the home place (his call 05.12.2026); another place is a peek for this open only.
     The last pick is still saved (LS.place) and stays in the recent list, it just no longer decides the start. */
  var place = DEFAULT_PLACE;
  var recent = load(LS.recent, []);
  if (!Array.isArray(recent)) recent = [];
  var data = null, fetchedAt = 0, lastError = null, offline = false, loading = false;
  var results = [], navDepth = 0, searchTimer = null, searchSeq = 0;
  var V;

  function effectiveLang() {
    if (langPref === 'de' || langPref === 'en') return langPref;
    var n = (navigator.language || 'en').toLowerCase();
    return n.indexOf('de') === 0 ? 'de' : 'en';
  }
  function applyLang() {
    V = FCView.make(effectiveLang());
    document.documentElement.lang = V.lang;
    $('refreshBtn').setAttribute('aria-label', V.S.refresh);
    $('setBtn').setAttribute('aria-label', V.S.settings);
    $('backBtn').setAttribute('aria-label', V.S.back);
    $('placeBtn').setAttribute('aria-label', V.S.change);
    $('foot').innerHTML = V.footHtml();
  }

  function $(id) { return document.getElementById(id); }

  function placeId(lat, lon) { return Number(lat).toFixed(3) + ',' + Number(lon).toFixed(3); }

  /* ---- cache: the last good answer for the current place ---- */
  function readCache() {
    var c = load(LS.cache, null);
    if (c && c.id === place.id && FC.valid(c.data) && FC.nowIndex(c.data, Date.now()) >= 0) {
      data = c.data;
      fetchedAt = c.t || 0;
    } else {
      data = null;
      fetchedAt = 0;
    }
  }

  /* ---- fetch ---- */
  function refresh() {
    if (loading) return;
    loading = true;
    $('refreshBtn').classList.add('spin');
    var p = place;
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, FETCH_TIMEOUT_MS);
    fetch(FC.buildUrl(p.lat, p.lon), ctl ? { signal: ctl.signal } : undefined)
      .then(function (r) {
        return r.json().then(function (d) {
          if (!r.ok || d.error) throw new Error(d.reason || ('HTTP ' + r.status));
          return d;
        });
      })
      .then(function (d) {
        if (!FC.valid(d)) throw new Error('unexpected answer');
        if (p.id !== place.id) return;          // the place changed while we waited
        data = d;
        fetchedAt = Date.now();
        lastError = null;
        offline = false;
        // Only the home place is kept for the next open: a peek at another city must not evict it.
        if (p.id === DEFAULT_PLACE.id) save(LS.cache, { id: p.id, t: fetchedAt, data: d });
      })
      .catch(function (e) {
        if (p.id !== place.id) return;
        lastError = e && e.message ? e.message : String(e);
        offline = true;
      })
      .then(function () {
        clearTimeout(timer);
        loading = false;
        $('refreshBtn').classList.remove('spin');
        if (p.id !== place.id) { refresh(); return; }
        var r = currentRoute();
        if (r.name === 'main' || r.name === 'day') route();   // never repaint the picker under a typing thumb
      });
  }

  /* ---- routes: '' main · #d/N a day · #place · #settings ---- */
  function currentRoute() {
    var h = location.hash || '';
    if (h.indexOf('#d/') === 0) return { name: 'day', di: parseInt(h.slice(3), 10) };
    if (h === '#place') return { name: 'place' };
    if (h === '#settings') return { name: 'settings' };
    return { name: 'main' };
  }
  function go(hash) {
    navDepth++;
    location.hash = hash;
  }
  function back() {
    if (navDepth > 0) { navDepth--; history.back(); }
    else if (location.hash) { history.replaceState(null, '', location.pathname + location.search); route(); }
  }
  function showSheet(title, html) {
    $('sheetTitle').textContent = title;
    $('sheetBody').innerHTML = html;
    $('sheet').hidden = false;
    $('main').hidden = true;
    $('top').hidden = true;
    window.scrollTo(0, 0);
  }
  function showMain(html) {
    $('sheet').hidden = true;
    $('main').hidden = false;
    $('top').hidden = false;
    $('main').innerHTML = html;
  }
  function route() {
    var r = currentRoute();
    var l = V.placeLabel(place);
    $('placeName').textContent = l.name;
    document.title = 'FourCast · ' + l.name;

    if (r.name === 'place') {
      showSheet(V.S.placeTitle, V.placeHtml(recentList()));
      results = [];
      var q = $('q');
      if (q) { try { q.focus(); } catch (e) { /* fine */ } }
      return;
    }
    if (r.name === 'settings') {
      showSheet(V.S.settings, V.settingsHtml(langPref, VERSION));
      return;
    }
    if (!data) {
      showMain(lastError ? V.errorHtml(lastError) : V.loadingHtml());
      return;
    }
    var now = Date.now();
    if (r.name === 'day' && r.di >= 0 && r.di < data.daily.time.length) {
      showSheet(V.dayTitle(data, r.di, now), V.dayHtml(data, r.di, now));
      return;
    }
    var deviceOffset = -new Date().getTimezoneOffset() * 60;
    showMain(V.mainHtml(data, now, {
      fetchedAt: fetchedAt,
      offline: offline,
      showLocalTime: (data.utc_offset_seconds || 0) !== deviceOffset
    }));
  }

  /* ---- places ---- */
  function recentList() {
    var list = recent.filter(function (p) { return p && p.id !== DEFAULT_PLACE.id; }).slice(0, MAX_RECENT);
    list.push(DEFAULT_PLACE);
    return list;
  }
  function setPlace(p) {
    place = p;
    save(LS.place, p);
    recent = [p].concat(recent.filter(function (x) { return x && x.id !== p.id && !(p.geo && x.geo); })).slice(0, MAX_RECENT);
    save(LS.recent, recent);
    lastError = null;
    offline = false;
    readCache();
    if (currentRoute().name !== 'main') back(); else route();
    refresh();
  }
  function runSearch(text) {
    var list = $('results');
    if (!list) return;
    text = text.trim();
    if (text.length < 2) { list.innerHTML = ''; results = []; return; }
    var seq = ++searchSeq;
    list.innerHTML = '<li class="hint dim">' + V.esc(V.S.searching) + '</li>';
    fetch(FC.geoUrl(text, V.lang))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (seq !== searchSeq || !$('results')) return;
        results = (d.results || []).map(function (g) {
          return { id: placeId(g.latitude, g.longitude), name: g.name, admin1: g.admin1 || '', country: g.country || '', lat: g.latitude, lon: g.longitude };
        });
        $('results').innerHTML = V.resultsHtml(results);
      })
      .catch(function () {
        if (seq !== searchSeq || !$('results')) return;
        results = [];
        $('results').innerHTML = '<li class="hint dim">' + V.esc(V.S.errHint) + '</li>';
      });
  }
  function useGeo() {
    var msg = $('geoMsg');
    function say(t) { if (msg) msg.textContent = t; }
    if (!navigator.geolocation) { say(V.S.geoNone); return; }
    say(V.S.geoAsk);
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lon = pos.coords.longitude;
      // rounded to ~100 m: enough for a forecast, and the exact position is never stored
      setPlace({ id: 'geo:' + placeId(lat, lon), geo: true, name: '', admin1: '', country: '', lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 });
    }, function (err) {
      say(err && err.code === 1 ? V.S.geoDenied : V.S.geoFail);
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 });
  }

  /* ---- events ---- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'place') go('#place');
    else if (act === 'settings') go('#settings');
    else if (act === 'back') back();
    else if (act === 'refresh') { lastError = null; if (!data) route(); refresh(); }
    else if (act === 'geo') useGeo();
    else if (act === 'result') { var p = results[parseInt(el.getAttribute('data-i'), 10)]; if (p) setPlace(p); }
    else if (act === 'recent') { var q = recentList()[parseInt(el.getAttribute('data-i'), 10)]; if (q) setPlace(q); }
    else if (act === 'lang') {
      langPref = el.getAttribute('data-v');
      save(LS.lang, langPref);
      applyLang();
      route();
    }
    else if (act === 'reload') location.reload();
    else if (act === 'hour') {
      var box = el.nextElementSibling;
      if (box) {
        box.hidden = !box.hidden;
        el.setAttribute('aria-expanded', String(!box.hidden));
      }
    }
  });
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest ? ev.target.closest('a.day') : null;
    if (a) navDepth++;   // an in-app step, so "back" may use history
  });
  document.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'q') {
      var text = ev.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { runSearch(text); }, 350);
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'q') {
      clearTimeout(searchTimer);
      runSearch(ev.target.value);
      ev.target.blur();
    } else if (ev.key === 'Escape' && currentRoute().name !== 'main') {
      back();
    }
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', function () { if (navDepth > 0 && !location.hash) navDepth = 0; });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - fetchedAt > STALE_MS) refresh();
    else if (currentRoute().name === 'main') route();   // the "now" hour may have moved on
  });
  window.addEventListener('online', function () { refresh(); });

  /* ---- start ---- */
  applyLang();
  readCache();
  route();
  refresh();

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* the page works without it */ });
    });
  }
})();
