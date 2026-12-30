/* G7 本地状态与阅读工具。工作区单键提交，失败不覆盖上次成功快照。 */
window.G = (() => {
  const e = U.esc,
    $ = (id) => document.getElementById(id),
    key = 'g7.workspace.1';
  const blank = () => ({
    v: 1,
    records: [],
    notes: [],
    tpl: {},
    stars: [],
    draft: null,
    course: null,
    dept: '',
  });
  let cache = blank(),
    raw = null,
    locked = false,
    events = new AbortController(),
    clean = [];
  function valid(d) {
    const strings = (a) => Array.isArray(a) && a.every((x) => typeof x === 'string');
    if (
      !d ||
      d.v !== 1 ||
      !Array.isArray(d.records) ||
      !Array.isArray(d.notes) ||
      !Array.isArray(d.stars) ||
      !d.tpl ||
      typeof d.tpl !== 'object' ||
      Array.isArray(d.tpl)
    )
      return false;
    if (
      !d.records.every((r) => r && typeof r.uid === 'string' && r.docs && strings(Object.values(r.docs))) ||
      new Set(d.records.map((r) => r.uid)).size !== d.records.length
    )
      return false;
    if (
      !d.notes.every(
        (r) => r && typeof r.text === 'string' && typeof r.name === 'string' && typeof r.id === 'string',
      )
    )
      return false;
    if (!d.stars.every((r) => r && /^(dr|rx|gd|sx|calc|library)$/.test(r.t) && typeof r.n === 'string'))
      return false;
    if (
      !Object.values(d.tpl).every(
        (x) =>
          x &&
          ['name', 'dept', 'cat', 'body', 'hint'].every(
            (k) => x[k] === undefined || typeof x[k] === 'string',
          ),
      )
    )
      return false;
    if (
      !Object.values(d.tpl).every(
        (t) =>
          t &&
          typeof t === 'object' &&
          (!t.sections || strings(t.sections)) &&
          (!t.custom ||
            (typeof t.name === 'string' &&
              typeof t.dept === 'string' &&
              strings(t.sections) &&
              typeof t.body === 'string')),
      )
    )
      return false;
    if (
      ![d.draft, d.course].every(
        (t) =>
          !t ||
          (['A', 'B', 'C'].includes(t.ver) &&
            [1, 2, 3].includes(t.step) &&
            Object.hasOwn(WritingData.course, t.type)),
      )
    )
      return false;
    return [d.draft, d.course].every(
      (t) =>
        !t ||
        (strings(t.pick) &&
          typeof t.raw === 'string' &&
          t.docs &&
          strings(Object.values(t.docs)) &&
          t.meta &&
          typeof t.meta === 'object'),
    );
  }
  function parse(x) {
    return JSON.parse(x, (k, v) => (['__proto__', 'constructor', 'prototype'].includes(k) ? undefined : v));
  }
  function unpack(v) {
    return typeof v === 'string' ? parse(v.startsWith('~Z~') ? Legacy.LZC.decompress(v.slice(3)) : v) : v;
  }
  function init() {
    try {
      raw = localStorage.getItem(key);
      if (raw !== null) {
        const d = unpack(raw);
        if (!valid(d)) throw Error();
        cache = d;
      }
    } catch {
      locked = true;
      U.toast('无法打开本地数据，已停止写入。请检查存储权限或备份。');
    }
    window.addEventListener('storage', (ev) => {
      if (ev.key === key || ev.key === null) {
        locked = true;
        U.toast('另一窗口更改了数据，请先复制未保存内容，再刷新');
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && !$('modal').hidden) $('modal').click();
    });
  }
  function save(p) {
    try {
      if (locked || localStorage.getItem(key) !== raw) throw Error('数据已变动或不可用，请备份后刷新');
      const next = { ...cache, ...p };
      if (!valid(next)) throw Error('数据格式不符');
      let v = JSON.stringify(next);
      if (v.length > 32000) {
        const z = Legacy.LZC.compress(v);
        if (z && z.length < v.length && Legacy.LZC.decompress(z) === v) v = '~Z~' + z;
      }
      localStorage.setItem(key, v);
      cache = next;
      raw = v;
      return true;
    } catch (err) {
      U.toast('未保存：' + (err.name === 'QuotaExceededError' ? '空间不足，请先导出备份' : err.message));
      return false;
    }
  }
  function leave() {
    for (const fn of clean.splice(0)) fn();
    events.abort();
    events = new AbortController();
    if (!$('modal').hidden) $('modal').click();
  }
  function optics(u) {
    const clamp=(v,d,min,max)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
    return {fog:clamp(u.frost,10,0,28), transparency:clamp(u.transparency,82,55,94)};
  }
  function appearance(u) {
    const r = document.documentElement;
    const {fog,transparency}=optics(u);
    r.style.setProperty('--opacity',(100-transparency)/100);
    r.style.setProperty('--fog',fog+'px');
    r.dataset.mode = u.mode || 'glass';
    r.dataset.wall = u.wall === 'poster' ? 'poster' : 'auto';
    if (r.dataset.wall === 'poster') {
      const src = (Walls[u.photo] || Walls[0])[1];
      r.style.setProperty('--photo', 'url("' + src + '")');
    } else r.style.removeProperty('--photo');
  }
  const opt = (v, t, sel) =>
    `<option value="${e(v)}" ${String(sel) === String(v) ? 'selected' : ''}>${e(t)}</option>`;
  const bt = (act, t, cl = '') => `<button class="btn ${cl}" data-do="${e(act)}">${t}</button>`;
  const tabs = (a, sel) =>
    '<div class="segments">' +
    a
      .map(([k, t]) => `<button class="${sel === k ? 'active' : ''}" data-go="#/${k}">${t}</button>`)
      .join('') +
    '</div>';
  function sheet(title, html, wire) {
    const m = $('modal');
    m.innerHTML = `<section class="sheet" role="dialog" aria-modal="true"><div class="line"><h3>${e(title)}</h3>${bt('close', '关闭', 'mini')}</div>${html}</section>`;
    m.hidden = false;
    m.classList.add('on');
    const panel = m.firstElementChild;
    const close = () => {
      if (!panel.isConnected) return;
      m.hidden = true;
      m.classList.remove('on');
      m.onclick = null;
      m.replaceChildren();
    };
    m.onclick = (ev) => {
      if (ev.target === m || ev.target.closest('[data-do="close"]')) close();
    };
    if (wire) wire(panel, close);
  }
  function bind(node, fn) {
    node.onclick = (ev) => {
      const b = ev.target.closest('[data-do]');
      if (b)
        Promise.resolve()
          .then(() => fn(b.dataset.do, b, ev))
          .catch((err) => U.toast(err.message));
    };
  }
  function favorite(host, item) {
    Store.pushRecent(item);
    const b = document.createElement('button');
    b.className = 'btn mini';
    const same = (r) => r.t === item.t && String(r.k) === String(item.k);
    const paint = () => {
      const on = cache.stars.some(same);
      b.innerHTML = U.icon('star', 15) + (on ? '已收藏' : '收藏');
      b.setAttribute('aria-pressed', on);
    };
    paint();
    b.onclick = () => {
      const a = cache.stars.filter((r) => !same(r));
      if (a.length === cache.stars.length) a.unshift(item);
      if (save({ stars: a })) paint();
    };
    host.append(b);
    if(host.matches('.tools') && host.closest('.reader')) readerMenu(host);
  }
  function readerMenu(host){
    const page=host.closest('.reader'), view=$('view');
    const bar=document.createElement('div');
    bar.className='readNav';
    bar.innerHTML='<button type="button">目录</button><button type="button" hidden>↑ 顶部</button>';
    host.after(bar);
    const [menu,top]=bar.children;
    const sync=()=>{top.hidden=view.scrollTop<120};
    sync();
    view.addEventListener('scroll',sync,{passive:true,signal:events.signal});
    top.onclick=()=>{view.scrollTop=0};
    menu.onclick=()=>{
      let nodes=[...page.querySelectorAll('h3,h4')].filter(h=>h.textContent.trim());
      const lines=[...page.querySelectorAll('.gd-text p')];
      if(lines.length){
        const step=Math.max(4,Math.ceil(lines.length/24));
        nodes=lines.filter((_,i)=>i%step===0);
      }
      if(!nodes.length)return U.toast('暂无可定位段落');
      sheet(lines.length?'段落导航':'目录',nodes.map((n,i)=>{
        const text=n.textContent.trim();
        return bt('section'+i,e((lines.length?'第 '+(lines.indexOf(n)+1)+' 段 · ':'')+text.slice(0,34)+(text.length>34?'…':'')),'full chapterLink');
      }).join(''),(panel,close)=>bind(panel,act=>{
        if(!act.startsWith('section')) return;
        const n=nodes[+act.slice(7)];
        close();
        view.scrollTop+=n.getBoundingClientRect().top-view.getBoundingClientRect().top-bar.offsetHeight-12;
      }));
    };
  }
  function reading(el, item) {
    if (!el.isConnected) return;
    App.setChrome({ bare: true });
    const page = el.querySelector('.detail'),
      dock = page.querySelector('.dock');
    page.classList.add('reader');
    dock.className = 'tools';
    page.prepend(dock);
    const back = dock.querySelector('[data-go]');
    if (back) {
      back.outerHTML = '<button class="btn mini" data-back>‹ 返回</button>';
      dock.prepend(dock.lastElementChild);
    }
    favorite(dock, item);
  }
  function appendResult(result) {
    if (!cache.draft) return U.toast('请先在文书中建立患者草稿');
    const d = cache.draft;
    const ks = Object.keys(d.docs);
    if (ks.length)
      return sheet(
        '写回病历',
        `<p>${e(d.meta.name || d.dx)} · ${e(result)}</p><select id="targetDoc">${opt('', '仅追加到原始资料', d.focus)}${ks.map((k) => opt(k, Documents.name(k), d.focus)).join('')}</select>${bt('write', '确认追加', 'primary full')}`,
        (p, close) =>
          bind(p, (a) => {
            if (a !== 'write' || d !== cache.draft) return;
            const k = $('targetDoc').value;
            const draft = k
              ? { ...d, docs: { ...d.docs, [k]: d.docs[k] + '\n\n' + result }, focus: k, step: 3 }
              : { ...d, smart:undefined, fieldEdits:undefined, raw: d.raw + '\n' + result, fold: false, step: 2 };
            if (save({ draft })) {
              close();
              Router.go('#/write');
            }
          }),
      );
    U.confirm({
      title: '追加到当前病历录入区？',
      text: (d.meta.name || d.dx || '未命名') + ' · ' + result + '。已生成正文不会自动改写。',
    }).then((ok) => {
      if (
        ok &&
        d === cache.draft &&
        save({ draft: { ...d, smart:undefined, fieldEdits:undefined, raw: [d.raw, result].filter(Boolean).join('\n'), step: 2, fold: false } })
      )
        Router.go('#/write');
    });
  }
  function download(blob, name) {
    if(window.AndroidBridge?.saveFile){
      const reader=new FileReader();
      reader.onerror=()=>U.toast('读取导出文件失败');
      reader.onload=()=>window.AndroidBridge.saveFile(name,reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    U.toast('已请求下载，请在本机下载目录确认');
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  return {
    init,
    leave,
    optics,
    appearance,
    blank,
    valid,
    storageInfo(test=false) {
      const temp = 'g7.check.' + Date.now() + Math.random();
      try {
        const stored = localStorage.getItem(key);
        if (locked || stored !== raw) return '工作区已锁定，请保留未保存内容后刷新';
        if(test){
          if(!valid(cache) || (stored!==null && !valid(unpack(stored)))) return '工作区格式异常';
          try {
            localStorage.setItem(temp,'ok');
            if(localStorage.getItem(temp)!=='ok') return '临时读写失败';
          } finally { localStorage.removeItem(temp); }
          return '格式校验通过 · 临时读写正常';
        }
        const kb=(stored || '').length/512;
        return kb>=1024 ? (kb/1024).toFixed(1)+' MB' : Math.ceil(kb)+' KB';
      } catch(err) {return err.name==='QuotaExceededError'?'空间不足，请先导出备份':'无法核验本机存储，请检查浏览器设置'}
    },
    save,
    parse,
    unpack,
    db: () => cache,
    signal: () => events.signal,
    onLeave: (f) => clean.push(f),
    e,
    $,
    opt,
    bt,
    tabs,
    sheet,
    bind,
    favorite,
    reading,
    appendResult,
    download,
    uid,
  };
})();
