/* FourCast core — the four-model consensus logic. Pure functions, no DOM.
   Browser: global FC. Node: module.exports (the tests use this). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MODELS = [
    { id: 'icon_seamless', name: 'DWD ICON', short: 'ICON' },
    { id: 'ecmwf_ifs025', name: 'ECMWF', short: 'ECMWF' },
    { id: 'gfs_seamless', name: 'GFS', short: 'GFS' },
    { id: 'meteofrance_seamless', name: 'Météo-France', short: 'Météo-France' }
  ];

  /* ---- every threshold lives here ---- */
  var T = {
    FORECAST_DAYS: 7,
    OUTLOOK_HOURS: 12,
    DAY: {
      WET_MIN: 0.2,      // mm/day: a wet weather code only counts as "wet" from here
      WET_SURE: 1.0,     // mm/day: wet whatever the code says
      DRYWET_MIN: 2.0,   // mm/day: "one says rain, another dry" only splits when the wettest model has this much
      MIX_MIN: 1.0,      // mm/day: "rain vs snow" only splits when the wettest model has this much
      TEMP_SPREAD: 4,    // °C between the lowest and highest daily max -> split
      AMT_HI: 2.0,       // mm: one model at or above this ...
      AMT_LO: 0.2,       // mm: ... while another is below this -> split
      AMT_SPREAD: 5.0,   // mm between lowest and highest total ...
      AMT_RATIO: 0.5     // ... and the lowest is at most this share of the highest -> split
    },
    HOUR: {
      WET_MIN: 0.1,      // mm/h
      WET_SURE: 0.5,     // mm/h
      DRYWET_MIN: 0.5,   // mm/h: dry-vs-wet only splits an hour when the wettest model has this much
      MIX_MIN: 0.3,      // mm/h: rain-vs-snow only splits an hour when the wettest model has this much
      TEMP_SPREAD: 5,    // °C between models in one hour -> split
      ICE_TEMP: 0,       // °C: rain falling at or below this ...
      ICE_MIN: 0.1       // mm/h of liquid: ... from this much on = freezing rain possible
    }
  };

  var HOURLY = ['temperature_2m', 'precipitation', 'precipitation_probability', 'snowfall', 'rain', 'showers',
    'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'is_day'];
  var DAILY = ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'snowfall_sum', 'rain_sum', 'showers_sum',
    'precipitation_probability_max', 'wind_speed_10m_max', 'wind_gusts_10m_max', 'weather_code',
    'sunrise', 'sunset'];

  function buildUrl(lat, lon) {
    return 'https://api.open-meteo.com/v1/forecast' +
      '?latitude=' + encodeURIComponent(lat) + '&longitude=' + encodeURIComponent(lon) +
      '&hourly=' + HOURLY.join(',') +
      '&daily=' + DAILY.join(',') +
      '&models=' + MODELS.map(function (m) { return m.id; }).join(',') +
      '&timezone=auto&forecast_days=' + T.FORECAST_DAYS;
  }

  function geoUrl(name, lang) {
    return 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(name) +
      '&count=8&format=json&language=' + (lang === 'de' ? 'de' : 'en');
  }

  /* ---- weather-code categories ---- */
  var CATS = ['clear', 'mainly', 'partly', 'overcast', 'fog', 'drizzle', 'showers', 'rain', 'snow', 'thunder'];
  var RANK = {};
  CATS.forEach(function (c, i) { RANK[c] = i; });
  var GROUP = { clear: 'dry', mainly: 'dry', partly: 'dry', overcast: 'dry', fog: 'dry',
    drizzle: 'liquid', showers: 'liquid', rain: 'liquid', snow: 'snow', thunder: 'thunder' };
  var GROUP_RANK = { dry: 0, liquid: 1, snow: 2, thunder: 3 };
  var FREEZING = { 56: 1, 57: 1, 66: 1, 67: 1 };

  function catOf(code) {
    if (code === null || code === undefined) return null;
    if (code === 0) return 'clear';
    if (code === 1) return 'mainly';
    if (code === 2) return 'partly';
    if (code === 3) return 'overcast';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if (code >= 61 && code <= 67) return 'rain';
    if (code >= 80 && code <= 82) return 'showers';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95 && code <= 99) return 'thunder';
    return null;
  }

  function isFreezing(code) { return !!FREEZING[code]; }

  var ICONS_DAY = { clear: '☀️', mainly: '🌤️', partly: '⛅', overcast: '☁️', fog: '🌫️',
    drizzle: '🌧️', showers: '🌦️', rain: '🌧️', snow: '🌨️', thunder: '⛈️' };
  var ICONS_NIGHT = { clear: '🌙', mainly: '🌙', partly: '☁️', overcast: '☁️', fog: '🌫️',
    drizzle: '🌧️', showers: '🌧️', rain: '🌧️', snow: '🌨️', thunder: '⛈️' };

  function icon(cat, isDay) {
    if (!cat) return '❔';
    return (isDay === false || isDay === 0 ? ICONS_NIGHT : ICONS_DAY)[cat] || '❔';
  }

  /* ---- small helpers ---- */
  function has(v) { return v !== null && v !== undefined && !(typeof v === 'number' && isNaN(v)); }

  function median(values) {
    var a = values.filter(has).slice().sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var mid = Math.floor(a.length / 2);
    return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
  }

  // With several models the API suffixes every key with the model id; with one it does not.
  function pick(block, key, modelId, i) {
    if (!block) return null;
    var arr = block[key + '_' + modelId];
    if (arr === undefined) arr = block[key];
    if (!arr) return null;
    var v = arr[i];
    return has(v) ? v : null;
  }

  function valid(data) {
    return !!(data && data.hourly && data.daily &&
      Array.isArray(data.hourly.time) && Array.isArray(data.daily.time) &&
      data.hourly.time.length && data.daily.time.length);
  }

  // Liquid water in mm: the model's own rain + showers; without them, what is left of the total
  // once the snow is taken out (0.7 cm of snow = 1 mm of water).
  function liquidOf(rain, showers, p, s) {
    if (has(rain) || has(showers)) return (has(rain) ? rain : 0) + (has(showers) ? showers : 0);
    if (!has(p)) return null;
    return Math.max(0, p - (has(s) ? s : 0) / 0.7);
  }

  /* ---- one model, one day / one hour ---- */
  function classify(row, th) {
    // kind: 'dry' | 'wet' | 'snow' — what this model says falls from the sky.
    // eff:  the category used for the icon vote (a wet code with a trace amount votes "overcast").
    // over: true when the amounts overruled a snow code (see below).
    var p = has(row.precip) ? row.precip : 0;
    var s = has(row.snow) ? row.snow : 0;
    var liq = has(row.liq) ? row.liq : 0;
    row.over = false;
    var cat = row.cat;
    var g = cat ? GROUP[cat] : null;
    var wetCode = g === 'liquid' || g === 'snow' || g === 'thunder';
    var wet = (wetCode && p >= th.WET_MIN) || p >= th.WET_SURE;
    if (!wet) {
      row.kind = 'dry';
      row.eff = wetCode ? 'overcast' : cat;
      return row;
    }
    // snowfall is in cm; 0.7 cm of snow = 1 mm of water. "Mostly snow" = more than half of the water.
    var mostlySnow = s > 0 && s >= 0.35 * p;
    // A snow CODE over water that is mostly liquid is rain, whatever the code says: a day's code is
    // its "worst" hour, so one snowy morning used to paint a rainy day white. Needs the snowfall figure.
    row.over = g === 'snow' && has(row.snow) && !mostlySnow && liq >= th.WET_MIN;
    if ((g === 'snow' && !row.over) || (!wetCode && mostlySnow)) {
      row.kind = 'snow';
      row.eff = g === 'snow' ? cat : 'snow';
    } else {
      row.kind = 'wet';
      row.eff = wetCode && !row.over ? cat : 'rain';
    }
    return row;
  }

  function dayRow(data, di, model) {
    var b = data.daily;
    var r = {
      model: model,
      tmax: pick(b, 'temperature_2m_max', model.id, di),
      tmin: pick(b, 'temperature_2m_min', model.id, di),
      precip: pick(b, 'precipitation_sum', model.id, di),
      snow: pick(b, 'snowfall_sum', model.id, di),
      prob: pick(b, 'precipitation_probability_max', model.id, di),
      wind: pick(b, 'wind_speed_10m_max', model.id, di),
      gust: pick(b, 'wind_gusts_10m_max', model.id, di),
      code: pick(b, 'weather_code', model.id, di)
    };
    r.liq = liquidOf(pick(b, 'rain_sum', model.id, di), pick(b, 'showers_sum', model.id, di), r.precip, r.snow);
    r.cat = catOf(r.code);
    r.has = has(r.tmax) || has(r.tmin) || has(r.code);
    r.temp = r.tmax; // the value the temperature-spread rule looks at
    if (r.has) classify(r, T.DAY);
    return r;
  }

  function hourRow(data, hi, model) {
    var b = data.hourly;
    var r = {
      model: model,
      temp: pick(b, 'temperature_2m', model.id, hi),
      precip: pick(b, 'precipitation', model.id, hi),
      snow: pick(b, 'snowfall', model.id, hi),
      prob: pick(b, 'precipitation_probability', model.id, hi),
      wind: pick(b, 'wind_speed_10m', model.id, hi),
      gust: pick(b, 'wind_gusts_10m', model.id, hi),
      code: pick(b, 'weather_code', model.id, hi),
      isDay: pick(b, 'is_day', model.id, hi)
    };
    r.liq = liquidOf(pick(b, 'rain', model.id, hi), pick(b, 'showers', model.id, hi), r.precip, r.snow);
    r.cat = catOf(r.code);
    r.has = has(r.temp) || has(r.code);
    if (r.has) classify(r, T.HOUR);
    // ice: the model's own freezing code, or liquid falling into air at or below 0° — freezing rain possible
    r.ice = r.has && (isFreezing(r.code) ||
      (r.kind !== 'dry' && has(r.temp) && r.temp <= T.HOUR.ICE_TEMP && has(r.liq) && r.liq >= T.HOUR.ICE_MIN));
    return r;
  }

  /* ---- four rows -> one answer ---- */
  function vote(live) {
    // group first (dry / liquid / snow / thunder), then the category inside the winning group;
    // every tie goes to the higher-ranked ("more weather") side.
    var gCount = {}, cCount = {};
    live.forEach(function (r) {
      if (!r.eff) return;
      var g = GROUP[r.eff];
      gCount[g] = (gCount[g] || 0) + 1;
      cCount[r.eff] = (cCount[r.eff] || 0) + 1;
    });
    var bestG = null;
    Object.keys(gCount).forEach(function (g) {
      if (bestG === null || gCount[g] > gCount[bestG] ||
        (gCount[g] === gCount[bestG] && GROUP_RANK[g] > GROUP_RANK[bestG])) bestG = g;
    });
    if (bestG === null) return null;
    var bestC = null;
    Object.keys(cCount).forEach(function (c) {
      if (GROUP[c] !== bestG) return;
      if (bestC === null || cCount[c] > cCount[bestC] ||
        (cCount[c] === cCount[bestC] && RANK[c] > RANK[bestC])) bestC = c;
    });
    return bestC;
  }

  function extremes(live, key) {
    var lo = null, hi = null;
    live.forEach(function (r) {
      if (!has(r[key])) return;
      if (lo === null || r[key] < lo.v) lo = { m: r.model.short, v: r[key] };
      if (hi === null || r[key] > hi.v) hi = { m: r.model.short, v: r[key] };
    });
    return lo === null ? null : { lo: lo, hi: hi };
  }

  function consensus(rows, mode) {
    var th = mode === 'hour' ? T.HOUR : T.DAY;
    var live = rows.filter(function (r) { return r.has; });
    var out = {
      mode: mode, rows: rows, n: live.length, total: rows.length,
      missing: rows.filter(function (r) { return !r.has; }).map(function (r) { return r.model.short; }),
      split: false, reasons: [], cat: null, kind: null
    };
    if (!live.length) return out;

    function med(key) { return median(live.map(function (r) { return r[key]; })); }
    out.temp = med('temp');
    out.tmax = med('tmax');
    out.tmin = med('tmin');
    out.precip = med('precip');
    out.snow = med('snow');
    out.liq = med('liq');
    out.ice = live.filter(function (r) { return r.ice; }).map(function (r) { return r.model.short; });
    out.prob = med('prob');
    out.wind = med('wind');
    out.gust = med('gust');
    if (mode === 'hour') {
      var d = live.map(function (r) { return r.isDay; }).filter(has);
      out.isDay = d.length ? d[0] === 1 : true;
    }
    out.cat = vote(live);
    out.kind = out.cat ? (GROUP[out.cat] === 'dry' ? 'dry' : GROUP[out.cat] === 'snow' ? 'snow' : 'wet') : null;

    // The blended line prints the amounts of the models that share the winning kind — never the middle
    // of rain models and snow models together: that showed "a little of both" on an either/or hour.
    // Both figures now appear only when the majority itself expects a mix.
    if (out.kind === 'wet' || out.kind === 'snow') {
      var same = live.filter(function (r) { return r.kind === out.kind; });
      if (same.length) {
        out.liq = median(same.map(function (r) { return r.liq; }));
        out.snow = median(same.map(function (r) { return r.snow; }));
      }
    }

    // rule 1 — dry vs wet, rain vs snow (a trace on one model is not a disagreement)
    var kinds = { dry: [], wet: [], snow: [] };
    var wetMax = 0;
    live.forEach(function (r) {
      if (!r.kind) return;
      kinds[r.kind].push(r.model.short);
      if (r.kind !== 'dry' && has(r.precip) && r.precip > wetMax) wetMax = r.precip;
    });
    out.kinds = kinds;
    var dryVsWet = kinds.dry.length > 0 && (kinds.wet.length + kinds.snow.length) > 0 && wetMax >= th.DRYWET_MIN;
    var rainVsSnow = kinds.wet.length > 0 && kinds.snow.length > 0 && wetMax >= th.MIX_MIN;
    var kindSplit = dryVsWet || rainVsSnow;
    if (kindSplit) out.reasons.push({ type: 'kind', kinds: kinds });

    // rule 2 — temperature spread
    var te = extremes(live, 'temp');
    if (te && te.hi.v - te.lo.v >= th.TEMP_SPREAD) out.reasons.push({ type: 'temp', lo: te.lo, hi: te.hi });

    // rule 3 — amounts (days only; skipped when rule 1 already says the same thing)
    if (mode === 'day' && !kindSplit) {
      var pe = extremes(live, 'precip');
      if (pe) {
        var a = pe.hi.v >= th.AMT_HI && pe.lo.v < th.AMT_LO;
        var b = pe.hi.v - pe.lo.v >= th.AMT_SPREAD && pe.lo.v <= th.AMT_RATIO * pe.hi.v;
        if (a || b) out.reasons.push({ type: 'amount', lo: pe.lo, hi: pe.hi });
      }
    }
    out.split = out.reasons.length > 0;
    return out;
  }

  function dayView(data, di) {
    var v = consensus(MODELS.map(function (m) { return dayRow(data, di, m); }), 'day');
    v.date = data.daily.time[di];
    v.index = di;
    return v;
  }

  function hourView(data, hi) {
    var v = consensus(MODELS.map(function (m) { return hourRow(data, hi, m); }), 'hour');
    v.time = data.hourly.time[hi];
    v.index = hi;
    return v;
  }

  /* ---- time ---- */
  // Index of the current hour in the place's own local time; -1 when the data does not cover "now".
  function nowIndex(data, nowMs) {
    var off = (data.utc_offset_seconds || 0) * 1000;
    var s = new Date(nowMs + off).toISOString().slice(0, 13) + ':00';
    return data.hourly.time.indexOf(s);
  }

  function hoursOfDay(data, di) {
    var date = data.daily.time[di], out = [];
    data.hourly.time.forEach(function (t, i) { if (t.slice(0, 10) === date) out.push(i); });
    return out;
  }

  function dayIndexOf(data, hi) {
    return data.daily.time.indexOf(data.hourly.time[hi].slice(0, 10));
  }

  /* ---- what the hours of one day say, so the day's verdict cannot contradict them ---- */
  // fromHi: only hours from this index on (today: "now"); -1 / undefined = the whole day.
  function hoursSummary(data, di, fromHi) {
    var idx = hoursOfDay(data, di).filter(function (i) { return !(fromHi >= 0) || i >= fromHi; });
    var out = { hours: 0, split: [], first: null, ice: [], iceModels: [] };
    var seen = {};
    idx.forEach(function (i) {
      var h = hourView(data, i);
      if (!h.n) return;
      out.hours++;
      if (h.split) {
        out.split.push(h.time);
        // the reason quoted is a rain / snow / dry one when there is one, else the first split hour's
        var kindHere = h.reasons.some(function (r) { return r.type === 'kind'; });
        if (!out.first || (kindHere && !out.firstIsKind)) { out.first = h; out.firstIsKind = kindHere; }
      }
      if (h.ice.length) {
        out.ice.push(h.time);
        h.ice.forEach(function (m) { if (!seen[m]) { seen[m] = 1; out.iceModels.push(m); } });
      }
    });
    return out;
  }

  /* ---- the "next hours" line ---- */
  function outlook(data, hi, hours) {
    hours = hours || T.OUTLOOK_HOURS;
    var end = Math.min(data.hourly.time.length - 1, hi + hours);
    var steps = [];
    for (var i = hi; i <= end; i++) {
      var v = hourView(data, i);
      if (!v.n) continue;
      var wetModels = v.rows.filter(function (r) { return r.has && r.kind !== 'dry'; });
      var snowN = wetModels.filter(function (r) { return r.kind === 'snow'; }).length;
      steps.push({
        time: v.time,
        wet: wetModels.length > 0 && wetModels.length * 2 >= v.n,
        any: wetModels.length > 0,
        kind: snowN * 2 >= wetModels.length ? 'snow' : 'wet', // a tie goes to snow, as in vote()
        models: wetModels.map(function (r) { return r.model.short; })
      });
    }
    if (!steps.length) return { type: 'none' };
    var span = steps.length - 1, k;
    if (steps[0].wet) {
      for (k = 1; k < steps.length; k++) if (!steps[k].wet) return { type: 'until', kind: steps[0].kind, time: steps[k].time };
      return { type: 'allwet', kind: steps[0].kind, hours: span };
    }
    for (k = 1; k < steps.length; k++) if (steps[k].wet) return { type: 'from', kind: steps[k].kind, time: steps[k].time };
    for (k = 0; k < steps.length; k++) if (steps[k].any) return { type: 'lone', kind: steps[k].kind, time: steps[k].time, models: steps[k].models };
    return { type: 'dry', hours: span };
  }

  return {
    MODELS: MODELS, T: T, CATS: CATS, GROUP: GROUP,
    buildUrl: buildUrl, geoUrl: geoUrl, valid: valid,
    catOf: catOf, isFreezing: isFreezing, icon: icon,
    has: has, median: median, pick: pick,
    dayRow: dayRow, hourRow: hourRow, consensus: consensus,
    dayView: dayView, hourView: hourView,
    nowIndex: nowIndex, hoursOfDay: hoursOfDay, dayIndexOf: dayIndexOf, outlook: outlook,
    liquidOf: liquidOf, hoursSummary: hoursSummary
  };
});
