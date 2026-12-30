window.Cases = (() => {
  const { e, $, bt, opt, tabs, bind, sheet, db, save } = G,
    W = WritingData;
  const nav = (k) =>
    tabs(
      [
        ['archive', '病例档案'],
        ['template', '模板管理'],
      ],
      k,
    );
  const chrome = () => App.setChrome({ bare: true, tab: true, tabPage: 'archive' });
  const attrs = {
    name: '姓名或代号',
    id: '住院号',
    gender: '性别',
    age: '年龄',
    dept: '科室',
    bed: '床号',
    admitDate: '入院日期',
    dischargeDate: '出院日期',
    diagnosis: '诊断',
  };
  const uid = G.uid;
  let q = '',
    status = '全部',
    filter = '',
    dept = '',
    open = new Set(),
    manage = false;
  function list() {
    const d = Data.med().tpl.tplAll;
    const out = Object.entries(d.x).map(([name, v]) => ({
      id: 'dx:' + name,
      name,
      dept: v[0],
      cat: 'admission',
      sections: d.f,
      body: d.f.map((h, i) => h + '：' + v[i + 2]).join('\n\n'),
      hint: d.b.sections.map((s) => s.h + '：' + s.req).join('\n'),
    }));
    for (const t of W.templates) {
      out.push({
        id: t.id,
        name: t.name,
        dept: t.tplKey && !['generic', 'gx'].includes(t.tplKey) ? 'cardio' : 'general',
        cat: t.cat,
        family: t.tplKey,
        sections: t.sections.map((s) => s.h),
        body: t.sections
          .map(
            (s) =>
              s.h + '：' + s.req + (s.ban ? '\n注意：' + s.ban : '') + (s.extraReq ? '\n' + s.extraReq : ''),
          )
          .join('\n\n'),
        hint: [t.scope, t.timeLimit, ...(t.pitfalls || []), t.sample ? '示例（不自动填入）\n' + t.sample : '']
          .filter(Boolean)
          .join('\n'),
      });
    }
    const a = db().tpl;
    return out
      .map((t) => ({ ...t, ...a[t.id], id: t.id, changed: !!a[t.id] }))
      .concat(
        Object.entries(a)
          .filter(([, x]) => x.custom)
          .map(([id, x]) => ({ ...x, id })),
      );
  }
  const depts = () => [...Data.med().tpl.tplAll.d, ['general', '通用文书']];
  function deptOpts(sel) {
    return depts().sort(([a],[b])=>Number(b===db().dept)-Number(a===db().dept))
      .map(([k, t]) => opt(k, t, sel))
      .join('');
  }
  function apply(t) {
    if (t.off) return U.toast('请先启用此模板');
    Writer.use(t);
  }
  function edit(t, group) {
    const isNew = !t;
    t = t || {
      id: 'u' + uid(),
      name: '',
      custom: true,
      dept: group || db().dept || 'general',
      cat: 'admission',
      sections: ['主诉', '现病史', '既往史', '体格检查', '辅助检查', '初步诊断'],
      body: '',
    };
    const cats = {
      admission: '入院记录',
      ...Object.fromEntries(Object.entries(W.course).map(([k, v]) => [k, v.name])),
    };
    sheet(
      isNew ? '新建模板' : '编辑模板',
      `<label>模板名称<input id="tn" value="${e(t.name)}"></label><label>科室<select id="td">${deptOpts(t.dept)}</select></label><label>文书类型<select id="tt" ${!t.custom ? 'disabled' : ''}>${opt(t.cat, cats[t.cat] || t.cat, t.cat)}${Object.entries(
        cats,
      )
        .filter(([k]) => k !== t.cat)
        .map(([k, v]) => opt(k, v))
        .join(
          '',
        )}</select></label><label>生成小节（每行一个）<textarea id="ts" rows="4">${e(t.sections.join('\n'))}</textarea></label><label>书写要求与参考范文<textarea rows="7" id="tb">${e(t.body)}</textarea></label><div class="actions">${bt('ai', 'AI 改进')}${bt('save', '保存', 'primary')}</div>`,
      (p, close) => {
        const b = $('tb');
        bind(p, async (a) => {
          if (a === 'ai') {
            return Assistant.suggest(b, '优化文书模板的结构与书写要求，不补充病例事实。');
          }
          if (a !== 'save') return;
          const name = $('tn').value.trim(),
            sections = $('ts')
              .value.split('\n')
              .map((x) => x.trim())
              .filter(Boolean);
          if (!name || !sections.length) return U.toast('请填写名称和小节');
          const patch = {
            ...db().tpl[t.id],
            name,
            sections,
            dept: $('td').value,
            cat: $('tt').value,
            body: b.value,
            custom: !!t.custom,
          };
          if (save({ tpl: { ...db().tpl, [t.id]: patch } })) {
            close();
            open.add(patch.dept);
            dept = '';
            filter = '';
            Router.refresh();
          }
        });
      },
    );
  }
  let prevDept;
  App.register('template', async (el) => {
    if(prevDept!==db().dept){dept='';prevDept=db().dept;}
    chrome();
    await Data.load('tpl');
    if (!el.isConnected) return;
    el.innerHTML = `<div class="work">${nav('template')}<input type="search" id="tq" placeholder="搜索模板名称、病种或首字母" value="${e(filter)}"><div class="actions">${bt('add', '＋ 新建模板')}${bt('manage', manage ? '收起全部' : '管理模板')}</div><select id="tf">${opt('', '全部科室', dept) + deptOpts(dept)}</select><div id="tree"></div></div>`;
    const tree = $('tree'),
      a = list();
    function draw() {
      const f = filter.trim().toLowerCase();
      tree.innerHTML =
        depts()
          .sort(([i], [j]) => Number(j === db().dept) - Number(i === db().dept))
          .map(([k, n]) => {
            if (dept && dept !== k) return '';
            const rows = a
              .map((t, i) => ({ t, i }))
              .filter(
                ({ t }) =>
                  t.dept === k && (!f || (n + t.name).toLowerCase().includes(f) || V8PY.match(t.name, f)),
              );
            if (!rows.length) return '';
            return `<details data-dept="${k}" class="panel compact" ${open.has(k) || dept || f ? 'open' : ''}><summary>${e(n)}　${rows.length}</summary>${rows.map(({ t, i }) => `<div class="trow"><button data-do="show.${i}">${e(t.name)}${t.changed ? ' · 已改' : ''}</button>${bt('edit.' + i, U.icon('pen', 15), 'link')}${!t.custom ? bt('restore.' + i, '↺', 'link') : bt('delete.' + i, '删', 'link')}${bt('show.' + i, '预览', 'link')}${bt('toggle.' + i, t.off ? '停' : '启', t.off ? 'link' : 'link enabled')}</div>`).join('')}${bt('add.' + k, '＋ 添加病种', 'link')}</details>`;
          })
          .join('') || '<div class="empty">没有匹配模板</div>';
      tree.querySelectorAll('button').forEach((b) => {
        const key = b.dataset.do.split('.')[0];
        b.title =
          { edit: '编辑', restore: '还原', delete: '删除', toggle: '切换启停', show: '预览' }[key] ||
          '添加病种';
        b.setAttribute('aria-label', b.title + ' ' + b.textContent);
      });
    }
    tree.addEventListener(
      'toggle',
      (ev) => {
        const n = ev.target;
        if (!filter && !dept && n.dataset.dept) open[n.open ? 'add' : 'delete'](n.dataset.dept);
      },
      true,
    );
    $('tq').oninput = (ev) => {
      filter = ev.target.value;
      draw();
    };
    $('tf').onchange = (ev) => {
      dept = ev.target.value;
      draw();
    };
    bind(el, async (act) => {
      const [k, i] = act.split('.'),
        t = a[i];
      if (k === 'manage') {
        manage = !manage;
        tree.querySelectorAll('details').forEach((d) => (d.open = manage));
        el.querySelector('[data-do=manage]').textContent = manage ? '收起全部' : '管理模板';
        return;
      }
      if (k === 'add') return edit(null, i);
      if (k === 'edit') return edit(t);
      if (k === 'show')
        return sheet(
          t.name,
          `<small>仅供参考，不自动写入示例中的患者事实。</small><p class="pre">${e(t.body)}</p>${t.hint ? `<details><summary>适用范围与书写提示</summary><p class="pre">${e(t.hint)}</p></details>` : ''}<div class="actions">${bt('edit', '编辑')}${bt('apply', '套用', 'primary')}</div>`,
          (p, close) =>
            bind(p, (x) => {
              if (x === 'edit') {
                close();
                edit(t);
              }
              if (x === 'apply') {
                close();
                apply(t);
              }
            }),
        );
      const p = { ...db().tpl };
      if (k === 'toggle') p[t.id] = { ...p[t.id], off: !t.off };
      else if (
        await U.confirm({
          title: k === 'delete' ? '删除自定义模板？' : '还原内置模板？',
          text: t.name,
          danger: true,
        })
      )
        delete p[t.id];
      else return;
      if (save({ tpl: p })) Router.refresh();
    });
    draw();
  });
  function commit(r) {
    const a = db().records.filter((x) => x.uid !== r.uid);
    return save({ records: [{ ...r, at: Date.now() }, ...a] });
  }
  function record(el, r) {
    const entries = Object.entries(r.docs);
    el.innerHTML = `<div class="work"><div class="line"><button data-back>‹ 病例档案</button>${bt('del', '删除', 'mini')}</div><details class="panel patient"><summary><b>${e(r.name)}</b><span>${e([r.id && '住院号 '+r.id,r.dept].filter(Boolean).join(' · '))}</span><em>${e(r.status)}</em></summary><div>${Object.entries(
      attrs,
    )
      .map(([k, n]) => `<div>${n}：${e(r[k] || '—')}</div>`)
      .join(
        '',
      )}状态：${e(r.status)}</div></details><div class="actions">${bt('continue', '继续书写', 'primary')}${bt('copy', '复制全部')}${bt('word', '导出 Word')}</div>${entries.map(([k, v], i) => `<div class="paper"><div class="line"><b>${e(Documents.name(k))}</b>${bt('cp.' + i, '复制', 'mini')}</div><div class="pre">${e(v)}</div></div>`).join('')}</div>`;
    bind(el, async (a) => {
      if (
        a === 'del' &&
        (await U.confirm({ title: '删除此病例及其归档文书？', text: '独立草稿不会删除。', danger: true }))
      ) {
        if (save({ records: db().records.filter((x) => x.uid !== r.uid) })) Router.go('#/archive', true);
      } else if (a === 'copy') Documents.copyAll(r.docs);
      else if (a.startsWith('cp.')) U.copy(entries[+a.split('.')[1]][1]);
      else if (a === 'word') Documents.choose(r.docs);
      else if (a === 'continue') Writer.resume(r);
    });
  }
  let sortBy='recent';
  function admission(value) {
    const m=String(value||'').match(/^(\d{4})[-./年](\d{1,2})[-./月](\d{1,2})/);
    if(!m)return 0;
    const date=new Date(+m[1],+m[2]-1,+m[3]);
    return date.getMonth()===+m[2]-1 && date.getDate()===+m[3]?date.getTime():0;
  }
  function compare(a,b){
    const specialty=Priority.cmp(a,b);if(specialty)return specialty;
    const pin=Number(!!b.pinned)-Number(!!a.pinned);
    if(pin)return pin;
    if(sortBy!=='recent'){
      const x=admission(a.admitDate),y=admission(b.admitDate);
      if(!x||!y)return Number(!!y)-Number(!!x);
      if(x!==y)return sortBy==='newer'?y-x:x-y;
    }
    return (b.at||0)-(a.at||0);
  }
  function editCard(r, paint) {
    const fields = {...attrs,status:'状态'};
    sheet('编辑病例', `<label class="pinCase"><input type="checkbox" id="pinCase" ${r.pinned?"checked":""}> 置顶此病例</label><div class="caseFields">${Object.entries(fields).map(([k,label]) =>
      `<label>${label}${k==='status' ? `<select name="status">${['住院中','已出院'].map(x=>opt(x,x,r.status)).join('')}</select>` :
      `<input name="${k}" autocomplete="off" value="${e(r[k] ?? '')}">`}</label>`).join('')}</div>
      <small>仅修改档案信息，不改动文书正文及独立草稿。</small>
      <div class="actions">${bt('removeCard','删除病例','danger')}${bt('saveCard','保存修改','primary')}</div>`,
      (panel,close)=>bind(panel,async action=>{
        if(action==='removeCard'){
          close();
          const ok=await U.confirm({title:'删除病例及其归档文书？',text:[r.name,r.id].filter(Boolean).join(' · ')+'。独立草稿会保留。',ok:'删除',danger:true});
          if(ok && save({records:db().records.filter(x=>x.uid!==r.uid)})){paint();U.toast('已删除病例')}
        } else if(action==='saveCard'){
          const patch=Object.fromEntries([...panel.querySelectorAll('[name]')].map(n=>[n.name,n.value.trim()]));
          patch.pinned=$('pinCase').checked;
          if(!patch.name) return U.toast('请输入姓名或代号');
          if(patch.id && db().records.some(x=>x.uid!==r.uid && x.id===patch.id)) return U.toast('住院号已存在');
          if(save({records:db().records.map(x=>x.uid===r.uid?{...x,...patch,at:Date.now()}:x)})){
            close();paint();U.toast('病例已更新');
          }
        }
      }));
  }
  function cardGestures(list,paint){
    let timer, press, blocked;
    function cancel(){clearTimeout(timer);press=null}
    function openCard(card){
      cancel();
      const r=db().records.find(x=>x.uid===card.dataset.uid);
      if(!r || !card.isConnected || !$('modal').hidden) return;
      blocked=card;
      editCard(r,paint);
    }
    list.onpointerdown=ev=>{
      cancel();
      const card=ev.target.closest('.record');
      if(!card || !ev.isPrimary || ev.button!==0) return;
      blocked=null;
      press={x:ev.clientX,y:ev.clientY,id:ev.pointerId};
      card.setPointerCapture(ev.pointerId);
      timer=setTimeout(()=>openCard(card),500);
    };
    list.onpointermove=ev=>{
      if(press && ev.pointerId===press.id && Math.hypot(ev.clientX-press.x,ev.clientY-press.y)>10){
        blocked=ev.target.closest('.record');cancel();
      }
    };
    list.onpointerup=list.onpointercancel=list.onlostpointercapture=cancel;
    list.oncontextmenu=ev=>{
      const card=ev.target.closest('.record');
      if(card){ev.preventDefault();if(card!==blocked || ev.pointerType!=='touch') openCard(card)}
    };
    list.addEventListener('click',ev=>{
      if(blocked && blocked.contains(ev.target) && ev.detail!==0){ev.preventDefault();ev.stopPropagation()}
    },true);
    list.onkeydown=ev=>{
      if(ev.key==='F2' && ev.target.closest('.record')){ev.preventDefault();openCard(ev.target.closest('.record'))}
    };
  }
  App.register('archive', (el, r) => {
    chrome();
    const item = db().records.find((x) => x.uid === r.arg);
    if (item) return record(el, item);
    el.innerHTML = `<div class="work">${nav('archive')}<div class="line"><input type="search" id="aq" value="${e(q)}" placeholder="搜索姓名、住院号或诊断">${bt('new', '＋ 新建病历', 'mini')}</div><div class="segments">${['全部', '住院中', '已出院'].map((k) => bt(k, k, k === status ? 'active' : '')).join('')}</div><div class="line archiveOrder"><small id="caseCount"></small><select aria-label="病例排序" id="caseSort">${opt('recent','最近更新',sortBy)+opt('newer','入院从新到旧',sortBy)+opt('older','入院从旧到新',sortBy)}</select></div><div id="alist"></div></div>`;
    function paint() {
      $('alist').innerHTML =
        db()
          .records.filter(
            (x) =>
              (status === '全部' || x.status === status) &&
              [x.name, x.id, x.diagnosis, x.dept].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
          ).sort(compare)
          .map(
            (x) =>
              `<button class="panel full record" data-uid="${e(x.uid)}" title="长按或右键编辑、删除" data-go="${Router.make('archive', x.uid)}"><div class="line"><b>${x.pinned?'<span class="pinned">置顶</span> ':''}${e(x.name || '未命名')}</b><small>${e(x.status)}</small></div><div class="two"><span>住院号：${e(x.id || '—')}</span><span>诊断：${e(x.diagnosis || '—')}</span><span>${e(x.gender || '—')} · ${e(x.age || '—')} 岁</span><span>入院：${e(x.admitDate || '—')}</span><span>文书：${Object.keys(x.docs).length} 份</span></div></button>`,
          )
          .join('') || '<div class="empty">暂无符合条件的病例</div>';
      $('caseCount').textContent='共 '+$('alist').querySelectorAll('.record').length+' 份';
    }
    $('caseSort').onchange=ev=>{sortBy=ev.target.value;paint()};
    if(db().records.length){
      try{
        if(!localStorage.getItem('g7.cardHint')){
          U.toast('长按或右键病例，可编辑、置顶或删除');
          localStorage.setItem('g7.cardHint','1');
        }
      }catch{}
    }
    cardGestures($('alist'),paint);
    $('aq').oninput = (ev) => {
      q = ev.target.value;
      paint();
    };
    bind(el, (a) => {
      if (a === 'new') return Writer.fresh();
      status = a;
      Router.refresh();
    });
    paint();
  });
  return { list, attrs, commit, deptOpts, depts };
})();
