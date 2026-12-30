/* 疾病诊疗（处方集 552 条）：列表 + 详情 */
(function () {
  var state = { q: '' };
  var SECTIONS = [
    ['ov', '概述'],
    ['sym', '临床表现'],
    ['dx', '诊断依据'],
    ['chk', '检查'],
    ['rx', '治疗与处方'],
    ['care', '护理与处置'],
    ['mg', '监测与管理'],
    ['note', '注意事项'],
  ];

  function listHtml(arr, q) {
    var html = '';
    if (!arr.length)
      return '<div class="empty"><b>没有找到匹配的疾病</b>换个关键词试试，或清空搜索浏览全部 552 条。</div>';
    var lastCh = '';
    arr.forEach(function (it) {
      var d = it.d;
      var ch = d.c || '';
      if (ch && ch !== lastCh) {
        html += '<div class="section-hd"><b>' + U.esc(U.space(ch)) + '</b></div>';
        lastCh = ch;
      }
      html +=
        '<button class="lrow" type="button" data-go="' +
        U.esc(Router.make('rx', String(it.idx))) +
        '">' +
        '<span class="main"><span class="t">' +
        U.highlight(d.n, q) +
        '</span>' +
        '<span class="s">' +
        U.esc(U.space(d.s) || '') +
        '</span></span>' +
        '<span class="chev">' +
        U.icon('chev', 15) +
        '</span></button>';
    });
    return html;
  }

  // 只调整浏览顺序；原始 idx 用于路由与收藏。无对应章节时保持原序。
  const rank = Priority.hit;
  function renderList(el, route) {
    if (route.query && route.query.q != null) state.q = String(route.query.q);
    App.setChrome({ back: true, title: '疾病诊疗', right: '<span class="pill-tag">552<em> 条</em></span>' });
    el.innerHTML =
      '<div class="page">' +
      '<div class="search-wrap"><label class="search' +
      (state.q ? ' has-q' : '') +
      '" id="rxSearchBox">' +
      U.icon('search', 17) +
      '<input id="rxQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜疾病名，如 短暂性脑缺血发作 / 房颤" value="' +
      U.esc(state.q) +
      '">' +
      '<button class="clear" type="button" data-clear aria-label="清空">' +
      U.icon('x', 13) +
      '</button></label></div>' +
      '<div id="rxBox"><div class="sk"></div><div class="sk"></div></div></div>';
    var box = document.getElementById('rxBox'),
      input = document.getElementById('rxQ'),
      sbox = document.getElementById('rxSearchBox');
    let prefer=true;
    var loading = false,
      pending = null;
    function paint() {
      var arr = Data.med().rx || [];
      var q = (state.q || '').trim();
      if (q) {
        var res = Search.rx(q, 0);
        box.innerHTML =
          '<div class="count-line">共找到 <b>' +
          U.fmt(res.total) +
          '</b> 条疾病' +
          '</div>' +
          listHtml(res.items, q);
      } else {
        var all = arr.map(function (d, idx) {
          return { d: d, idx: idx };
        });
        const dept=G.db().dept;
        const related=all.filter(x=>rank(x.d,dept));
        const toggle=related.length?`<button class="rxOrder" type="button" aria-pressed="${prefer}">${prefer?'本科室优先':'章节顺序'} ⇅</button>`:'';
        if(prefer && related.length) all=related.concat(all.filter(x=>!rank(x.d,dept)));
        box.innerHTML=`<div class="count-line">共 <b>${U.fmt(all.length)}</b> 份处方集 ${toggle||' · 按章节排列'}</div>`+listHtml(all,'');
        if(toggle) box.querySelector('.rxOrder').onclick=()=>{prefer=!prefer;paint()};
      }
    }
    function ensure() {
      if (Data.med().rx) {
        paint();
        return;
      }
      if (loading) return;
      loading = true;
      Data.load('rx')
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
    var out = [d.n, [U.space(d.c), U.space(d.s)].filter(Boolean).join(' / '), ''];
    SECTIONS.forEach(function (f) {
      var v = d[f[0]];
      if (!v || (Array.isArray(v) && !v.length)) return;
      out.push('【' + f[1] + '】');
      if (Array.isArray(v))
        v.forEach(function (t) {
          out.push('· ' + t);
        });
      else out.push(String(v));
      out.push('');
    });
    return out.join('\n').trim();
  }

  function renderDetail(el, idxStr) {
    App.setChrome({ back: true, title: '疾病详情', right: '<span class="pill-tag">处方集</span>' });
    el.innerHTML =
      '<div class="page detail"><div class="sk" style="height:130px;border-radius:26px;margin-bottom:12px"></div><div class="sk"></div><div class="sk"></div></div>';
    Data.load('rx')
      .then(function () {
        if (!el.isConnected) return;
        var arr = Data.med().rx || [];
        var idx = parseInt(idxStr, 10);
        var d = idx >= 0 && idx < arr.length ? arr[idx] : null;
        if (!d) {
          el.innerHTML =
            '<div class="page"><div class="empty"><b>未找到该疾病条目</b>请返回列表重新选择。</div>' +
            '<div class="row-actions"><button class="btn" type="button" data-go="#/rx">返回疾病诊疗</button></div></div>';
          return;
        }
        var h =
          '<div class="page detail"><div class="detail-hero"><span class="art" aria-hidden="true"></span>' +
          '<div class="overline">' +
          U.esc([U.space(d.c), U.space(d.s)].filter(Boolean).join(' / ')) +
          '</div>' +
          '<h1>' +
          U.esc(d.n) +
          '</h1>' +
          '<div class="detail-meta"><span class="tag">处方集</span><span class="tag soft">' +
          U.esc(U.space(d.c) || '') +
          '</span></div></div>';
        SECTIONS.forEach(function (f) {
          var v = d[f[0]];
          if (!v || (Array.isArray(v) && !v.length)) return;
          h += '<section class="sec-card' + (f[0] === 'note' ? ' warn' : '') + '"><h3>' + f[1] + '</h3>';
          if (Array.isArray(v)) {
            var items = v.filter(function (x) {
              return String(x || '').trim();
            });
            if (items.length === 1 && items[0].length < 240 && items[0].indexOf('\n') < 0) {
              h += '<p>' + U.esc(items[0]) + '</p>';
            } else {
              h +=
                '<ul>' +
                items
                  .map(function (t) {
                    return '<li>' + U.esc(String(t).trim()) + '</li>';
                  })
                  .join('') +
                '</ul>';
            }
          } else {
            h += '<p>' + U.esc(v) + '</p>';
          }
          h += '</section>';
        });
        h +=
          '<div class="dock"><button class="btn primary" type="button" id="rxCopy">' +
          U.icon('copy', 16) +
          '复制全文</button>' +
          '<button class="btn" type="button" data-go="#/rx">返回列表</button></div></div>';
        el.innerHTML = h;
        G.reading(el, { t: 'rx', k: String(idx), n: d.n, s: U.space(d.s || d.c || '') });
        document.getElementById('rxCopy').addEventListener('click', function () {
          U.copy(detailText(d), '已复制「' + d.n + '」诊疗要点');
        });
      })
      .catch(function (e) {
        el.innerHTML =
          '<div class="page"><div class="empty"><b>数据加载失败</b>' +
          U.esc(Data.failMsg(e)) +
          '</div></div>';
      });
  }

  App.register('rx', function (el, route) {
    if (route.arg !== '') renderDetail(el, route.arg);
    else renderList(el, route);
  });
})();
