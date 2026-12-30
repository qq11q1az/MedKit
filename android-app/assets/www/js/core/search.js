/* 医疗百宝箱 V11 · 检索（药品 / 疾病 / 症状 / 指南；索引按数据首次加载后构建一次） */
window.Search = (function () {
  var drugCache = null,
    rxCache = null,
    sxCache = null,
    gdCache = null;

  function med() {
    return window.__MED__ || {};
  }
  function low(v) {
    return String(v == null ? '' : v).toLowerCase();
  }

  function scoreOf(name, hay, q) {
    if (!q) return -1;
    var n = name;
    if (n === q) return 0;
    var i = n.indexOf(q);
    if (i === 0) return 1;
    if (i > 0) return 2;
    const m = medScore(name, q);
    if (m < 99) return Math.min(m, 2.8);
    if (hay.indexOf(q) >= 0) return 3;
    if (V8PY.isQuery(q)) {
      var py = V8PY.score(n, q);
      if (py < 99) return py;
    }
    return -1;
  }
  function byScore(a, b) {
    if (a.score !== b.score) return a.score - b.score;
    return a.d.n.length - b.d.n.length;
  }

  function drugIndex() {
    var arr = med().drugs;
    if (!Array.isArray(arr)) return null;
    if (drugCache && drugCache.src === arr) return drugCache.list;
    var list = [];
    for (var i = 0; i < arr.length; i++) {
      var d = arr[i];
      if (d.t === 'c' || !d.n) continue;
      var n = low(d.n);
      list.push({
        d: d,
        n: n,
        al: low(d.al),
        en: low(d.en),
        detail: low([d.f?.ind, d.f?.sig].join(' ')),
        hay: n + ' ' + low(d.al) + ' ' + low(d.en) + ' ' + low(d.ch) + ' ' + low(d.sec),
      });
    }
    drugCache = { src: arr, list: list };
    return list;
  }

  function drugs(q, limit) {
    var ql = low(q).trim();
    var list = drugIndex();
    if (!list) return { total: 0, items: [], loading: true };
    if (!ql) return { total: list.length, items: [] };
    var hits = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var sc = scoreOf(it.n, it.hay, ql);
      if (sc < 0 && V8PY.match(it.al, ql)) sc = 27;
      if (sc < 0 && ql.length >= 2 && it.detail.includes(ql)) sc = 30;
      if (sc >= 0) hits.push({ d: it.d, score: sc });
    }
    hits.sort(byScore);
    if(G.db().dept) hits.sort(Priority.items);
    return { total: hits.length, items: limit ? hits.slice(0, limit) : hits };
  }

  function rxIndex() {
    var arr = med().rx;
    if (!Array.isArray(arr)) return null;
    if (rxCache && rxCache.src === arr) return rxCache.list;
    var list = arr.map(function (d, idx) {
      var n = low(d.n);
      var hay =
        n +
        ' ' +
        low(d.c) +
        ' ' +
        low(d.s) +
        ' ' +
        low(d.ov) +
        ' ' +
        low((d.sym || []).join(' ')) +
        ' ' +
        low((d.rx || []).join(' ')) +
        ' ' +
        low((d.dx || []).join(' '));
      return { d: d, idx: idx, n: n, hay: hay };
    });
    rxCache = { src: arr, list: list };
    return list;
  }
  function rx(q, limit) {
    var ql = low(q).trim();
    var list = rxIndex();
    if (!list) return { total: 0, items: [], loading: true };
    if (!ql) return { total: list.length, items: [] };
    var hits = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var sc = scoreOf(it.n, it.hay, ql);
      if (sc >= 0) hits.push({ d: it.d, idx: it.idx, score: sc });
    }
    hits.sort(byScore);
    if(G.db().dept) hits.sort(Priority.items);
    return { total: hits.length, items: limit ? hits.slice(0, limit) : hits };
  }

  function sxIndex() {
    var arr = med().sx;
    if (!Array.isArray(arr)) return null;
    if (sxCache && sxCache.src === arr) return sxCache.list;
    var list = arr.map(function (d, idx) {
      var n = low(d.n);
      var hay =
        n +
        ' ' +
        low(d.c) +
        ' ' +
        low(d.cc) +
        ' ' +
        low(d.kf) +
        ' ' +
        low(d.diff) +
        ' ' +
        low(d.tests) +
        ' ' +
        low(d.exams) +
        ' ' +
        low(d.kp) +
        ' ' +
        low(d.rf) +
        ' ' +
        low(d.rx);
      return { d: d, idx: idx, n: n, hay: hay };
    });
    sxCache = { src: arr, list: list };
    return list;
  }
  function sx(q, limit) {
    var ql = low(q).trim();
    var list = sxIndex();
    if (!list) return { total: 0, items: [], loading: true };
    if (!ql) return { total: list.length, items: [] };
    var hits = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var sc = scoreOf(it.n, it.hay, ql);
      if (sc >= 0) hits.push({ d: it.d, idx: it.idx, score: sc });
    }
    hits.sort(byScore);
    if(G.db().dept) hits.sort(Priority.items);
    return { total: hits.length, items: limit ? hits.slice(0, limit) : hits };
  }

  function gdIndex() {
    var arr = med().guides;
    if (!Array.isArray(arr)) return null;
    if (gdCache && gdCache.src === arr) return gdCache.list;
    var list = arr.map(function (d) {
      var n = low(d.t);
      return { d: d, n: n, hay: n + ' ' + low(d.s) + ' ' + low(d.d) + ' ' + low(d.k) + ' ' + low(d.y) };
    });
    gdCache = { src: arr, list: list };
    return list;
  }
  function guides(q, limit) {
    var ql = low(q).trim();
    var list = gdIndex();
    if (!list) return { total: 0, items: [], loading: true };
    if (!ql) return { total: list.length, items: [] };
    var hits = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var sc = scoreOf(it.n, it.hay, ql);
      if (sc >= 0) hits.push({ d: it.d, score: sc });
    }
    hits.sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      return (b.d.y || 0) - (a.d.y || 0) || a.d.t.length - b.d.t.length;
    });
    if(G.db().dept) hits.sort(Priority.items);
    return { total: hits.length, items: limit ? hits.slice(0, limit) : hits };
  }

  function routeFor(type, item, idx) {
    if (type === 'dr') return '#/dr/' + encodeURIComponent(item.n);
    if (type === 'rx') return '#/rx/' + idx;
    if (type === 'sx') return '#/sx/' + idx;
    if (type === 'gd') return '#/gd/' + item.i;
    return '#/hub';
  }

  return { drugs: drugs, rx: rx, sx: sx, guides: guides, routeFor: routeFor };
})();
