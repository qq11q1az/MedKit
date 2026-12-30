(() => {
  const { e, $, bt, bind } = G;
  const cards = [
    ['rx', 'clipboard', '疾病诊疗'],
    ['sx', 'steth', '症状鉴别'],
    ['dr', 'pill', '药品查询'],
    ['gd', 'book', '指南查询'],
    ['calc', 'calc', '心内计算器'],
    ['library', 'layers', '疾病诊治策略'],
  ];
  let q = '', terms=[];
  function remember(v){
    v=v.trim();
    if(v && v.length<=36) terms=[v,...terms.filter(x=>x!==v)].slice(0,6);
  }
  function history(list, title, icon, k) {
    return `<section class="panel smallList"><div class="line"><b>${U.icon(icon, 15)} ${title}</b>${list.length > 0 ? bt(k, '全部', 'link') : ''}</div>${list.length ? links(list.slice().sort(Priority.cmp).slice(0, 2)) : '<small>暂无记录</small>'}</section>`;
  }
  const links = (a) =>
    a.slice().sort(Priority.cmp)
      .map(
        (r) =>
          `<button class="strip" data-go="${e(Router.make(r.t, r.k))}"><span>${e(r.n)}</span>${U.icon('chev', 13)}</button>`,
      )
      .join('');
  App.register('hub', (el, route) => {
    q = route.query.q ?? q;
    App.setChrome({ bare: true, tab: true, tabPage: 'hub' });
    el.innerHTML = `<div class="home"><div class="line"><h1>速查</h1>${bt('ai', '✧ &nbsp;AI 助手', 'capsule')}</div>
   <label class="search">${U.icon('search', 20)}<input id="hubQ" type="search" value="${e(q)}" placeholder="搜索速查内容" autocomplete="off"><button data-do="reset" aria-label="清空搜索">${U.icon('x', 16)}</button></label>
   <div id="suggestions" class="panel suggestions" hidden></div><div id="hits" hidden></div><div id="board"><div class="six">${cards.map(([k, i, n]) => `<button data-go="#/${k}" class="panel"><i>${U.icon(i, 23)}</i><span>${n}</span></button>`).join('')}</div>
   <div class="two">${history(G.db().stars, '收藏', 'star', 'stars')}${history(Store.recent(), '近期浏览', 'refresh', 'recent')}</div></div></div>`;
    const input = $('hubQ'),
      res = $('hits'),
      main = $('board');
    const hints=$('suggestions');
    if(G.db().dept)Data.load('tpl').catch(()=>{});
    function suggest(){
      const key=G.db().dept;
      const own=Object.entries(Data.med().tpl?.tplAll.x||{}).filter(([,a])=>a[0]===key).map(([n])=>n).filter(n=>n.length<=10).slice(0,3);
      const common=[...new Set([...own,...['高血压','胸痛','糖尿病','发热','咳嗽'].sort(Priority.cmp)])].slice(0,5);
      const chips=arr=>arr.map(word=>`<button data-do="term">${e(word)}</button>`).join('');
      hints.innerHTML=`${terms.length?`<div class="line">本次搜索 ${bt('forget','清空','link')}</div>${chips(terms.slice().sort(Priority.cmp))}`:''}<div class="line">常用搜索</div>${chips(common)}`;
      hints.hidden=!!input.value.trim();
    }
    input.onfocus=suggest;
    el.addEventListener('focusout',()=>setTimeout(()=>{
      if(document.activeElement!==input&&!hints.contains(document.activeElement)) hints.hidden=true;
    },120));
    el.addEventListener('click',ev=>{
      if(ev.target.closest('#hits [data-go]')) remember(input.value);
      if(!ev.target.closest('#suggestions,.search')) hints.hidden=true;
    },true);
    let seq = 0;
    async function lookup() {
      const v = input.value.trim(),
        id = ++seq;
      q = input.value;
      if(v) hints.hidden=true;
      else if(document.activeElement===input) suggest();
      main.hidden = !!v;
      res.hidden = !v;
      el.querySelector('[data-do=reset]').hidden = !v;
      if (!v) return;
      res.innerHTML = '<div class="sk"></div>';
      const groups = [
        ['gd', '临床指南', 'guides-index', Search.guides],
        ['rx', '疾病诊疗', 'rx', Search.rx],
        ['sx', '症状鉴别', 'sx', Search.sx],
        ['dr', '药品查询', 'drugs', Search.drugs],
      ];
      const results = await Promise.all(groups.map(async ([type,label,src,search])=>{
        try {
          await Data.load(src);
          return {type,label,...search(v,4)};
        } catch { return {type,label,error:true}; }
      }));
      if(id!==seq || !el.isConnected)return;
      const first=[],rest=[];
      for(const {type,label,items,total,error} of results){
        if(error){rest.push(`<p id="jump-${type}">${label}载入失败 ${bt('retry','重试')}</p>`);continue;}
        if(!total || !items.length) continue;
        const n=items.filter(x=>Priority.hit(x.d)).length;
        const section=(rows,own,anchor)=>`<section ${anchor?'id="jump-'+type+'"':''}><div class="line"><b>${label}${own?' · 本科室':''}</b><small>${anchor?'共 '+total+' 条':''} ${anchor&&total>4?`<button data-go="${Router.make(type,'',{q:v})}">全部 ›</button>`:''}</small></div>
          ${rows.map(({d,idx})=>`<button class="strip" data-go="${Search.routeFor(type,d,idx)}"><span>${U.highlight(type==='gd'?d.t:d.n,v)}</span><small>${e(U.space(d.d||d.c||d.sec||''))}</small>›</button>`).join('')}</section>`;
        if(n)first.push(section(items.slice(0,n),true,true));
        if(!n||n<items.length)rest.push(section(items.slice(n),false,!n));
      }
      const out=first.concat(rest);
      if(!out.length){
        res.replaceChildren();
        res.hidden=true;
        main.hidden=false;
        return;
      }
      res.innerHTML =
        '<div class="segments">' +
        results.filter(r=>r.total && r.items?.length).map(({type:k,label:n}) => bt('jump-' + k, n, 'link')).join('') +
        '</div><div class="panel">' +
        out.join('') +
        '</div>';
    }
    const run = U.debounce(() => {
      if (input.isConnected) lookup();
    }, 160);
    input.oninput = () => {
      q = input.value;
      seq++;
      if (!q) lookup();
      else run();
    };
    input.onkeydown = (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing) {
        remember(input.value);
        lookup();
        input.blur();
      }
    };
    bind(el, (act, b) => {
      if(act==='term'){input.value=b.textContent;remember(input.value);input.blur();lookup();return}
      if(act==='forget'){terms=[];input.focus();suggest();return}
      if (act === 'reset') {
        input.value = '';
        lookup();
        input.focus();
      } else if (act === 'retry') lookup();
      else if (act === 'ai') Assistant.open();
      else if (act.startsWith('jump-')) {
        $(act).scrollIntoView({ block: 'start' });
        $(act).classList.remove('lit');
        void $(act).offsetWidth;
        $(act).classList.add('lit');
      } else if (['stars', 'recent'].includes(act)) {
        const recent = act === 'recent';
        G.sheet(
          recent ? '近期浏览' : '我的收藏',
          links(recent ? Store.recent() : G.db().stars) + (recent ? bt('clear', '清空近期浏览') : ''),
          (p, close) =>
            bind(p, async (a) => {
              if (a === 'clear') {
                close();
                if (await U.confirm({ title: '清空近期浏览？' })) {
                  Store.clearRecent();
                  Router.refresh();
                }
              }
            }),
        );
      }
    });
    lookup();
  });
})();
