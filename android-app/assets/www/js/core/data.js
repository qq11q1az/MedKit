/* 医疗百宝箱 V11 · 数据按需加载（data/*.js 为普通 script，file:// 与 WebView 均可加载） */
window.Data = (function () {
  var FILES = {
    drugs: 'data/drugs.js',
    rx: 'data/rx.js',
    sx: 'data/sx.js',
    'guides-index': 'data/guides-index.js',
    strategy: 'data/strategy.js',
    disease: 'data/disease.js',
    firstFocus: 'data/first-focus.js',
    tpl: 'data/tpl.js',
    'calc-defs': 'data/calc-defs.js',
  };
  var pending = {};
  var COUNT = { drugs: 9796, rx: 552, sx: 306, guides: 166, calc: 12 };

  function med() {
    return window.__MED__ || (window.__MED__ = {});
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () {
        resolve();
      };
      s.onerror = function () {
        s.remove();
        reject(new Error('数据加载失败：' + src));
      };
      document.head.appendChild(s);
    });
  }
  function load(name) {
    if (pending[name]) return pending[name];
    var src = FILES[name];
    if (!src) return Promise.reject(new Error('未知数据：' + name));
    var field = { 'guides-index': 'guides', 'calc-defs': 'calcDefs' }[name] || name;
    if (Object.prototype.hasOwnProperty.call(med(), field)) return Promise.resolve(med()[field]);
    var p = loadScript(src).then(function () {
      var M = med();
      if (!M[field]) throw new Error('数据文件不完整：' + name);
      if (name === 'drugs') return M.drugs;
      if (name === 'rx') return M.rx;
      if (name === 'sx') return M.sx;
      if (name === 'guides-index') return M.guides;
      if (name === 'strategy') return M.strategy;
      if (name === 'disease') return M.disease;
      if (name === 'firstFocus') return M.firstFocus;
      if (name === 'tpl') return M.tpl;
      if (name === 'calc-defs') return M.calcDefs;
      return M;
    });
    p.catch(function () {
      delete pending[name];
    });
    pending[name] = p;
    return p;
  }

  function loadGuide(i) {
    var idx = +i;
    var texts = window.__GUIDE_TEXTS__;
    if (texts && texts[idx] != null) return Promise.resolve(texts[idx]);
    var shard = Math.floor(idx / 10);
    var key = 'shard' + shard;
    if (!pending[key]) {
      var file = 'data/guides/g' + (shard < 10 ? '0' + shard : shard) + '.js';
      pending[key] = loadScript(file).catch(function (e) {
        delete pending[key];
        throw e;
      });
    }
    return pending[key].then(function () {
      var t = window.__GUIDE_TEXTS__;
      if (!t || t[idx] == null) throw new Error('指南正文缺失：#' + idx);
      return t[idx];
    });
  }

  /* 统一错误文案 */
  function failMsg(e) {
    return e && e.message ? e.message : '加载失败，请检查 data 目录文件是否完整';
  }

  return { COUNT: COUNT, load: load, loadGuide: loadGuide, med: med, failMsg: failMsg };
})();
