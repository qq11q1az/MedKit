(() => {
  const { e, $, bt, bind, db, save } = G;
  let tab = 0,
    q = '',
    expanded = new Set();
  const fields = {
    icd: '编码',
    alias: '别名',
    key: '诊断要点',
    ddx: '鉴别',
    plan: '诊疗计划',
    trap: '易错点',
    pexam: '查体重点',
    sample: '范文（仅参考）',
    focus: '专科查体',
    redlines: '用药提示',
  };
  function disease(d) {
    return (
      `<p>${e(d.meta)}</p>` +
      d.content
        .map((x) => {
          const t = x.table;
          return (
            (x.h ? `<h3>${e(x.h)}</h3>` : '') +
            (x.list || []).map((y) => `<p>· ${e(y)}</p>`).join('') +
            (t
              ? '<div class="tablewrap"><table>' +
                [t.heads, ...t.rows]
                  .map((row) => '<tr>' + row.map((c) => '<td>' + e(c) + '</td>').join('') + '</tr>')
                  .join('') +
                '</table></div>'
              : '') +
            `<p>${e(x.text || x.note)}</p>`
          );
        })
        .join('')
    );
  }
  function clinical(x) {
    return Object.keys(fields)
      .map((k) =>
        x[k]
          ? `<h3>${fields[k]}</h3><div class="pre">${e(Array.isArray(x[k]) ? x[k].join('\n') : x[k])}</div>`
          : '',
      )
      .join('');
  }
  async function fileText(file) {
    if (file.size > 16000000) throw Error('文件过大，限 16 MB');
    const a = await file.arrayBuffer(),
      f = file.name.toLowerCase(),
      l = Legacy;
    if (/\.(docx|epub)$/.test(f)) {
      const z = await l.feedUnzip(a);
      const names = f.endsWith('docx')
        ? ['word/document.xml']
        : Object.keys(z).filter((x) => /\.x?html?$/i.test(x));
      let out = '';
      for (const k of names) {
        if (!z[k]) throw Error('未找到正文');
        const v = await l.feedEntryText(z[k]);
        out += (k.endsWith('.xml') ? l.feedXmlToText(v) : l.feedHtmlToText(v)) + '\n';
        if (out.length > 1000000) throw Error('正文超过 100 万字，请分段导入');
      }
      return out;
    }
    if (!/\.(txt|md|html?|csv)$/.test(f)) throw Error('请先转换为文本或 DOCX');
    const t = l.feedDecode(a);
    return /\.html?$/.test(f) ? l.feedHtmlToText(t) : t;
  }
  function editNote(note = {}) {
    G.sheet(
      '添加本地资料',
      `<input id="nt" placeholder="标题" value="${e(note.name)}"><input id="nf" type="file" accept=".txt,.md,.csv,.docx,.epub,.html"><textarea id="nc" rows="10" placeholder="粘贴文本，或导入文件后在此核对">${e(note.text)}</textarea>${bt('save', '保存到本机', 'primary full')}`,
      (p, close) => {
        const t = $('nt'),
          c = $('nc'),
          f = $('nf');
        f.onchange = async () => {
          const file = f.files[0];
          if (!file) return;
          try {
            f.disabled = true;
            c.value = await fileText(file);
            t.value = file.name;
          } catch (err) {
            U.toast(err.message);
          } finally {
            f.disabled = false;
          }
        };
        bind(p, (a) => {
          if (a !== 'save' || f.disabled) return;
          if (!c.value.trim() || !t.value.trim()) return U.toast('请填写标题和正文');
          const notes = [
            { id: note.id || G.uid(), name: t.value, text: c.value },
            ...db().notes.filter((n) => n.id !== note.id),
          ];
          if (save({ notes })) {
            close();
            q = '';
            Router.refresh();
          }
        });
      },
    );
  }
  App.register('library', async (el, r) => {
    App.setChrome({ title: '疾病诊治策略', back: true });
    el.innerHTML = '<div class="sk"></div>';
    const [book, dis, calc] = await Promise.all([
      Data.load('strategy'),
      Data.load('disease'),
      Data.load('calc-defs'),
    ]);
    if (!el.isConnected) return;
    const blocks = [
      book.map((g, i) => [
        g.c,
        g.d.map(([n, s, p], j) => ({
          id: 'b' + i + '-' + j,
          n,
          s,
          full: p.map((x) => x[1]).join(' '),
          body: () =>
            p
              .map(([k, v]) =>
                ['h', 't'].includes(k) ? `<h3>${e(v)}</h3>` : `<p>${k === 'l' ? '· ' : ''}${e(v)}</p>`,
              )
              .join(''),
        })),
      ]),
      Object.entries(dis).map(([n, l]) => [
        n,
        l.map((d) => ({
          id: 'd' + d.id,
          n: d.name,
          full: JSON.stringify(d.content),
          body: () => disease(d),
        })),
      ]),
      Object.entries(CLIN_DEPT).map(([k, t]) => [
        t.name,
        Object.entries(CLIN_DX)
          .filter(([, x]) => x.dept === k)
          .map(([n, x]) => ({ id: 'c' + n, n, s: x.alias.join(' '), body: () => clinical(x) + clinical(t) })),
      ]),
      [
        [
          '我的资料',
          db().notes.map((x) => ({
            id: 'n' + x.id,
            n: x.name,
            s: x.text,
            note: x,
            body: () => `<div class="pre">${e(x.text)}</div>`,
          })),
        ],
      ],
      [
        [
          '病程文书范例',
          Object.entries(DocExamples).map(([k, t]) => ({
            id: 'sample-' + k,
            n: WritingData.course[k].name,
            example: true,
            full: t,
            body: () =>
              `<small>原版范例，仅供了解书写结构，不可作为患者资料。</small><p>${e(Legacy.feedHtmlToText(t))}</p>`,
          })),
        ],
        ['量表与公式', Object.entries(calc).map(([k, t]) => ({ id: k, n: t.name, s: t.desc, calc: true }))],
      ],
    ];
    if (!r.arg && db().dept) blocks.forEach((groups,i)=>{
      const first=[], rest=[];
      for(const [name,items] of groups){
        const yes=[],no=[];
        for(const x of items)(Priority.hit(name)||Priority.hit(x)?yes:no).push(x);
        if(yes.length)first.push(['本科室 · '+name,yes.sort(Priority.cmp)]);
        if(no.length)rest.push([name,no]);
      }
      blocks[i]=first.concat(rest);
    });
    if (r.arg) {
      const item = blocks
        .flat()
        .flatMap((g) => g[1])
        .find((x) => x.id === r.arg);
      if (!item || item.calc) {
        el.innerHTML = '<div class="empty">资料不存在</div>';
        return;
      }
      App.setChrome({ bare: true });
      el.innerHTML = `<div class="reader"><div class="tools"><button class="btn" data-back>‹ 返回</button>${bt('copy', '复制全文')}${item.example ? bt('word', '导出范例') : ''}${item.note ? bt('edit', '编辑') + bt('del', '删除') : ''}</div><article><h2>${e(item.n)}</h2>${item.body()}</article></div>`;
      if (!item.note) G.favorite(el.querySelector('.tools'), { t: 'library', k: r.arg, n: item.n });
      bind(el, async (a) => {
        if (a === 'word') Documents.choose({ 范例: el.querySelector('article').innerText });
        if (a === 'copy') U.copy(el.querySelector('article').innerText);
        if (a === 'edit') editNote(item.note);
        if (
          a === 'del' &&
          (await U.confirm({ title: '删除本地资料？', danger: true })) &&
          save({ notes: db().notes.filter((x) => x.id !== item.note.id) })
        )
          Router.go('#/library', true);
      });
      return;
    }
    el.innerHTML = `<div class="segments">${['策略手册', '病种策略', '全科知识', '本地资料', '文书量表'].map((x, i) => bt('switch' + i, x, tab === i ? 'active' : '')).join('')}</div><input type="search" id="lq" value="${e(q)}" placeholder="搜索名称、分类或首字母">${tab === 3 ? bt('add', '＋ 导入资料', 'full') : ''}<div id="chapters"></div>`;
    function list() {
      const v = q.trim().toLowerCase(),
        words = medExpand(v);
      el.querySelector('#chapters').innerHTML =
        blocks[tab]
          .map(([name, l], i) => {
            const a = l.filter(
              (x) =>
                !v ||
                words.some((term) => [name, x.n, x.s, x.full].join(' ').toLowerCase().includes(term)) ||
                V8PY.match(x.n, v),
            );
            return !a.length
              ? ''
              : `<details class="panel" data-section="${db().dept}-${tab}-${i}" ${v || tab === 3 || expanded.has(db().dept+'-'+tab + '-' + i) ? 'open' : ''}><summary>${e(name)} · ${a.length}</summary>${a.map((x) => `<button class="strip" data-go="${Router.make(x.calc ? 'calc' : 'library', x.id)}"><span>${e(x.n)}</span>›</button>`).join('')}</details>`;
          })
          .join('') || '<div class="empty">暂无匹配资料</div>';
    }
    el.addEventListener(
      'toggle',
      (ev) => {
        const n = ev.target;
        if (!q && n.dataset.section) expanded[n.open ? 'add' : 'delete'](n.dataset.section);
      },
      true,
    );
    $('lq').oninput = (ev) => {
      q = ev.target.value;
      list();
    };
    bind(el, (a) => {
      if (a === 'add') editNote();
      if (a.startsWith('switch')) {
        tab = +a.slice(-1);
        q = '';
        Router.refresh();
      }
    });
    list();
  });
})();
