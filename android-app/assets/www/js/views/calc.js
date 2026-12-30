/* 医学计算（12 个：评分 / 公式）：卡片列表 + 实时计算详情 */
(function () {
  var last = null;

  function defs() {
    return window.__MED__ && window.__MED__.calcDefs;
  }

  function renderList(el) {
    App.setChrome({ back: true, title: '医学计算', right: '<span class="pill-tag">12<em> 个</em></span>' });
    el.innerHTML =
      '<div class="page"><div id="calcGrid" class="calc-grid"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div></div>';
    var grid = document.getElementById('calcGrid');
    var D = defs();
    if (D) {
      paint();
      return;
    }
    Data.load('calc-defs')
      .then(function () {
        D = defs();
        paint();
      })
      .catch(function (e) {
        grid.innerHTML = '<div class="empty"><b>数据加载失败</b>' + U.esc(Data.failMsg(e)) + '</div>';
      });
    function paint() {
      var keys = Object.keys(D).sort((a,b)=>Priority.cmp(D[a],D[b]));
      var h =
        '<div class="count-line" style="grid-column:1/-1">共 <b>' +
        keys.length +
        '</b> 个工具 · 计分项实时汇总并给出分级解释</div>';
      keys.forEach(function (k) {
        var d = D[k];
        h +=
          '<button class="calc-card" type="button" data-go="' +
          U.esc(Router.make('calc', k)) +
          '">' +
          '<span class="ico">' +
          (d.ico || '🧮') +
          '</span>' +
          '<b>' +
          U.esc(d.name) +
          '</b><small>' +
          U.esc(d.desc || '') +
          '</small></button>';
      });
      grid.innerHTML = h;
    }
  }

  function fieldHtml(f) {
    if (f.t === 'check') {
      return (
        '<label class="frow"><input type="checkbox" data-f="' +
        U.esc(f.id) +
        '"><span class="flab">' +
        U.esc(f.label) +
        '</span>' +
        '<span class="fpts">' +
        (f.pts > 0 ? '+' + f.pts : f.pts) +
        ' 分</span></label>'
      );
    }
    if (f.t === 'select') {
      return (
        '<div class="frow"><span class="flab">' +
        U.esc(f.label) +
        '</span><select data-f="' +
        U.esc(f.id) +
        '"><option value="">— 请选择 —</option>' +
        (f.opts || [])
          .map(function (o) {
            return '<option value="' + U.esc(o[1]) + '">' + U.esc(o[0]) + '</option>';
          })
          .join('') +
        '</select></div>'
      );
    }
    if (f.t === 'radio') {
      return (
        '<div class="frow block"><span class="flab">' +
        U.esc(f.label) +
        '</span><div class="radiogroup" data-group="' +
        U.esc(f.id) +
        '">' +
        (f.opts || [])
          .map(function (o, i) {
            return (
              '<label class="ro"><input type="radio" name="rg-' +
              U.esc(f.id) +
              '" data-f="' +
              U.esc(f.id) +
              '" value="' +
              U.esc(o[1]) +
              '"><span>' +
              U.esc(o[0]) +
              '</span></label>'
            );
          })
          .join('') +
        '</div></div>'
      );
    }
    return (
      '<div class="frow"><span class="flab">' +
      U.esc(f.label) +
      '</span><input type="number" inputmode="decimal" step="any" data-f="' +
      U.esc(f.id) +
      '" placeholder="' +
      U.esc(f.ph || '') +
      '"></div>'
    );
  }

  function compute(D, def, panel) {
    var vals = {};
    panel.querySelectorAll('[data-f]').forEach(function (el) {
      var k = el.getAttribute('data-f');
      if (el.type === 'checkbox') vals[k] = el.checked;
      else if (el.type === 'radio') {
        if (el.checked) vals[k] = el.value;
      } else vals[k] = el.value;
    });
    var score, res;
    const missing = def.fields.some(
      (f) =>
        f.t !== 'check' &&
        (vals[f.id] == null ||
          vals[f.id] === '' ||
          (f.t === 'num' && (!Number.isFinite(+vals[f.id]) || +vals[f.id] <= 0))),
    );
    const clash = def === D.chads && vals.a2 && vals.a1;
    if (missing || clash || (def.fields.every((f) => f.t === 'check') && !panel.dataset.touched)) {
      last = null;
      panel.querySelector('.score').textContent = '待输入';
      panel.querySelector('.calc-level').hidden = true;
      panel.querySelector('.interpret').textContent = clash
        ? '年龄分组不可同时选择'
        : missing
          ? '请完整填写选项及有效正数'
          : '请核对各项，未勾选按否计';
      return;
    }

    if (typeof def.calc === 'function') {
      var r = def.calc(vals);
      if (r == null || !isFinite(r)) {
        res = { html: '请填写完整参数', scoreText: '—' };
        score = null;
      } else {
        score = r;
        try {
          res = def.interpret(r, vals, def);
        } catch (e) {
          score = null;
          res = { html: '计算未完成，请检查输入', scoreText: '—' };
        }
      }
    } else {
      var sum = 0;
      def.fields.forEach(function (f) {
        var v = vals[f.id];
        if (f.t === 'check') {
          if (v) sum += Number(f.pts) || 0;
        } else if (v !== '' && v != null) sum += Number(v) || 0;
      });
      score = sum;
      try {
        res = def.interpret(sum, vals, def);
      } catch (e) {
        score = null;
        res = { html: '计算未完成，请检查输入', scoreText: '—' };
      }
    }
    res = res || {};
    var box = panel.querySelector('#calcResult');
    if (box) {
      var shown = res.scoreText != null ? res.scoreText : score == null ? '—' : score;
      box.querySelector('.score').textContent = shown;
      var lv = box.querySelector('.calc-level');
      if (res.level) {
        lv.hidden = false;
        lv.className = 'calc-level ' + (res.cls || '');
        lv.textContent = res.level;
      } else lv.hidden = true;
      box.querySelector('.interpret').innerHTML = res.html || '请填写上方项目，结果将实时计算';
    }
    var plain = box.querySelector('.interpret').innerText.trim();
    last =
      score == null
        ? null
        : {
            name: def.name,
            score: res.scoreText != null ? res.scoreText : score,
            level: res.level || '',
            text: plain,
          };
  }

  function renderDetail(el, key) {
    App.setChrome({ back: true, title: '计算详情', right: '<span class="pill-tag">量表</span>' });
    el.innerHTML =
      '<div class="page detail"><div class="sk" style="height:110px;border-radius:26px;margin-bottom:12px"></div><div class="sk"></div><div class="sk"></div></div>';
    var boot = function () {
      var D = defs();
      if (!D) {
        Data.load('calc-defs')
          .then(function () {
            D = defs();
            paint(D);
          })
          .catch(function (e) {
            el.innerHTML =
              '<div class="page"><div class="empty"><b>数据加载失败</b>' +
              U.esc(Data.failMsg(e)) +
              '</div></div>';
          });
      } else paint(D);
    };
    function paint(D) {
      if (!el.isConnected) return;
      var def = Object.hasOwn(D, key) ? D[key] : null;
      if (!def) {
        el.innerHTML =
          '<div class="page"><div class="empty"><b>未找到该计算器</b></div><div class="row-actions"><button class="btn" type="button" data-go="#/calc">返回医学计算</button></div></div>';
        return;
      }
      var h =
        '<div class="page detail"><div class="detail-hero"><span class="art" aria-hidden="true"></span>' +
        '<div class="overline">医学计算 · ' +
        U.esc(def.ico || '🧮') +
        '</div>' +
        '<h1>' +
        U.esc(def.name) +
        '</h1>' +
        (def.desc ? '<p class="sub">' + U.esc(def.desc) + '</p>' : '') +
        '</div>';
      if (def.fields.every((f) => f.t === 'check'))
        h += '<button class="btn" id="zero">确认均不符合</button>';
      if (def.note) h += '<div class="calc-note">' + def.note + '</div>';
      h +=
        '<div id="calcPanel"><div class="calc-form">' +
        (def.fields || []).map(fieldHtml).join('') +
        '</div>' +
        '<div class="calc-result" id="calcResult"><div class="score">—</div><div class="calc-level" hidden></div>' +
        '<div class="interpret">请填写上方项目，结果将实时计算</div></div>' +
        '<div class="calc-actions"><button class="btn primary" type="button" id="calcCopy">' +
        U.icon('copy', 16) +
        '复制结果</button>' +
        '<button class="btn" type="button" id="calcReset">' +
        U.icon('refresh', 16) +
        '重置</button><button class="btn" id="toWrite">写回病历</button></div></div>' +
        '<div class="note-line">仅供参考，请核对输入与原始量表。</div></div>';
      el.innerHTML = h;
      var panel = document.getElementById('calcPanel');
      G.favorite(el.querySelector('.detail-hero'), {
        t: 'calc',
        k: key,
        n: def.name,
        s: def.desc || '医学计算',
      });
      if (el.querySelector('#zero'))
        el.querySelector('#zero').onclick = () => {
          if (panel.querySelector(':checked')) return U.toast('已有勾选，请先重置');
          panel.dataset.touched = '1';
          compute(D, def, panel);
        };
      document.getElementById('toWrite').onclick = () => {
        if (!last) return U.toast('请先完成计算');
        G.appendResult(last.name + '：' + last.score + ' ' + last.level);
      };
      panel.addEventListener('input', function (e) {
        panel.dataset.touched = '1';
        if (e.target && e.target.type === 'radio') {
          var g = e.target.closest('.radiogroup');
          if (g)
            g.querySelectorAll('.ro').forEach(function (r) {
              r.classList.toggle('on', !!r.querySelector('input:checked'));
            });
        }
        compute(D, def, panel);
      });
      panel.addEventListener('change', function () {
        compute(D, def, panel);
      });
      document.getElementById('calcReset').addEventListener('click', function () {
        renderDetail(el, key);
        U.toast('已重置');
      });
      document.getElementById('calcCopy').addEventListener('click', function () {
        if (!last) {
          U.toast('请先完成计算');
          return;
        }
        U.copy(
          last.name + '：' + last.score + (last.level ? '（' + last.level + '）' : '') + '\n' + last.text,
          '已复制计算结果',
        );
      });
      compute(D, def, panel);
    }
    boot();
  }

  App.register('calc', function (el, route) {
    if (route.arg !== '') renderDetail(el, route.arg);
    else renderList(el);
  });
})();
