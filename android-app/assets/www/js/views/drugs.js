/* 药品查询：9,796 条说明书；章节折叠浏览 + 结果列表 + 详情 */
(function () {
  var state = { q: '', openCh: null, openSec: null };
  var treeCache = null;
  var FIELD_ORDER = [
    ['ind', '适应症'],
    ['spec', '规格'],
    ['sig', '用法用量'],
    ['ae', '不良反应'],
    ['ci', '禁忌'],
    ['note', '注意事项'],
    ['di', '药物相互作用'],
    ['other', '其他说明'],
    ['ph', '药理作用 / 成分'],
  ];
  var TCM_LABEL = { ind: '功能主治', ph: '成分 / 药理' };

  function buildTree(drugs) {
    const pref=G.db().dept;
    if(treeCache && treeCache.pref!==pref)state.openCh=state.openSec=null;
    if (treeCache && treeCache.pref===pref && treeCache.src === drugs) return treeCache;
    var chs = [],
      chMap = {};
    drugs.forEach(function (d) {
      if (!d.n) return;
      var chName = d.t==='c'?'分类总述':U.space(d.ch) || '未分类',
        secName = d.t==='c'?'分类资料':U.space(d.sec) || '未分节';
      if(Priority.hit(d))chName='本科室 · '+chName;
      var ch = chMap[chName];
      if (!ch) {
        ch = { name: chName, count: 0, secs: [], secMap: {} };
        chMap[chName] = ch;
        chs.push(ch);
      }
      var sec = ch.secMap[secName];
      if (!sec) {
        sec = { name: secName, items: [], count: 0, ch: chName };
        ch.secMap[secName] = sec;
        ch.secs.push(sec);
      }
      sec.items.push(d);
      sec.count++;
      ch.count++;
    });
    chs.sort((a,b)=>Number(b.name.startsWith('本科室 · '))-Number(a.name.startsWith('本科室 · ')) || Priority.cmp(a.name,b.name));
    treeCache = {pref,
      src: drugs,
      chs: chs,
      all: drugs.filter(function (d) {
        return d.t !== 'c' && d.n;
      }),
    };
    return treeCache;
  }

  function rowHtml(d, q) {
    var sub = d.al ? '别名：' + d.al : d.fm && d.fm.length ? d.fm.join(' / ') : d.sec || '';
    return (
      '<button class="lrow" type="button" data-go="' +
      U.esc(Router.make('dr', d.n)) +
      '">' +
      '<span class="main"><span class="t">' +
      U.highlight(d.n, q) +
      '</span><span class="s">' +
      U.highlight(U.space(sub), q) +
      '</span></span>' +
      '<span class="chev">' +
      U.icon('chev', 15) +
      '</span></button>'
    );
  }

  function renderList(el, box, q) {
    var D = Data.med().drugs;
    var T = buildTree(D);
    q = (q || '').trim();
    if (q) {
      var res = Search.drugs(q, 0);
      var shown = 80;
      var html =
        '<div class="count-line">共找到 <b>' +
        U.fmt(res.total) +
        '</b> 条药品' +
        (res.total > 80 ? '（分批显示）' : '') +
        '</div>';
      if (!res.items.length) {
        html =
          '<div class="empty"><b>没有找到「' +
          U.esc(q) +
          '」</b>试试通用名、商品名别名，或按章节浏览。</div>';
      } else {
        res.items.slice(0, shown).forEach(function (it) {
          html += rowHtml(it.d, q);
        });
      }
      box.innerHTML = html;
      if (res.total > shown) {
        const more = document.createElement('button');
        more.className = 'btn';
        more.textContent = '加载更多';
        box.append(more);
        more.onclick = () => {
          more.insertAdjacentHTML(
            'beforebegin',
            res.items
              .slice(shown, shown + 80)
              .map((x) => rowHtml(x.d, q))
              .join(''),
          );
          shown += 80;
          if (shown >= res.total) more.remove();
        };
      }
      return;
    }
    var total = T.all.length;
    var h =
      '<div class="count-line">共 <b>' +
      U.fmt(total) +
      '</b> 种药品 · ' +
      T.chs.length +
      ' 个章节，点开章节查看小节</div>';
    T.chs.forEach(function (ch, ci) {
      var open = state.openCh === ci;
      h +=
        '<button class="acc' +
        (open ? ' open' : '') +
        '" type="button" data-ch="' +
        ci +
        '">' +
        '<span class="chev">' +
        U.icon('chev', 14) +
        '</span>' +
        '<span class="main"><b>' +
        U.esc(ch.name) +
        '</b><small>' +
        ch.secs.length +
        ' 个小节 · ' +
        U.fmt(ch.count) +
        ' 条</small></span>' +
        '<span class="cnt">' +
        U.fmt(ch.count) +
        '</span></button>';
      if (!open) return;
      h += '<div class="acc-body">';
      ch.secs.forEach(function (sec, si) {
        var sopen = state.openSec === ci + ':' + si;
        h +=
          '<button class="acc' +
          (sopen ? ' open' : '') +
          '" type="button" data-sec="' +
          si +
          '" data-ch="' +
          ci +
          '">' +
          '<span class="chev">' +
          U.icon('chev', 14) +
          '</span>' +
          '<span class="main"><b>' +
          U.esc(sec.name) +
          '</b></span>' +
          '<span class="cnt">' +
          U.fmt(sec.count) +
          '</span></button>';
        if (sopen) {
          h += '<div class="sec-rows">';
          sec.items.forEach(function (d) {
            h += rowHtml(d, '');
          });
          h += '</div>';
        }
      });
      h += '</div>';
    });
    box.innerHTML = h;
  }

  function renderListPage(el, route) {
    if (route.query && route.query.q != null) {
      state.q = String(route.query.q);
      state.openCh = null;
      state.openSec = null;
    }
    App.setChrome({
      back: true,
      title: '药品查询',
      right: '<span class="pill-tag" data-dr-count>9,796<em> 种</em></span>',
    });
    el.innerHTML =
      '<div class="page">' +
      '<div class="search-wrap"><label class="search' +
      (state.q ? ' has-q' : '') +
      '" id="drSearchBox">' +
      U.icon('search', 17) +
      '<input id="drQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜药名、别名、适应证或用法" value="' +
      U.esc(state.q) +
      '">' +
      '<button class="clear" type="button" data-clear aria-label="清空">' +
      U.icon('x', 13) +
      '</button></label></div>' +
      '<div id="drBox"><div class="sk"></div><div class="sk"></div><div class="sk" style="width:76%"></div></div>' +
      '</div>';
    var box = document.getElementById('drBox');
    var input = document.getElementById('drQ');
    var sbox = document.getElementById('drSearchBox');
    var loading = false,
      pendingSearch = null;
    function ensure(cb) {
      if (Data.med().drugs) {
        cb();
        return;
      }
      if (loading) return;
      loading = true;
      box.innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk" style="width:70%"></div>';
      Data.load('drugs')
        .then(function () {
          loading = false;
          cb();
          if (pendingSearch != null) {
            var q = pendingSearch;
            pendingSearch = null;
            state.q = q;
            renderList(el, box, q);
          }
        })
        .catch(function (e) {
          loading = false;
          box.innerHTML = '<div class="empty"><b>数据加载失败</b>' + U.esc(Data.failMsg(e)) + '</div>';
        });
    }
    function refresh() {
      ensure(function () {
        renderList(el, box, state.q);
      });
    }
    var deb = U.debounce(function () {
      state.q = input.value || '';
      refresh();
    }, 140);
    input.addEventListener('input', function () {
      sbox.classList.toggle('has-q', !!input.value);
      pendingSearch = input.value || '';
      deb();
    });
    sbox.querySelector('[data-clear]').addEventListener('click', function () {
      input.value = '';
      state.q = '';
      pendingSearch = '';
      sbox.classList.remove('has-q');
      refresh();
      input.focus();
    });
    box.addEventListener('click', function (e) {
      var secBtn = e.target.closest('[data-sec]');
      if (secBtn) {
        var key = secBtn.getAttribute('data-ch') + ':' + secBtn.getAttribute('data-sec');
        state.openSec = state.openSec === key ? null : key;
        renderList(el, box, '');
        return;
      }
      var chBtn = e.target.closest('[data-ch]:not([data-sec])');
      if (chBtn) {
        var ci = +chBtn.getAttribute('data-ch');
        if (state.openCh === ci) {
          state.openCh = null;
          state.openSec = null;
        } else {
          state.openCh = ci;
          state.openSec = null;
        }
        renderList(el, box, '');
      }
    });
    refresh();
  }

  function detailText(d) {
    var out = [d.n + (d.al ? '（别名：' + d.al + '）' : ''), U.space(d.ch) + ' / ' + U.space(d.sec), ''];
    if (d.fm && d.fm.length) out.push('剂型：' + d.fm.join('、'));
    var isTcm = /中成药/.test(d.ch || '');
    FIELD_ORDER.forEach(function (f) {
      var arr = d.f && d.f[f[0]];
      if (!arr || !arr.length) return;
      var lb = isTcm && TCM_LABEL[f[0]] ? TCM_LABEL[f[0]] : f[1];
      out.push('【' + lb + '】');
      arr.forEach(function (t) {
        out.push('· ' + String(t).replace(/\s+/g, ' ').trim());
      });
      out.push('');
    });
    return out.join('\n').trim();
  }

  function renderDetail(el, route, name) {
    App.setChrome({ back: true, title: '药品详情', right: '<span class="pill-tag">说明书</span>' });
    el.innerHTML =
      '<div class="page detail"><div class="sk" style="height:120px;border-radius:26px;margin-bottom:12px"></div><div class="sk"></div><div class="sk"></div></div>';
    Data.load('drugs')
      .then(function () {
        if (!el.isConnected) return;
        var arr = Data.med().drugs || [];
        var d = null;
        for (var i = 0; i < arr.length; i++)
          if (arr[i].n === name) {
            d = arr[i];
            break;
          }
        if (!d) {
          el.innerHTML =
            '<div class="page"><div class="empty"><b>未找到「' +
            U.esc(name) +
            '」</b>可能名称已更新，请返回药品查询重新检索。</div>' +
            '<div class="row-actions"><button class="btn" type="button" data-go="#/dr">返回药品查询</button></div></div>';
          return;
        }
        var isTcm = /中成药/.test(d.ch || '');
        var aliases = d.al ? d.al.split(/[、,，;；]/).filter(Boolean) : [];
        var h =
          '<div class="page detail">' +
          '<div class="detail-hero"><span class="art" aria-hidden="true"></span>' +
          '<div class="overline">' +
          U.esc(U.space(d.ch) + ' / ' + U.space(d.sec)) +
          '</div>' +
          '<h1>' +
          U.esc(d.n) +
          '</h1>' +
          (d.t === 'c' ? '<p class="sub">分类总述 · 非单一药品</p>' : '') +
          (d.en ? '<p class="sub">' + U.esc(d.en) + '</p>' : '') +
          '<div class="detail-meta">' +
          (d.fm || [])
            .map(function (f) {
              return '<span class="tag soft">' + U.esc(f) + '</span>';
            })
            .join('') +
          '</div>' +
          (aliases.length
            ? '<div class="tags">' +
              aliases
                .map(function (a) {
                  return '<span class="tag">' + U.esc(a) + '</span>';
                })
                .join('') +
              '</div>'
            : '') +
          '</div>';
        var any = false;
        FIELD_ORDER.forEach(function (f) {
          var arr = d.f && d.f[f[0]];
          if (!arr || !arr.length) return;
          any = true;
          var lb = isTcm && TCM_LABEL[f[0]] ? TCM_LABEL[f[0]] : f[1];
          h += '<section class="sec-card' + (f[0] === 'ci' ? ' warn' : '') + '"><h3>' + lb + '</h3>';
          arr.forEach(function (t) {
            var txt = String(t || '').trim();
            if (!txt) return;
            txt.split(/\n+/).forEach(function (p) {
              p = p.replace(/\s+/g, ' ').trim();
              if (p) h += '<p>' + U.esc(p) + '</p>';
            });
          });
          h += '</section>';
        });
        if (!any) h += '<div class="empty">该条目暂无说明书摘要。</div>';
        h +=
          '<div class="dock">' +
          '<button class="btn primary" type="button" id="drCopy">' +
          U.icon('copy', 16) +
          '复制全文</button>' +
          '<button class="btn" type="button" data-go="#/dr">返回列表</button></div></div>';
        el.innerHTML = h;
        G.reading(el, { t: 'dr', k: d.n, n: d.n, s: [d.al, U.space(d.sec)].filter(Boolean).join(' · ') });
        var cp = document.getElementById('drCopy');
        if (cp)
          cp.addEventListener('click', function () {
            U.copy(detailText(d), '已复制「' + d.n + '」说明书要点');
          });
      })
      .catch(function (e) {
        el.innerHTML =
          '<div class="page"><div class="empty"><b>数据加载失败</b>' +
          U.esc(Data.failMsg(e)) +
          '</div></div>';
      });
  }

  App.register('dr', function (el, route) {
    if (route.arg) renderDetail(el, route, route.arg);
    else renderListPage(el, route);
  });
})();
