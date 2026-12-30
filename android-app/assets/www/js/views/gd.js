/* 临床指南（166 篇）：科室筛选 + 检索 + 分片按需加载正文 */
(function () {
  var state = { q: '', dept: '全部' };
  var DEPT_ORDER = [
    '心血管内科',
    '呼吸内科',
    '消化内科',
    '神经内科',
    '内分泌科',
    '肾脏内科',
    '血液科',
    '风湿免疫科',
    '感染科',
    '全科医学科',
    '普外科',
    '骨科',
    '神经外科',
    '胸外科',
    '心血管外科',
    '血管外科',
    '泌尿外科',
    '烧伤整形科',
    '甲状腺乳腺外科',
    '妇产科',
    '儿科',
    '眼科',
    '耳鼻喉科',
    '口腔科',
    '皮肤科',
    '精神心理科',
    '肿瘤科',
    '急诊科',
    '康复医学科',
    '其他科室',
  ];
  function deptRank(d) {
    var i = DEPT_ORDER.indexOf(d);
    return i < 0 ? 900 : i;
  }

  function filtered(q, dept) {
    var arr = Data.med().guides || [];
    var res = Search.guides(q, 0);
    if (!q)
      res = {
        total: arr.length,
        items: arr.map(function (d) {
          return { d: d, score: 9 };
        }),
      };
    var out = [];
    res.items.forEach(function (it) {
      if (dept && dept !== '全部' && (it.d.d || '其他科室') !== dept) return;
      out.push(it.d);
    });
    out.sort(function (a, b) {
      return (
        deptRank(a.d || '') - deptRank(b.d || '') ||
        (b.y || 0) - (a.y || 0) ||
        String(a.t || '').localeCompare(String(b.t || ''), 'zh')
      );
    });
    return out.sort(Priority.cmp);
  }

  function chipCounts(q) {
    var res = Search.guides(q, 0);
    var items = q
      ? res.items
      : (Data.med().guides || []).map(function (d) {
          return { d: d };
        });
    var m = {},
      total = 0;
    items.forEach(function (it) {
      var k = it.d.d || '其他科室';
      m[k] = (m[k] || 0) + 1;
      total++;
    });
    return { m: m, total: total };
  }

  function renderList(el, route) {
    if(state.pref!==G.db().dept){state.pref=G.db().dept;state.dept='全部';}
    if (route.query && route.query.q != null) state.q = String(route.query.q);
    if (route.query.q) state.dept = '全部';
    App.setChrome({ back: true, title: '临床指南', right: '<span class="pill-tag">166<em> 篇</em></span>' });
    el.innerHTML =
      '<div class="page">' +
      '<div class="search-wrap"><label class="search' +
      (state.q ? ' has-q' : '') +
      '" id="gdSearchBox">' +
      U.icon('search', 17) +
      '<input id="gdQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜指南标题 / 科室 / 病种，如 高血压 / 房颤" value="' +
      U.esc(state.q) +
      '">' +
      '<button class="clear" type="button" data-clear aria-label="清空">' +
      U.icon('x', 13) +
      '</button></label>' +
      '<div class="chips list-chips" id="gdChips"></div></div>' +
      '<div id="gdBox"><div class="sk"></div><div class="sk"></div></div></div>';
    var box = document.getElementById('gdBox'),
      input = document.getElementById('gdQ'),
      sbox = document.getElementById('gdSearchBox'),
      chips = document.getElementById('gdChips');
    var loading = false,
      pendingQ = null;

    function paintChips() {
      var c = chipCounts(state.q.trim());
      var order = Object.keys(c.m).sort(function (a, b) {
        return Priority.cmp(a,b) || deptRank(a) - deptRank(b) || a.localeCompare(b, 'zh');
      });
      if (state.dept !== '全部' && !c.m[state.dept]) state.dept = '全部';
      var h =
        '<button class="chip' +
        (state.dept === '全部' ? ' on' : '') +
        '" type="button" data-dept="全部">全部<em>' +
        c.total +
        '</em></button>';
      order.forEach(function (d) {
        h +=
          '<button class="chip' +
          (state.dept === d ? ' on' : '') +
          '" type="button" data-dept="' +
          U.esc(d) +
          '">' +
          U.esc(d) +
          '<em>' +
          c.m[d] +
          '</em></button>';
      });
      chips.innerHTML = h;
    }
    function paintList() {
      var q = state.q.trim();
      var list = filtered(q, state.dept);
      var h =
        '<div class="count-line">' +
        (state.dept === '全部' ? '' : U.esc(state.dept) + ' · ') +
        '共 <b>' +
        list.length +
        '</b> 篇</div>';
      if (!list.length) {
        h += '<div class="empty"><b>没有找到匹配的指南</b>换个关键词，或切回「全部」科室。</div>';
      }
      list.forEach(function (d) {
        var sub = [d.d, d.s, d.k, d.y ? d.y + ' 年' : ''].filter(Boolean).join(' · ');
        h +=
          '<button class="lrow" type="button" data-go="' +
          U.esc(Router.make('gd', String(d.i))) +
          '">' +
          '<span class="lead">' +
          U.icon('book', 16) +
          '</span>' +
          '<span class="main"><span class="t">' +
          U.highlight(d.t, q) +
          '</span><span class="s">' +
          U.esc(sub) +
          '</span></span>' +
          '<span class="chev">' +
          U.icon('chev', 15) +
          '</span></button>';
      });
      box.innerHTML = h;
    }
    function paint() {
      paintChips();
      paintList();
    }
    function ensure() {
      if (Data.med().guides) {
        paint();
        return;
      }
      if (loading) return;
      loading = true;
      Data.load('guides-index')
        .then(function () {
          loading = false;
          paint();
          if (pendingQ != null) {
            state.q = pendingQ;
            pendingQ = null;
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
      pendingQ = state.q;
      ensure();
    }, 150);
    input.addEventListener('input', function () {
      sbox.classList.toggle('has-q', !!input.value);
      pendingQ = input.value || '';
      deb();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        state.q = input.value || '';
        ensure();
        input.blur();
      }
    });
    sbox.querySelector('[data-clear]').addEventListener('click', function () {
      input.value = '';
      state.q = '';
      pendingQ = '';
      sbox.classList.remove('has-q');
      ensure();
    });
    chips.addEventListener('click', function (e) {
      var c = e.target.closest('[data-dept]');
      if (!c || !Data.med().guides) return;
      state.dept = c.getAttribute('data-dept');
      paint();
    });
    ensure();
  }

  function renderDetail(el, iStr) {
    App.setChrome({ back: true, title: '指南详情', right: '<span class="pill-tag">全文</span>' });
    el.innerHTML =
      '<div class="page detail"><div class="sk" style="height:120px;border-radius:26px;margin-bottom:12px"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
    var idx = parseInt(iStr, 10);
    Data.load('guides-index')
      .then(function () {
        if (!el.isConnected) return;
        var arr = Data.med().guides || [];
        var d = null;
        for (var i = 0; i < arr.length; i++)
          if (+arr[i].i === idx) {
            d = arr[i];
            break;
          }
        if (!d) {
          el.innerHTML =
            '<div class="page"><div class="empty"><b>未找到该指南</b></div><div class="row-actions"><button class="btn" type="button" data-go="#/gd">返回指南列表</button></div></div>';
          return;
        }
        var h =
          '<div class="page detail"><div class="detail-hero"><span class="art" aria-hidden="true"></span>' +
          '<div class="overline">' +
          U.esc([d.d, d.s].filter(Boolean).join(' / ')) +
          '</div>' +
          '<h1>' +
          U.esc(d.t) +
          '</h1>' +
          '<div class="detail-meta">' +
          (d.k ? '<span class="tag">' + U.esc(d.k) + '</span>' : '') +
          (d.y ? '<span class="tag soft">' + U.esc(d.y) + ' 年</span>' : '') +
          (d.n ? '<span class="tag soft">约 ' + U.fmt(d.n) + ' 字</span>' : '') +
          '</div></div>' +
          '<div class="gd-source">来源文件：' +
          U.esc(d.f || '—') +
          '</div>' +
          '<div id="gdBody"><div class="sk"></div><div class="sk"></div><div class="sk" style="width:70%"></div></div>' +
          '<div class="dock"><button class="btn primary" type="button" id="gdCopy" disabled>' +
          U.icon('copy', 16) +
          '复制全文</button>' +
          '<button class="btn" type="button" data-go="#/gd">返回列表</button></div></div>';
        el.innerHTML = h;
        G.reading(el, { t: 'gd', k: String(d.i), n: d.t, s: [d.d, d.s, d.y].filter(Boolean).join(' · ') });
        var body = document.getElementById('gdBody');
        var fullText = '';
        Data.loadGuide(d.i)
          .then(function (text) {
            if (!body.isConnected) return;
            fullText = String(text || '').trim();
            var lines = fullText
              .split(/\n+/)
              .map(function (x) {
                return x.trim();
              })
              .filter(Boolean);
            var html = '<section class="sec-card"><div class="gd-text">';
            if (!lines.length) html += '<p>（暂无正文）</p>';
            lines.forEach(function (ln, k) {
              html += '<p' + (k === 0 ? ' class="gd-first"' : '') + '>' + U.esc(ln) + '</p>';
            });
            html += '</div></section>';
            body.innerHTML = html;
            const bar = document.createElement('div');
            bar.className = 'line findbar';
            bar.innerHTML = '<input type="search" placeholder="在本篇中查找" aria-label="在本篇中查找"><button class="btn mini">查找</button>';
            body.prepend(bar);
            const input = bar.firstElementChild, button = bar.lastElementChild;
            let hits = [], pos = -1, last = '';
            function findNext() {
              if (!input.value.trim()) return;
              if (last !== input.value) {
                last = input.value;
                body.querySelectorAll('.gd-text p').forEach(node => {
                  node.innerHTML = U.highlight(node.textContent, last.trim());
                });
                hits = body.querySelectorAll('mark');
                pos = -1;
              }
              if (!hits.length) return U.toast('本篇未找到匹配');
              pos = (pos + 1) % hits.length;
              button.textContent = (pos + 1) + '/' + hits.length;
              hits[pos].scrollIntoView({block:'center'});
            }
            button.onclick = findNext;
            input.onkeydown = event => {if (event.key === 'Enter') {event.preventDefault();findNext()}};
            input.oninput = () => {
              button.textContent = '查找';
              if(!input.value){last='';body.querySelectorAll('mark').forEach(node=>node.replaceWith(node.textContent))}
            };
            var cp = document.getElementById('gdCopy');
            cp.disabled = false;
            cp.addEventListener('click', function () {
              U.copy(d.t + '\n\n' + fullText, '已复制指南全文');
            });
          })
          .catch(function (e) {
            body.innerHTML = '<div class="empty"><b>正文加载失败</b>' + U.esc(Data.failMsg(e)) + '</div>';
          });
      })
      .catch(function (e) {
        el.innerHTML =
          '<div class="page"><div class="empty"><b>数据加载失败</b>' +
          U.esc(Data.failMsg(e)) +
          '</div></div>';
      });
  }

  App.register('gd', function (el, route) {
    if (route.arg !== '') renderDetail(el, route.arg);
    else renderList(el, route);
  });
})();
