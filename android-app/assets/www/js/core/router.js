/* 医疗百宝箱 V11 · hash 路由（支持返回键；#/name/arg?q=xx） */
window.Router = (function () {
  var handler = null;
  var current = { name: 'hub', arg: '', query: {} };

  function parse(raw) {
    var h = String(raw == null ? location.hash : raw).replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var qs = qi >= 0 ? h.slice(qi + 1) : '';
    var seg = path.split('/');
    var name = seg[0] || 'hub';
    var arg = '';
    if (seg.length > 1) {
      try {
        arg = decodeURIComponent(seg.slice(1).join('/'));
      } catch (e) {
        arg = seg.slice(1).join('/');
      }
    }
    var query = {};
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i >= 0 ? kv.slice(0, i) : kv;
      var v = i >= 0 ? kv.slice(i + 1) : '';
      try {
        query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) {}
    });
    return { name: name, arg: arg, query: query };
  }

  function make(name, arg, query) {
    var h = '#/' + name;
    if (arg != null && arg !== '') h += '/' + encodeURIComponent(arg);
    if (query) {
      var parts = [];
      Object.keys(query).forEach(function (k) {
        if (query[k] == null || query[k] === '') return;
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(query[k]));
      });
      if (parts.length) h += '?' + parts.join('&');
    }
    return h;
  }
  function go(hash, replace) {
    if (!hash) return;
    if (replace) {
      location.replace(hash);
    } else {
      location.hash = hash;
    }
  }
  function back() {
    if (history.state && history.state.g7Page) history.back();
    else go('#/hub', true);
  }
  function currentRoute() {
    return current;
  }
  function start(fn) {
    handler = fn;
    window.addEventListener('hashchange', function () {
      if (!history.state && location.hash)
        try {
          history.replaceState({ g7Page: true }, '');
        } catch (e) {}
      dispatch();
    });
    dispatch();
  }
  function dispatch() {
    current = parse();
    if (handler) handler(current);
  }
  function refresh() {
    dispatch();
  }

  return {
    parse: parse,
    make: make,
    go: go,
    back: back,
    current: currentRoute,
    start: start,
    refresh: refresh,
  };
})();
