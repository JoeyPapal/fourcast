/* FourCast view — text (EN/DE) and HTML string builders. No DOM access, so node can test it.
   Browser: global FCView (needs FC from core.js). Node: module.exports. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.FCView = factory(root.FC);
})(typeof self !== 'undefined' ? self : this, function (FC) {
  'use strict';

  var STR = {
    en: {
      today: 'Today', tomorrow: 'Tomorrow', now: 'Now',
      updated: 'updated', localTime: 'local time there', offline: 'No connection — showing the forecast from',
      loading: 'Loading the four models …', retry: 'Try again',
      errTitle: 'Could not load the forecast', errHint: 'Check the connection and try again.',
      agree4: 'all four models agree', agreeN: 'the {n} models with data agree', agree1: 'only {m} reaches this far',
      split: 'split', noData: 'no data this far out', reaches: '{n} of 4 models',
      kind: { dry: 'dry', wet: 'rain', snow: 'snow' },
      loneSays: '{m} says {a}, the others {b}',
      temps: 'highs from {lo}° ({lm}) to {hi}° ({hm})',
      tempsHour: 'temperature from {lo}° ({lm}) to {hi}° ({hm})',
      amounts: 'amounts from {lo} mm ({lm}) to {hi} mm ({hm})',
      oDry: 'Dry for the next {h} hours', oFrom: { wet: 'Rain from about {t}', snow: 'Snow from about {t}' },
      oUntil: { wet: 'Rain until about {t}', snow: 'Snow until about {t}' },
      oAll: { wet: 'Rain through the next {h} hours', snow: 'Snow through the next {h} hours' },
      oLone: { wet: 'Probably dry — only {m} sees rain around {t}', snow: 'Probably dry — only {m} sees snow around {t}' },
      cat: { clear: 'Clear', mainly: 'Mostly clear', partly: 'Partly cloudy', overcast: 'Overcast', fog: 'Fog',
        drizzle: 'Drizzle', showers: 'Showers', rain: 'Rain', snow: 'Snow', thunder: 'Thunderstorm' },
      freezing: 'freezing', gusts: 'gusts',
      hoursSplit: 'they agree on the day as a whole, but split in {n} of the {m} hours below (first at {t}): {why}',
      iceDay: 'Freezing rain possible {when}: {m} has rain at 0° or below',
      iceHour: '{m}: rain at 0° or below — freezing rain possible',
      around: 'around {a}', between: 'between {a} and {b}',
      units: '°C · 💧 mm of rain · ❄️ cm of snow · km/h',
      models: 'The four models', hours: 'Hour by hour', model: 'Model', sky: 'Sky', min: 'Min', max: 'Max', rain: 'Rain / Snow', gust: 'Gusts',
      tapHour: 'Tap an hour to see what each model says.',
      placeTitle: 'Place', search: 'Search a city or town', whereIAm: 'Where I am', myLocation: 'My location',
      recent: 'Recent places', noResults: 'Nothing found', searching: 'Searching …',
      geoAsk: 'Asking the phone for its position …', geoDenied: 'The position was not released. Allow location for this page, or search by name.',
      geoFail: 'The position could not be determined. Search by name instead.', geoNone: 'This browser offers no position.',
      settings: 'Settings', language: 'Language', auto: 'Phone setting',
      aboutTitle: 'How to read it',
      about1: 'FourCast asks four independent weather models and shows what they agree on: the middle value of the four, and the sky most of them see.',
      about2: 'The ⚠️ mark means they disagree — one sees rain where the others stay dry, rain against snow, daily highs 4° or more apart, or very different rain totals. Tap the day to see which model is the odd one out.',
      about3: 'Météo-France only reaches about four to five days ahead; after that three models vote. Rain chance (%) is not published by every model.',
      about4: '💧 is rain in millimetres, ❄️ is snow in centimetres. Both on one line means both are expected; when the models only disagree on which, the line shows what most of them see and the ⚠️ marks the dissent. The 🧊 mark means at least one model has rain falling at 0° or below: freezing rain, black ice.',
      credit: 'Weather data by', version: 'Version', reload: 'Reload the app', back: 'Back', refresh: 'Refresh', change: 'Change place'
    },
    de: {
      today: 'Heute', tomorrow: 'Morgen', now: 'Jetzt',
      updated: 'aktualisiert', localTime: 'Ortszeit dort', offline: 'Keine Verbindung — Vorhersage von',
      loading: 'Die vier Modelle werden geladen …', retry: 'Noch einmal',
      errTitle: 'Die Vorhersage konnte nicht geladen werden', errHint: 'Verbindung prüfen und noch einmal versuchen.',
      agree4: 'alle vier Modelle sind sich einig', agreeN: 'die {n} Modelle mit Daten sind sich einig', agree1: 'nur {m} reicht so weit',
      split: 'uneinig', noData: 'reicht nicht so weit', reaches: '{n} von 4 Modellen',
      kind: { dry: 'trocken', wet: 'Regen', snow: 'Schnee' },
      loneSays: '{m} sagt {a}, die anderen {b}',
      temps: 'Höchstwerte von {lo}° ({lm}) bis {hi}° ({hm})',
      tempsHour: 'Temperatur von {lo}° ({lm}) bis {hi}° ({hm})',
      amounts: 'Mengen von {lo} mm ({lm}) bis {hi} mm ({hm})',
      oDry: 'Trocken in den nächsten {h} Stunden', oFrom: { wet: 'Regen ab etwa {t}', snow: 'Schnee ab etwa {t}' },
      oUntil: { wet: 'Regen bis etwa {t}', snow: 'Schnee bis etwa {t}' },
      oAll: { wet: 'Regen in den nächsten {h} Stunden', snow: 'Schnee in den nächsten {h} Stunden' },
      oLone: { wet: 'Wahrscheinlich trocken — nur {m} sieht Regen gegen {t}', snow: 'Wahrscheinlich trocken — nur {m} sieht Schnee gegen {t}' },
      cat: { clear: 'Klar', mainly: 'Meist klar', partly: 'Teils bewölkt', overcast: 'Bedeckt', fog: 'Nebel',
        drizzle: 'Nieselregen', showers: 'Schauer', rain: 'Regen', snow: 'Schnee', thunder: 'Gewitter' },
      freezing: 'gefrierend', gusts: 'Böen',
      hoursSplit: 'im Ganzen einig, aber uneinig in {n} von {m} Stunden unten (zuerst um {t}): {why}',
      iceDay: 'Gefrierender Regen möglich {when}: {m} hat Regen bei 0° oder darunter',
      iceHour: '{m}: Regen bei 0° oder darunter — gefrierender Regen möglich',
      around: 'gegen {a}', between: 'zwischen {a} und {b}',
      units: '°C · 💧 mm Regen · ❄️ cm Schnee · km/h',
      models: 'Die vier Modelle', hours: 'Stunde für Stunde', model: 'Modell', sky: 'Himmel', min: 'Min', max: 'Max', rain: 'Regen / Schnee', gust: 'Böen',
      tapHour: 'Eine Stunde antippen: was jedes Modell sagt.',
      placeTitle: 'Ort', search: 'Stadt oder Ort suchen', whereIAm: 'Wo ich bin', myLocation: 'Mein Standort',
      recent: 'Letzte Orte', noResults: 'Nichts gefunden', searching: 'Suche …',
      geoAsk: 'Das Handy wird nach dem Standort gefragt …', geoDenied: 'Der Standort wurde nicht freigegeben. Standort für diese Seite erlauben oder nach dem Namen suchen.',
      geoFail: 'Der Standort konnte nicht bestimmt werden. Bitte nach dem Namen suchen.', geoNone: 'Dieser Browser gibt keinen Standort her.',
      settings: 'Einstellungen', language: 'Sprache', auto: 'Wie das Handy',
      aboutTitle: 'So liest man es',
      about1: 'FourCast fragt vier unabhängige Wettermodelle und zeigt, worin sie sich einig sind: den mittleren Wert der vier und den Himmel, den die meisten sehen.',
      about2: 'Das ⚠️ heißt: sie sind sich uneinig — eines sieht Regen, wo die anderen trocken bleiben, Regen gegen Schnee, Höchstwerte 4° oder mehr auseinander oder sehr verschiedene Regenmengen. Den Tag antippen zeigt, welches Modell aus der Reihe tanzt.',
      about3: 'Météo-France reicht nur etwa vier bis fünf Tage weit; danach stimmen drei Modelle ab. Die Regenwahrscheinlichkeit (%) gibt nicht jedes Modell an.',
      about4: '💧 ist Regen in Millimetern, ❄️ ist Schnee in Zentimetern. Beides in einer Zeile heißt: beides wird erwartet; sind sich die Modelle nur uneinig, was fällt, zeigt die Zeile, was die meisten sehen, und das ⚠️ markiert den Widerspruch. Das 🧊 heißt: mindestens ein Modell hat Regen bei 0° oder darunter — gefrierender Regen, Glatteis.',
      credit: 'Wetterdaten von', version: 'Version', reload: 'App neu laden', back: 'Zurück', refresh: 'Aktualisieren', change: 'Ort ändern'
    }
  };

  function make(lang) {
    lang = lang === 'de' ? 'de' : 'en';
    var S = STR[lang];
    var locale = lang === 'de' ? 'de-DE' : 'en-GB';

    function esc(s) {
      return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function fill(tpl, o) {
      return tpl.replace(/\{(\w+)\}/g, function (_, k) { return o[k] === undefined ? '' : o[k]; });
    }
    function int(v) {
      if (!FC.has(v)) return '–';
      var r = Math.round(v);
      return String(r === 0 ? 0 : r).replace('-', '−');
    }
    function deg(v) { return FC.has(v) ? int(v) + '°' : '–'; }
    function mm(v) {
      if (!FC.has(v)) return '–';
      if (v < 0.05) return '0';
      return v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    }
    // "2026-12-05T21:00" -> "21:00" (list) or "21:00" / "21 Uhr" (inside a sentence)
    function clock(iso, sentence) {
      var hh = iso.slice(11, 13);
      if (sentence && lang === 'de') return String(parseInt(hh, 10)) + ' Uhr';
      return hh + ':00';
    }
    function dateObj(dateStr) { return new Date(dateStr + 'T12:00:00Z'); }
    function dayName(dateStr, rel) {
      if (rel === 0) return S.today;
      if (rel === 1) return S.tomorrow;
      return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(dateObj(dateStr));
    }
    // "Sat 5 Dec" / "Sa., 5. Dez." for today + tomorrow, "8 Dec" / "8. Dez." after a weekday name.
    // The month is always a word: 05/12 reads as May to an American and as December to a German.
    function dateShort(dateStr, withWeekday) {
      var o = { day: 'numeric', month: 'short', timeZone: 'UTC' };
      if (withWeekday) o.weekday = 'short';
      return new Intl.DateTimeFormat(locale, o).format(dateObj(dateStr));
    }
    function stamp(ms) {
      return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
    }
    function stampDay(ms) {
      return new Intl.DateTimeFormat(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));
    }

    function catLabel(cat, code) {
      if (!cat) return '–';
      var s = S.cat[cat] || cat;
      if (FC.isFreezing(code)) s += ' (' + S.freezing + ')';
      return s;
    }

    /* ---- verdict text ---- */
    function reasonText(r, mode) {
      if (r.type === 'kind') {
        var used = ['dry', 'wet', 'snow'].filter(function (k) { return r.kinds[k].length; });
        if (used.length === 2) {
          var a = used[0], b = used[1];
          if (r.kinds[a].length === 1 && r.kinds[b].length > 1) return fill(S.loneSays, { m: r.kinds[a][0], a: S.kind[a], b: S.kind[b] });
          if (r.kinds[b].length === 1 && r.kinds[a].length > 1) return fill(S.loneSays, { m: r.kinds[b][0], a: S.kind[b], b: S.kind[a] });
        }
        return used.map(function (k) { return r.kinds[k].join(' + ') + ': ' + S.kind[k]; }).join(' · ');
      }
      if (r.type === 'temp') {
        return fill(mode === 'hour' ? S.tempsHour : S.temps, { lo: int(r.lo.v), lm: r.lo.m, hi: int(r.hi.v), hm: r.hi.m });
      }
      if (r.type === 'amount') {
        return fill(S.amounts, { lo: mm(r.lo.v), lm: r.lo.m, hi: mm(r.hi.v), hm: r.hi.m });
      }
      return '';
    }
    function agreeText(v) {
      if (v.n >= 4) return S.agree4;
      if (v.n === 1) {
        var only = v.rows.filter(function (r) { return r.has; })[0];
        return fill(S.agree1, { m: only.model.short });
      }
      return fill(S.agreeN, { n: v.n });
    }
    // hs = FC.hoursSummary of the same day: a day that agrees as a whole never gets a ✅ over hours that split.
    function hoursSplit(v, hs) { return !!(v.n && !v.split && hs && hs.split.length && hs.first); }
    function verdictText(v, hs) {
      if (!v.n) return S.noData;
      if (hoursSplit(v, hs)) {
        return fill(S.hoursSplit, { n: hs.split.length, m: hs.hours, t: clock(hs.split[0], true),
          why: hs.first.reasons.map(function (r) { return reasonText(r, 'hour'); }).join(' · ') });
      }
      if (!v.split) return agreeText(v);
      return S.split + ': ' + v.reasons.map(function (r) { return reasonText(r, v.mode); }).join(' · ');
    }
    function iceText(hs) {
      if (!hs || !hs.ice.length) return '';
      var a = clock(hs.ice[0], true), b = clock(hs.ice[hs.ice.length - 1], true);
      return fill(S.iceDay, { when: fill(hs.ice.length > 1 ? S.between : S.around, { a: a, b: b }), m: hs.iceModels.join(' + ') });
    }
    function verdictHtml(v, prefix, hs) {
      var warn = v.split || hoursSplit(v, hs);
      var cls = warn ? 'verdict split' : 'verdict ok';
      var mark = warn ? '⚠️' : '✅';
      var text = verdictText(v, hs);
      if (!prefix) text = text.charAt(0).toUpperCase() + text.slice(1);
      var ice = iceText(hs);
      return '<p class="' + cls + '"><span class="vmark">' + mark + '</span> ' +
        (prefix ? '<b>' + esc(prefix) + ':</b> ' : '') + esc(text) + '</p>' +
        (ice ? '<p class="verdict ice"><span class="vmark">🧊</span> ' + esc(ice) + '</p>' : '');
    }

    function outlookText(o) {
      if (!o || o.type === 'none') return '';
      if (o.type === 'dry') return fill(S.oDry, { h: o.hours });
      if (o.type === 'from') return fill(S.oFrom[o.kind], { t: clock(o.time, true) });
      if (o.type === 'until') return fill(S.oUntil[o.kind], { t: clock(o.time, true) });
      if (o.type === 'allwet') return fill(S.oAll[o.kind], { h: o.hours });
      if (o.type === 'lone') return fill(S.oLone[o.kind], { m: o.models.join(' + '), t: clock(o.time, true) });
      return '';
    }

    /* ---- pieces ---- */
    function iconHtml(v, isDay, cls) {
      return '<span class="wx ' + (cls || '') + '" aria-hidden="true">' + FC.icon(v.cat, isDay) +
        (v.split ? '<span class="warn">⚠️</span>' : '') + '</span>';
    }
    // What falls, each with its own unit: 💧 mm of RAIN (liquid only), ❄️ cm of SNOW. min = the smallest amount printed.
    // A total with neither part big enough (four models, four opinions) is shown as water.
    function fall(o, min) {
      var parts = [];
      if (FC.has(o.liq) && o.liq >= min) parts.push(['💧', mm(o.liq), 'mm']);
      if (FC.has(o.snow) && o.snow >= min) parts.push(['❄️', mm(o.snow), 'cm']);
      if (!parts.length && FC.has(o.precip) && o.precip >= min) {
        parts.push(o.kind === 'snow' ? ['❄️', mm(Math.max(o.precip * 0.7, 0.05)), 'cm'] : ['💧', mm(o.precip), 'mm']);
      }
      return parts.map(function (p) {
        return '<span class="pr"><span aria-hidden="true">' + p[0] + '</span> ' + p[1] + ' <span class="u">' + p[2] + '</span></span>';
      });
    }
    function precipHtml(v) {
      var parts = fall(v, 0.1);
      if (!parts.length) parts.push('<span class="pr"><span aria-hidden="true">💧</span> 0 <span class="u">mm</span></span>');
      if (FC.has(v.prob)) parts.push('<span class="pr dim">' + int(v.prob) + ' %</span>');
      return parts.join(' ');
    }
    function windHtml(v, withGust) {
      var s = '<span class="pr"><span aria-hidden="true">💨</span> ' + int(v.wind);
      if (withGust && FC.has(v.gust)) s += ' <span class="dim">(' + int(v.gust) + ')</span>';
      return s + ' km/h</span>';
    }

    /* ---- first screen ---- */
    function mainHtml(data, nowMs, meta) {
      meta = meta || {};
      var hi = FC.nowIndex(data, nowMs);
      var html = '';
      var bits = [];
      if (meta.fetchedAt) bits.push(esc(S.updated) + ' ' + esc(stamp(meta.fetchedAt)));
      if (meta.showLocalTime && hi >= 0) {
        var off = (data.utc_offset_seconds || 0) * 1000;
        bits.push(esc(S.localTime) + ' ' + new Date(nowMs + off).toISOString().slice(11, 16));
      }
      if (meta.offline && meta.fetchedAt) {
        html += '<p class="banner">' + esc(S.offline) + ' ' + esc(stampDay(meta.fetchedAt)) + '</p>';
      } else if (bits.length) {
        html += '<p class="status">' + bits.join(' · ') + '</p>';
      }

      var today = hi >= 0 ? FC.dayIndexOf(data, hi) : 0;
      if (today < 0) today = 0;

      if (hi >= 0) {
        var h = FC.hourView(data, hi);
        var d0 = FC.dayView(data, today);
        var hs0 = FC.hoursSummary(data, today, hi);
        var line = outlookText(FC.outlook(data, hi));
        html += '<section class="now" aria-label="' + esc(S.now) + '">' +
          '<div class="now-top">' + iconHtml(h, h.isDay, 'big') +
          '<div class="now-temp">' + deg(h.temp) + '</div></div>' +
          '<div class="now-sub">' + esc(catLabel(h.cat)) + ' · ' + windHtml(h, true) +
          ' · <span class="dim">' + deg(d0.tmax) + ' / ' + deg(d0.tmin) + '</span></div>' +
          (line ? '<div class="now-line">' + esc(line) + '</div>' : '') +
          '</section>';
        html += verdictHtml(d0, S.today, hs0);
      }

      html += '<ul class="days">';
      for (var di = today; di < data.daily.time.length; di++) {
        var v = FC.dayView(data, di);
        var rel = di - today;
        if (!v.n) continue;
        var icy = FC.hoursSummary(data, di, rel === 0 ? hi : -1).ice.length > 0;
        html += '<li><a class="day" href="#d/' + di + '">' +
          iconHtml(v, true, 'mid') +
          '<span class="day-mid"><span class="day-name">' + esc(dayName(v.date, rel)) +
          ' <span class="dim">' + esc(dateShort(v.date, rel <= 1)) + '</span>' +
          (v.n < v.total ? ' <span class="tag">' + v.n + '/' + v.total + '</span>' : '') +
          '</span><span class="day-sub">' + precipHtml(v) + (icy ? ' <span class="pr" aria-hidden="true">🧊</span>' : '') +
          ' ' + windHtml(v, true) + '</span></span>' +
          '<span class="day-temp"><b>' + deg(v.tmax) + '</b><span class="dim">' + deg(v.tmin) + '</span></span>' +
          '<span class="chev" aria-hidden="true">›</span>' +
          '</a></li>';
      }
      html += '</ul>';
      return html;
    }

    /* ---- one tap deeper ---- */
    function modelsTableHtml(v) {
      var html = '<table class="models"><thead><tr><th>' + esc(S.model) + '</th><th>' + esc(S.sky) + '</th><th>' +
        esc(S.min) + '</th><th>' + esc(S.max) + '</th><th>' + esc(S.rain) + '</th><th>' + esc(S.gust) + '</th></tr></thead><tbody>';
      v.rows.forEach(function (r) {
        if (!r.has) {
          html += '<tr class="gone"><th scope="row">' + esc(r.model.name) + '</th><td colspan="5">' + esc(S.noData) + '</td></tr>';
          return;
        }
        html += '<tr><th scope="row">' + esc(r.model.name) + '</th>' +
          '<td class="sky"><span aria-hidden="true">' + FC.icon(shown(r), true) + '</span> <span class="skyl">' + esc(r.over ? S.cat.rain : catLabel(r.cat, r.code)) + '</span></td>' +
          '<td>' + deg(r.tmin) + '</td><td><b>' + deg(r.tmax) + '</b></td>' +
          '<td class="fall">' + (fall(r, 0.1).join('<br>') || '0') + '</td>' +
          '<td>' + int(r.gust) + '</td></tr>';
      });
      return html + '</tbody></table><p class="units dim">' + esc(S.units) + '</p>';
    }
    // The sky a model's row shows: its own code, unless its amounts said "that is rain, not snow".
    function shown(r) { return r.over ? r.eff : r.cat; }

    function hourRowHtml(h) {
      var html = '<li><button class="hour" type="button" data-act="hour" aria-expanded="false">' +
        '<span class="h-time">' + esc(clock(h.time)) + '</span>' +
        iconHtml(h, h.isDay, 'small') +
        '<span class="h-temp">' + deg(h.temp) + '</span>' +
        '<span class="h-rain">' + (fall(h, 0.05).join(' ') || '<span class="dim">–</span>') +
        (h.ice.length ? ' <span aria-hidden="true">🧊</span>' : '') +
        (FC.has(h.prob) && h.prob >= 10 ? ' <span class="dim">' + int(h.prob) + '%</span>' : '') + '</span>' +
        '<span class="h-wind">💨 ' + int(h.wind) + '</span>' +
        '</button><div class="hour-models" hidden>';
      h.rows.forEach(function (r) {
        html += '<div class="hm"><span class="hm-name">' + esc(r.model.short) + '</span>';
        if (!r.has) html += '<span class="dim">' + esc(S.noData) + '</span>';
        else html += '<span aria-hidden="true">' + FC.icon(shown(r), h.isDay) + '</span><span>' + deg(r.temp) + '</span><span>' +
          (fall(r, 0.05).join(' ') || '<span class="dim">–</span>') + (r.ice ? ' 🧊' : '') +
          '</span><span class="dim">' + int(r.wind) + ' km/h</span>';
        html += '</div>';
      });
      if (h.split) html += '<div class="hm-why">⚠️ ' + esc(h.reasons.map(function (r) { return reasonText(r, 'hour'); }).join(' · ')) + '</div>';
      if (h.ice.length) html += '<div class="hm-why">🧊 ' + esc(fill(S.iceHour, { m: h.ice.join(' + ') })) + '</div>';
      return html + '</div></li>';
    }

    function dayHtml(data, di, nowMs) {
      if (di < 0 || di >= data.daily.time.length) return '';
      var v = FC.dayView(data, di);
      var hi = FC.nowIndex(data, nowMs);
      var html = '<section class="day-head">' + iconHtml(v, true, 'big') +
        '<div class="day-head-t"><b>' + deg(v.tmax) + '</b> <span class="dim">/ ' + deg(v.tmin) + '</span></div>' +
        '<div class="now-sub">' + esc(catLabel(v.cat)) + ' · ' + precipHtml(v) + ' · ' + windHtml(v, true) + '</div></section>';
      var rel = di - (hi >= 0 ? FC.dayIndexOf(data, hi) : 0);
      html += verdictHtml(v, null, FC.hoursSummary(data, di, rel === 0 ? hi : -1));
      html += '<h3>' + esc(S.models) + '</h3>' + modelsTableHtml(v);
      var hours = FC.hoursOfDay(data, di).filter(function (i) { return hi < 0 || i >= hi; });
      if (hours.length) {
        html += '<h3>' + esc(S.hours) + '</h3><p class="hint dim">' + esc(S.tapHour) + '</p><ul class="hours">';
        hours.forEach(function (i) {
          var h = FC.hourView(data, i);
          if (h.n) html += hourRowHtml(h);
        });
        html += '</ul>';
      }
      return html;
    }

    function dayTitle(data, di, nowMs) {
      var hi = FC.nowIndex(data, nowMs);
      var today = hi >= 0 ? FC.dayIndexOf(data, hi) : 0;
      var date = data.daily.time[di];
      var rel = di - today;
      var long = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dateObj(date));
      return rel === 0 ? S.today + ' · ' + long : rel === 1 ? S.tomorrow + ' · ' + long : long;
    }

    /* ---- sheets ---- */
    function placeLabel(p) {
      var name = p.geo ? S.myLocation : p.name;
      var sub = [p.admin1, p.country].filter(Boolean).join(', ');
      return { name: name, sub: p.geo ? (Number(p.lat).toFixed(2) + ', ' + Number(p.lon).toFixed(2)) : sub };
    }
    function placeItemHtml(p, act, idx) {
      var l = placeLabel(p);
      return '<li><button type="button" class="place" data-act="' + act + '" data-i="' + idx + '">' +
        '<span class="place-n">' + (p.geo ? '📍 ' : '') + esc(l.name) + '</span>' +
        (l.sub ? '<span class="place-s dim">' + esc(l.sub) + '</span>' : '') + '</button></li>';
    }
    function placeHtml(recent) {
      var html = '<input id="q" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="' + esc(S.search) + '" aria-label="' + esc(S.search) + '">' +
        '<button type="button" class="wide" data-act="geo">📍 ' + esc(S.whereIAm) + '</button>' +
        '<p id="geoMsg" class="hint dim" role="status"></p>' +
        '<ul id="results" class="places"></ul>';
      if (recent && recent.length) {
        html += '<h3>' + esc(S.recent) + '</h3><ul class="places">';
        recent.forEach(function (p, i) { html += placeItemHtml(p, 'recent', i); });
        html += '</ul>';
      }
      return html;
    }
    function resultsHtml(list) {
      if (!list.length) return '<li class="hint dim">' + esc(S.noResults) + '</li>';
      return list.map(function (p, i) { return placeItemHtml(p, 'result', i); }).join('');
    }
    function settingsHtml(pref, version) {
      function opt(val, label) {
        return '<button type="button" class="seg' + (pref === val ? ' on' : '') + '" data-act="lang" data-v="' + val + '" aria-pressed="' + (pref === val) + '">' + esc(label) + '</button>';
      }
      return '<h3>' + esc(S.language) + '</h3><div class="segs">' + opt('auto', S.auto) + opt('de', 'Deutsch') + opt('en', 'English') + '</div>' +
        '<h3>' + esc(S.aboutTitle) + '</h3><p>' + esc(S.about1) + '</p><p>' + esc(S.about2) + '</p><p>' + esc(S.about4) + '</p><p>' + esc(S.about3) + '</p>' +
        '<h3>' + esc(S.models) + '</h3><ul class="plain">' +
        '<li><b>DWD ICON</b> — Deutscher Wetterdienst</li><li><b>ECMWF</b> — European Centre, IFS</li>' +
        '<li><b>GFS</b> — NOAA, USA</li><li><b>Météo-France</b> — ARPEGE / AROME</li></ul>' +
        '<p class="dim">' + esc(S.credit) + ' <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)</p>' +
        '<button type="button" class="wide" data-act="reload">' + esc(S.reload) + '</button>' +
        '<p class="dim center">FourCast · ' + esc(S.version) + ' ' + esc(version) + '</p>';
    }
    function loadingHtml() { return '<p class="status center">' + esc(S.loading) + '</p>'; }
    function errorHtml(msg) {
      return '<section class="err"><p><b>' + esc(S.errTitle) + '</b></p><p class="dim">' + esc(S.errHint) + '</p>' +
        (msg ? '<p class="dim small">' + esc(msg) + '</p>' : '') +
        '<button type="button" class="wide" data-act="refresh">' + esc(S.retry) + '</button></section>';
    }
    function footHtml() {
      return esc(S.credit) + ' <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> · DWD ICON · ECMWF · GFS · Météo-France';
    }

    return {
      lang: lang, S: S, esc: esc, deg: deg, mm: mm, clock: clock,
      verdictText: verdictText, reasonText: reasonText, outlookText: outlookText, catLabel: catLabel,
      placeLabel: placeLabel, mainHtml: mainHtml, dayHtml: dayHtml, dayTitle: dayTitle,
      placeHtml: placeHtml, resultsHtml: resultsHtml, settingsHtml: settingsHtml,
      loadingHtml: loadingHtml, errorHtml: errorHtml, footHtml: footHtml
    };
  }

  return { make: make, STR: STR };
});
