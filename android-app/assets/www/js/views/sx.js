/* 症状鉴别（306 条）：列表 + 详情 */
(function () {
  var state = { q: '' };
  var SECTIONS = [
    ['kf', '关键特征'],
    ['cc', '常见病因'],
    ['rf', '危险信号'],
    ['diff', '鉴别诊断'],
    ['tests', '必做检查'],
    ['exams', '辅助检查'],
    ['rx', '治疗原则'],
    ['kp', '要点提示'],
  ];

  function listHtml(arr, q) {
    if (!arr.length)
      return '<div class="empty"><b>没有找到匹配的症状</b>换个关键词试试，或清空搜索浏览全部 306 条。</div>';
    var html = '';
    arr.forEach(function (it) {
      var d = it.d;
      var sub = [d.c, d.cc].filter(Boolean).join(' · ');
      html +=
        '<button class="lrow" type="button" data-go="' +
        U.esc(Router.make('sx', String(it.idx))) +
        '">' +
        '<span class="lead">' +
        U.icon('steth', 16) +
        '</span>' +
        '<span class="main"><span class="t">' +
        U.highlight(d.n, q) +
        '</span>' +
        '<span class="s">' +
        U.highlight(sub, q) +
        '</span></span>' +
        '<span class="chev">' +
        U.icon('chev', 15) +
        '</span></button>';
    });
    return html;
  }

  function renderList(el, route) {
    if (route.query && route.query.q != null) state.q = String(route.query.q);
    App.setChrome({ back: true, title: '症状鉴别', right: '<span class="pill-tag">306<em> 条</em></span>' });
    el.innerHTML =
      '<div class="page">' +
      '<div class="search-wrap"><label class="search' +
      (state.q ? ' has-q' : '') +
      '" id="sxSearchBox">' +
      U.icon('search', 17) +
      '<input id="sxQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜症状 / 综合征，如 上消化道出血 / 胸痛" value="' +
      U.esc(state.q) +
      '">' +
      '<button class="clear" type="button" data-clear aria-label="清空">' +
      U.icon('x', 13) +
      '</button></label></div>' +
      '<div id="sxBox"><div class="sk"></div><div class="sk"></div></div></div>';
    var box = document.getElementById('sxBox'),
      input = document.getElementById('sxQ'),
      sbox = document.getElementById('sxSearchBox');
    var loading = false,
      pending = null;
    function paint() {
      var arr = Data.med().sx || [];
      var q = (state.q || '').trim();
      if (q) {
        var res = Search.sx(q, 0);
        box.innerHTML =
          '<div class="count-line">共找到 <b>' +
          U.fmt(res.total) +
          '</b> 条症状' +
          '</div>' +
          listHtml(res.items, q);
      } else {
        var all = arr.map(function (d, idx) {
          return { d: d, idx: idx };
        });
        box.innerHTML =
          '<div class="count-line">共 <b>' +
          U.fmt(all.length) +
          '</b> 条 · 按系统分组的鉴别要点</div>' +
          listHtml(all.sort(Priority.items), '');
      }
    }
    function ensure() {
      if (Data.med().sx) {
        paint();
        return;
      }
      if (loading) return;
      loading = true;
      Data.load('sx')
        .then(function () {
          loading = false;
          paint();
          if (pending != null) {
            state.q = pending;
            pending = null;
            paint();
          }
        })
        .catch(function (e) {
          loading = false;
          box.innerHTML = '<div class="empty"><b>数据加载失败</b>' + U.esc(Data.failMsg(e)) + '</div>';
        });
    }
    var deb = U.debounce(function () {
      state.q = input.value || '';
      pending = state.q;
      ensure();
    }, 140);
    input.addEventListener('input', function () {
      sbox.classList.toggle('has-q', !!input.value);
      pending = input.value || '';
      deb();
    });
    sbox.querySelector('[data-clear]').addEventListener('click', function () {
      input.value = '';
      state.q = '';
      pending = '';
      sbox.classList.remove('has-q');
      ensure();
    });
    ensure();
  }

  function detailText(d) {
    var out = [d.n, d.c || '', ''];
    SECTIONS.forEach(function (f) {
      var v = d[f[0]];
      if (!v || !String(v).trim()) return;
      out.push('【' + f[1] + '】');
      out.push(String(v).trim());
      out.push('');
    });
    return out.join('\n').trim();
  }

  function renderDetail(el, idxStr) {
    App.setChrome({ back: true, title: '鉴别详情', right: '<span class="pill-tag">症状鉴别</span>' });
    el.innerHTML =
      '<div class="page detail"><div class="sk" style="height:120px;border-radius:26px;margin-bottom:12px"></div><div class="sk"></div><div class="sk"></div></div>';
    Data.load('sx')
      .then(function () {
        if (!el.isConnected) return;
        var arr = Data.med().sx || [];
        var idx = parseInt(idxStr, 10);
        var d = idx >= 0 && idx < arr.length ? arr[idx] : null;
        if (!d) {
          el.innerHTML =
            '<div class="page"><div class="empty"><b>未找到该症状条目</b>请返回列表重新选择。</div>' +
            '<div class="row-actions"><button class="btn" type="button" data-go="#/sx">返回症状鉴别</button></div></div>';
          return;
        }
        var h =
          '<div class="page detail"><div class="detail-hero"><span class="art" aria-hidden="true"></span>' +
          '<div class="overline">' +
          U.esc('症状鉴别 / ' + (d.c || '未分类')) +
          '</div>' +
          '<h1>' +
          U.esc(d.n) +
          '</h1>' +
          (d.cc ? '<p class="sub">常见病因：' + U.esc(d.cc) + '</p>' : '') +
          '</div>';
        SECTIONS.forEach(function (f) {
          var v = d[f[0]];
          if (f[0] === 'cc' || !v || !String(v).trim()) return;
          var txt = String(v).trim();
          h += '<section class="sec-card' + (f[0] === 'rf' ? ' warn' : '') + '"><h3>' + f[1] + '</h3>';
          if (f[0] === 'diff' || f[0] === 'rx' || txt.indexOf('\n') >= 0) {
            h += '<p style="white-space:pre-wrap">' + U.esc(txt) + '</p>';
          } else {
            var parts = txt.split(/[；;]\s*/).filter(Boolean);
            if (parts.length > 3)
              h +=
                '<ul>' +
                parts
                  .map(function (t) {
                    return '<li>' + U.esc(t) + '</li>';
                  })
                  .join('') +
                '</ul>';
            else h += '<p>' + U.esc(txt) + '</p>';
          }
          h += '</section>';
        });
        h +=
          '<div class="dock"><button class="btn primary" type="button" id="sxCopy">' +
          U.icon('copy', 16) +
          '复制全文</button>' +
          '<button class="btn" type="button" data-go="#/sx">返回列表</button></div></div>';
        el.innerHTML = h;
        G.reading(el, { t: 'sx', k: String(idx), n: d.n, s: U.space(d.cc || d.c || '') });
        document.getElementById('sxCopy').addEventListener('click', function () {
          U.copy(detailText(d), '已复制「' + d.n + '」鉴别要点');
        });
      })
      .catch(function (e) {
        el.innerHTML =
          '<div class="page"><div class="empty"><b>数据加载失败</b>' +
          U.esc(Data.failMsg(e)) +
          '</div></div>';
      });
  }

  App.register('sx', function (el, route) {
    if (route.arg !== '') renderDetail(el, route.arg);
    else renderList(el, route);
  });
})();
