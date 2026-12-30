window.Writer = (() => {
  const { e, $, bt, opt, tabs, bind, sheet, db, save, uid } = G,
    W = WritingData;
  const Coach=ChartCoach;
  const start = (course = false) => ({
    step: course ? 2 : 1,
    dx: '',
    tpl: '',
    raw: '',
    more: '',
    ver: 'A',
    meta: { status: '住院中' },
    pick: ['admission', 'first', 'round'],
    docs: {},
    type: 'daily',
    fold: false,
    focus: '',
  });
  const keyMap = {
    inout24h: 'inout24',
    death24h: 'death24',
    death_record: 'death',
    death_discuss: 'discuss',
    postop_first: 'postop_first',
  };
  const title = Documents.name;
  let pending = null;
  function flush() {
    if (!pending) return true;
    const ok = save(pending);
    if (ok) pending = null;
    if ($('saved')) $('saved').textContent = ok ? '本机已保存' : '未保存，请立即复制';
    return ok;
  }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
  async function move(d, key = 'draft') {
    if (!flush()) return;
    const old = db()[key];
    if (
      (old?.raw || old?.meta?.name || old?.more || old?.tpl || Object.keys(old?.docs || {}).length) &&
      !(await U.confirm({ title: '替换当前草稿？', text: '未归档的修改将丢失。已归档的病例不变。' }))
    )
      return;
    if (save({ [key]: d })) {
      const url = key === 'course' ? '#/course' : '#/write';
      location.hash === url ? Router.refresh() : Router.go(url);
    }
  }
  function resume(r) {
    const d = start();
    d.uid = r.uid;
    d.step = Object.keys(r.docs).length ? 3 : 1;
    d.docs = { ...r.docs };
    d.sectionMap = r.sectionMap || {};
    d.addenda = {...r.addenda};
    d.firstReview = r.firstReview || '';
    d.raw = r.raw || '';
    d.dx = r.dx || '';
    d.tpl = r.tpl || '';
    for (const k of [...Object.keys(Cases.attrs), 'status']) d.meta[k] = r[k] || '';
    move(d);
  }
  function use(t) {
    if (t.cat === 'admission') return move({ ...start(), tpl: t.id, dx: t.name });
    const type = Object.keys(W.course).find((k) => (keyMap[k] || k) === t.cat);
    if (!type) return U.toast('请选择对应的病程类型');
    move({ ...start(true), type, tpl: t.id }, 'course');
  }
  const parse = (d, course) => (course ? Legacy.parseCourseText(d.raw) : Legacy.parseCaseText(d.raw));
  function rows(p, course) {
    const a = course ? Legacy.pcCourseRows(p) : Legacy.pcRows(p);
    return a.map(([k, , label, v]) => [label, k === 'other' ? p.other.join('\n') : v]);
  }
  const historyGroups = [
    ['家族史','family',['冠心病','高血压','糖尿病','脑卒中']],
    ['既往史','past',['冠心病','高血压','糖尿病','脑卒中','肝炎','结核']],
  ];
  function historyPanel(p){
    return '<details><summary>已问诊的阴性病史（选填）</summary><small>仅勾选患者明确否认的疾病。原文已记录的项目不重复补写。</small>'+
      historyGroups.map(([title,field,items])=>'<h4>'+title+'</h4><div class="picks">'+items.map(item=>{
        const recorded=String(p[field]||'').includes(item);
        return '<label><input type="checkbox" data-history="'+field+'" value="'+item+'" '+(recorded?'disabled':'')+'>'+item+(recorded?'（原文已有）':'')+'</label>';
      }).join('')+'</div>').join('')+'</details>';
  }
  function confirmedHistory(panel){
    const confirmed={};
    for(const [title,field] of historyGroups){
      const names=[...panel.querySelectorAll('[data-history="'+field+'"]:checked:not(:disabled)')].map(x=>x.value);
      if(names.length)confirmed[title]='否认'+names.join('、')+(field==='family'?'家族史。':'病史。');
    }
    return confirmed;
  }
  // 缺项提示独立展示，不随正文复制或导出。
  function missing(text,fields){
    const lines=text.split('\n').map(s=>s.trim());
    const absent=fields.filter(h=>{
      const i=lines.findIndex(x=>x===h || x.startsWith(h+'：') || x.startsWith(h+':'));
      if(i<0)return true;
      const body=lines[i].slice(h.length).replace(/^[:：]\s*/,'') || lines[i+1] || '';
      return !body || fields.includes(body) || /^(?:【待补充|资料未提供|未提供|—)/.test(body);
    });
    return absent.length?'<p>需核对项：'+e(absent.join('、'))+'</p>':'';
  }
  // 首次病程只用一份标题清单，专病模板附加项作为写作要点，不放在签名之后。
  function firstSections(t){
    if(t?.custom || t?.changed) return [...t.sections];
    return [...W.spec.first.required];
  }
  function firstInstructions(sections){
    return [
      '【首次病程成文要求】按以下独立标题依次成文，不得改名、漏节或将三节合并成拟诊讨论：'+sections.join(' / '),
      '记录时间：仅使用明确提供的记录时间，未提供时留空，不把入院时间当记录时间。',
      '病例特点：资料足够时优先分5条编号，一条对应一个主题，概括人口学与起病、主诉与演变、既往史及危险因素、查体、辅助检查。保留有意义的时间、诱因、缓解方式、阳性和明确阴性发现及数值。',
      '初步诊断：按原文主次逐条编号。未明确的诊断、分级、评分和分层不得写成定论，缺失依据列入核对项。',
      '诊断依据：按病史、主诉、症状、体征、辅助检查的顺序，仅对有证据的项目连续编号，每项写具体资料以及支持或限制判断的理由。不得把单项结果当成最终排除结论。',
      '鉴别诊断：这是分析而非已确诊事实。资料充分时选3～5个相关鉴别方向，逐病编号，分别写典型特点、本例支持点与不支持点、尚缺证据和可区分的评估方法。不得将未知症状写成否认，不得将建议检查写成已经完成。',
      '诊疗计划：采用“序号. 措施主题：具体安排”的格式，按治疗目标分别展开，不同目标不合并；逐项保留原文明确的护理监测、拟查项目、治疗及剂量途径频次、目标与复评、风险评估、沟通随访。不压成一句话。即使原文没有计划，也要根据本例已知病史、查体和检查主动拟定具体方案，不以提问、缺项或空泛套话代替。针对每个主要问题，分条写拟采取的措施、目的与复评条件。用“拟、建议、视…结果决定”表示未实施的安排。不编造处方、剂量、已执行措施、知情同意或查房意见。',
      '签名与审签：分行保留“记录医师：”和“主治医师审签：”，姓名留空。',
      '专病附加要点融入有关小节，非本例信息不得照抄。整节无资料时只保留标题，正文不列缺项。仅对上列所选小节执行对应要求。',
      '最后另起一行写“需核对项”，只列影响诊断、分层或治疗安全的关键疑点，不重复原文明确事实，不列普通缺项。无疑点写“无”。'
    ].join('\n');
  }
  function build(d, k, p, course, t) {
    const a = {...Object.fromEntries(rows(p, course)),...p.edits},
      notes = [];
    const find = (label) =>
      d.raw
        .split('\n')
        .find((x) => x.trim().startsWith(label + '：') || x.trim().startsWith(label + ':'))
        ?.replace(/^[^：:]*[：:]/, '')
        .trim();
    const basic = Object.keys(Cases.attrs)
      .filter((x) => !['diagnosis', 'dischargeDate'].includes(x) && d.meta[x])
      .map((x) => Cases.attrs[x] + '：' + d.meta[x])
      .join('　');
    const combine = (...v) => v.filter(Boolean).join('\n');
    const sys = {
      记录时间:k==='first'?p.firstStamp:'',
      一般项目: basic || a.基本信息,
      基本项目与住院天数: basic,
      体格检查: combine(a.生命体征, a.体格检查 || a.查体要点),
      辅助检查: combine(a.辅助检查, a.检验结果),
      初步诊断: d.meta.diagnosis || a.诊断,
      病例特点: combine(a.主诉, a.现病史, a.既往史, a.生命体征, a.体格检查, a.辅助检查, a.检验结果),
      病情汇报: combine(a.主诉, a.现病史, a.症状变化),
      病情变化: a.症状变化,
      诊疗调整: a.医嘱变更,
      辅助检查结果: combine(a.辅助检查, a.检验结果),
      个人史及过敏史: combine(a.个人史, a.过敏史),
      家族史: combine(a.家族史 || find('家族史'),p.confirmed?.家族史),
      既往史: combine(a.既往史 || find('既往史'),p.confirmed?.既往史, a.过敏史 ? '过敏史：' + a.过敏史 : ''),
    };
    const fields = t?.sections?.length
      ? [...t.sections]
      : W.spec[k]?.required || ['记录时间', '病情变化', '查体要点', '辅助检查结果', '诊疗调整', '医师签名'];
    if(k==='admission' && !fields.includes('家族史') && sys.家族史){
      const i=fields.indexOf('体格检查');
      fields.splice(i<0?fields.length:i,0,'家族史');
    }
    if (k==='admission' && basic && !fields.includes('一般项目')) notes.push('一般项目\n'+basic);
    const later = ['daily3', 'daily4'].includes(k);
    for (const h of fields) {
      const direct = find((later ? title(k) + ' · ' : '') + h);
      // 核对后的身份、诊断优先；不以首行覆盖多行病史，不把早期病情复制到后续病程。
      const value = later ? direct : Object.hasOwn(p.edits||{},h) && !a[h] ? '' : sys[h] || a[h] || direct;
      if (
        !value &&
        d.ver === 'B' &&
        !t?.custom &&
        W.spec[k]?.required?.length &&
        !W.spec[k].required.includes(h)
      )
        continue;
      if(!value && k==='first'){
        const blank=h==='签名与审签'?'记录医师：\n主治医师审签：':h==='记录时间'?'':'资料未提供。';
        notes.push(h+'\n'+blank);
        continue;
      }
      if(value) notes.push(h+'\n'+value);
      else if(h==='辅助检查' || (k==='admission' && !course && d.raw.trim() && t?.custom)) notes.push(h+'\n资料未提供。');
    }
    if(!notes.length) return title(k)+'\n资料未提供。';
    return notes.join(d.ver === 'B' ? '\n' : '\n\n');
  }
  function qc(text, k, fields=[],raw='') {
    const html = text
      .split('\n')
      .map((s) => '<p>' + e(s) + '</p>')
      .join('');
    const warnings = gxQc(html, k);
    const checks=Coach.audit(text,fields,raw).filter(x=>x.reason!=='缺少独立小节');
    return `<summary>结构质控与缺项核对 · ${checks.length+warnings.length} 条提示</summary>${checks.map(x=>'<p>'+e(x.title)+'：'+e(x.reason)+'</p>').join('')}${missing(text,fields)}<small>仅检查格式和缺项，不判断医学正确性。</small>${warnings.map((w) => `<p>${e(w.lv)} · ${e(w.msg)}</p>`).join('')}`;
  }
  const nav = (key) =>
    tabs(
      [
        ['write', '病历书写'],
        ['course', '病程续写'],
      ],
      key,
    );
  async function render(el, r) {
    const course = r.name === 'course',
      key = course ? 'course' : 'draft';
    App.setChrome({ bare: true, tab: true, tabPage: 'write' });
    const [,focus]=await Promise.all([Data.load('tpl'),Data.load('firstFocus')]);
    if (!el.isConnected) return;
    const tpls = Cases.list().filter((t) => !t.off).sort(Priority.cmp);
    if (pending && !pending[key] && !flush()) {
      el.innerHTML = '<div class="empty">另一份草稿未保存，请先返回处理。</div>';
      return;
    }
    const d = JSON.parse(JSON.stringify(pending?.[key] || db()[key] || start(course)));
    let inferred=null;
    const chosen = () => inferred || tpls.find((x) => x.id === d.tpl);
    function inferTemplate(parsed,edits){
      if(course || d.tpl!=='admission-generic' || d.dx || chosen()?.changed)return null;
      const explicit='诊断' in edits?edits.诊断:parsed.explicitDx?.[0];
      if(!explicit || /待排|除外|否认|家族史|疑似|可能|\?|？/.test(explicit))return null;
      const dx=explicit.split(/[；;，,\n]/)[0].trim();
      const cardio=Object.values(W.dx).find(x=>x.name===dx||x.short===dx);
      return (cardio && tpls.find(t=>t.id==='admission-'+cardio.tplKey)) ||
        tpls.find(t=>t.id==='dx:'+dx) || null;
    }
    const label = (k) => (course && k === 'daily' ? W.course.daily.name : title(k));
    let timer,
      stopped = false,
      busy = false;
    const change = () => {
      pending = { [key]: JSON.parse(JSON.stringify(d)) };
      clearTimeout(timer);
      if ($('saved')) $('saved').textContent = '保存中…';
      timer = setTimeout(flush, 450);
    };
    const next = (step = d.step, top = true) => {
      d.step = step;
      change();
      flush();
      paint();
      if (top) $('view').scrollTop = 0;
    };
    G.onLeave(() => {
      stopped = true;
      clearTimeout(timer);
      flush();
    });
    const keys = () => (course ? [d.type] : W.queue.filter((x) => d.pick.includes(x.k)).flatMap((x) => x.ks));
    const types = () =>
      Object.entries(W.course)
        .map(([k, v]) => opt(k, v.name, d.type))
        .join('');
    const undo=new Map();
    const linked=()=>d.uid?db().records.find(r=>r.uid===d.uid):null;
    const base=()=>course?tpls.find(t=>t.id===(d.courseDx||linked()?.tpl)):chosen();
    const specialty=()=>Coach.profile(base());
    const general={name:'通用文书',dept:'general',label:'未指定',general:'病情演变、查体与检查时间线',focus:'按实际主诉和诊疗经过组织，不预设病种'};
    const tplFor = (k) => {
      const cat = keyMap[k] || k.replace(/^daily[34]$/, 'daily'),
        family = chosen()?.family || base()?.family;
      if (chosen()?.cat === cat) return chosen();
      return (
        tpls.find((t) => t.cat === cat && family && t.family === family) || tpls.find((t) => t.id === cat)
      );
    };
    function diseaseFocus(t){
      const dx=d.courseDx?base()?.name:d.dx || linked()?.dx || '';
      const code=Object.keys(W.dx).find(key=>W.dx[key].name===dx || W.dx[key].short===dx);
      const ref=code && W.dx[code].tplKey===t?.family ? focus[code] : null;
      const clinic=Object.hasOwn(window.CLIN_DX||{},dx)?window.CLIN_DX[dx]:null;
      const candidates=ref?.ddx || clinic?.ddx;
      return [
        '【模板为主控】小节顺序和名称以标题清单为准，专病要求并入相关小节。模板示例不作为事实。按资料详略展开，禁止套用与本例无关的治疗方案。',
        candidates?.length?'【备选鉴别方向】'+candidates.join('、')+'。只选符合本例的方向，逐项与本例对照，不得当作诊断结论。':'',
        ref?.plan?.length?'【计划维度】'+ref.plan.join('、')+'。逐项核对适用性，既有计划分条列出，对尚无安排但确有依据的项目起草拟行措施，不得虚构执行情况。':''
      ].filter(Boolean).join('\n');
    }
    function documentSections(k,t,p){
      if(k==='first')return firstSections(t);
      if(specialty() || (base()?.dept!=='cardio' && chosen()?.dept!=='cardio'))return Coach.sections(k,t);
      const sections=[...(t?.sections || W.spec[k]?.required || [])];
      if(k==='admission' && !sections.includes('家族史') && (p?.family || p?.confirmed?.家族史)){
        const i=sections.indexOf('体格检查');
        sections.splice(i<0?sections.length:i,0,'家族史');
      }
      return sections;
    }
    const line = () =>
      `<div class="line"><small id="saved">${pending ? '草稿未保存' : db()[key] ? '本机已保存' : '本机草稿'}</small>${bt('new', course ? '新建续写' : '新患者', 'mini')}</div>`;
    function fieldsFor(k){
      return d.sectionMap?.[k] || documentSections(k,tplFor(k));
    }
    function templateName(k,t){
      return specialty() && !t?.custom && !t?.changed ? specialty().name+' · '+label(k) : t?.name||label(k);
    }
    function guideExample(k,t,x){
      if(t?.custom || t?.changed)return t.body;
      if(k==='admission' && t?.id==='dx:'+x.name && t.body){
        // 只取本病种的叙事范文；不用门诊处置段覆盖住院文书的结构。
        const example=t.body.split(/(?:^|\n)\s*(?:初步诊断|处理方案|诊疗计划)[：:]/)[0]
          .split('\n').filter(line=>/^(主诉|现病史|既往史|个人史及过敏史|体格检查|专科情况|辅助检查)[：:]/.test(line.trim()) && !/临床表现为|典型表现为/.test(line)).join('\n')
          .replace(/【待补充[^】]*】/g,'').trim();
        if(example)return '【同病种文风示例开始，仅模仿叙述层次，不采用其中任何病史、数值或阴性结论】\n'+example+
          '\n【示例结束】按上面指定的小节重组本例，逐句核实来源，示例中的任何内容均不是患者事实。';
      }
      return '使用上述专科小节与书写重点。范文中的具体患者资料不参与生成。';
    }
    function writingGuide(k,t,x){
      const fields=documentSections(k,t);
      const rules={
        first:firstInstructions(fields),
        admission:'按症状及持续时间写主诉，现病史按起病、演变、诊疗经过和一般情况成段。病史分别归类；查体保留明确记录的系统与部位，辅助检查标明时间和来源，初步诊断按主次列出。',
        round:'区分病情汇报、医师分析与已明确的下一步安排。写出查房前后的变化、依据与尚未解决的问题，发言人必须来自原文。',
        discharge:'按入院、诊疗经过、出院状况、诊断、医嘱与随访组织，药物变化仅据原文，已停用与继续用药分开。'
      };
      return {
        书写提示:rules[k] || '按本次时点组织，注明资料来源与变化。既往情况不可改写为本次所见，计划与已执行措施分开。',
        专病要点:Coach.focus(x,k),
        格式:'按照小节清单逐项独立成段，不更改顺序；未做的操作和未问诊的病史不自动补写。',
        模板要求及范文:guideExample(k,t,x)
      };
    }
    function stepOne() {
      const select = tpls.filter((t) => t.cat === 'admission');
      return `<div class="panel">${line()}<h3>病种（选填）</h3><button class="choice" data-do="dx">${e(d.dx || '未选择')}<span>选择 ›</span></button><h3>选择病种模板</h3><select id="tpl">${opt('', '选择对应模板', d.tpl) + select.map((t) => opt(t.id, t.name, d.tpl)).join('')}</select><h3>对应模板</h3>${chosen() ? `<details><summary>${e(chosen().name)}</summary><p class="pre">${e(chosen().body)}</p></details>` : '<small>选择病种后自动匹配，可手动调整</small>'}</div><button class="btn primary full" data-do="next">下一步</button>${!chosen()?'<small>未选择时按原文明确诊断自动匹配，否则使用通用入院模板</small>':''}`;
    }
    function pickDx() {
      const list = [
        ...Object.values(W.dx).map((x) => [x.name, 'admission-' + x.tplKey, '心血管内科', x.short]),
        ...tpls
          .filter((x) => x.cat === 'admission')
          .map((x) => [x.name, x.id, Cases.depts().find((y) => y[0] === x.dept)?.[1] || '', '']),
      ].sort(
        (a, b) =>
          Number(tpls.find((x) => x.id === b[1])?.dept === db().dept) -
          Number(tpls.find((x) => x.id === a[1])?.dept === db().dept),
      );
      sheet(
        '选择病种',
        '<input type="search" id="dxq" placeholder="病种、科室或首字母"><div id="dxlist"></div>',
        (p, close) => {
          const update = () => {
            const q = $('dxq').value.trim().toLowerCase();
            $('dxlist').innerHTML =
              list
                .map(([n, id, dept, alias], i) =>
                  !q || (n + dept + alias).toLowerCase().includes(q) || V8PY.match(n, q)
                    ? `<button class="strip" data-do="${i}"><span>${e(n)}</span><small>${e(dept)}</small></button>`
                    : '',
                )
                .join('') || '无匹配，可在模板管理添加病种';
          };
          $('dxq').oninput = update;
          update();
          bind(p, (a) => {
            if (!list[a]) return;
            inferred=null;[d.dx, d.tpl] = list[a];
            close();
            next(1, false);
          });
        },
      );
    }
    function recognized(){
      if(!d.raw.trim())return '';
      const result=rows(parse(d,course),course);
      return '<details><summary>本地已识别 '+result.length+' 项 · 生成时自动智能回填</summary>'+
        result.map(([h,v])=>'<p class="pre">'+e(h)+'：'+e(v)+'</p>').join('')+'</details>';
    }
    function entry() {
      const dxOptions=course?tpls.filter(t=>Coach.profile(t)):[];
      const options = course ? tpls.filter(t=>t.cat===(keyMap[d.type] || d.type) && (!specialty() || t.dept!=='cardio')) : [];
      return `${
        course
          ? `<div class="panel">${line()}<label>病种书写重点<select id="courseDx">${opt('',linked()?.dx?'沿用关联病例 · '+linked().dx:'通用结构',d.courseDx||'')+dxOptions.map(t=>opt(t.id,t.name,d.courseDx)).join('')}</select></label><label>病程类型<select id="type">${types()}</select></label><label>对应模板<select id="ctpl">${opt('', '使用默认结构', d.tpl) + options.map(t=>opt(t.id,templateName(d.type,t),d.tpl)).join('')}</select></label><label>关联病例<select id="patient">${
              opt('', '新病例', d.uid || '') +
              db()
                .records.slice().sort(Priority.cmp).map((x) => opt(x.uid, x.name + ' · ' + x.id, d.uid))
                .join('')
            }</select></label></div>`
          : `<div class="line">${bt('before', '‹ 重新选择', 'link')}<small>${e(d.dx)}</small></div>${line()}`
      }
     <div class="panel">${d.fold ? `<div class="line">资料已录入 · ${d.raw.length} 字 ${bt('expand', '展开编辑', 'mini')}</div>` : `<div class="line"><b>${course ? '今日资料' : '粘贴资料'}</b>${bt('clear', '一键清空', 'mini')}</div><textarea id="raw" rows="7" placeholder="${course ? '今日变化、查体、检验与医嘱变更' : '粘贴原始资料后点 AI 生成，自动分类并匹配模板。仅填姓名、床号、性别也可建立入院草稿。'}">${e(d.raw)}</textarea><div id="recognized">${recognized()}</div>`}</div>
     ${course ? '' : `<div class="panel"><div class="line"><b>可生成文书</b>${bt('all', '全选', 'mini')}${bt('none', '清空', 'mini')}</div><div class="picks">${W.queue.map((x) => `<label><input type="checkbox" value="${x.k}" ${d.pick.includes(x.k) ? 'checked' : ''}>${x.t}${x.k === 'daily' ? '×3' : ''}</label>`).join('')}</div></div>`}
     <div class="panel"><div class="segments">${Object.entries(W.versions)
       .map(([k, v]) => bt('v' + k, k + ' ' + v.name, d.ver === k ? 'active' : ''))
       .join(
         '',
       )}</div><label>附加要求（选填）<textarea rows="2" id="more" placeholder="供核对和 AI 起草使用">${e(d.more)}</textarea></label></div>
     ${Store.get().apiEnabled?'<small>自动脱敏后由 '+e(Store.get().apiVendor)+' · '+e(Store.get().apiModel)+' 解析并逐份生成，请先移除身份信息。</small>'+bt('direct','一键生成 · '+keys().length+' 份','primary full'):''}
     ${bt('review','编辑识别结果 / 离线整理','full')}${Object.keys(d.docs).length ? bt('read', '查看已有文书', 'full') : ''}`;
    }
    function review(auto=false,targets=null) {
      const selected=targets||keys();
      if(d.uid && !linked())return U.toast('关联病例已不存在，请重新选择');
      const prior=Coach.previous(d,linked(),selected,course);
      if (!selected.length) return U.toast('请选择文书');
      if (!d.raw.trim() && !targets?.every(k=>d.addenda?.[k]?.trim()) && (course || !selected.includes('admission'))) return U.toast('请录入资料');
      if(course && specialty() && chosen()?.dept==='cardio')return U.toast('病种与模板不匹配，请重选模板');
      if (course && d.tpl && !chosen()) return U.toast('模板已停用或删除，请重新选择');
      if (!course && !chosen()) return U.toast('模板已停用或删除，请重新选择');
      const p = d.smart && !course ? JSON.parse(JSON.stringify(d.smart)) : parse(d, course);
      const extracted=Object.fromEntries(rows(p,course).filter(([h])=>h!=='基本信息'));
      if(p.other?.length)extracted.未归类=p.other.join('\n');
      if(!course){
        for(const [k,h] of Object.entries({age:'年龄',admitTime:'入院时间',admitWay:'入院方式',job:'职业',marital:'婚姻',nation:'民族'}))
          if(p.base?.[k])extracted[h]=p.base[k];
        for(const h of ['年龄','主诉','现病史','既往史','个人史','婚育史','家族史','过敏史','生命体征','体格检查','辅助检查','检验结果','诊断'])extracted[h]??='';
      }
      const entries=Object.entries({...extracted,...d.fieldEdits});
      const meta = {
        ...d.meta,
        name: d.meta.name || p.base?.name,
        bed: d.meta.bed || d.raw.match(/床\s*号\s*[:：]\s*([^\s，,；;]+)/)?.[1],
        gender: d.meta.gender || p.base?.gender,
        age: p.base?.age || (d.uid ? d.meta.age : ''),
        diagnosis: p.dx?.join('；') || (d.uid ? d.meta.diagnosis : ''),
        admitDate: p.base?.admitTime?.slice(0,10) || (d.uid ? d.meta.admitDate : ''),
      };
      sheet(
        '生成前核对 · ' + keys().length + ' 份',
        `<small>规则识别可能有误，请与原文逐项核对。相同类型的草稿将被替换，归档不变。</small>
     <details><summary>录入原文与附加要求</summary><p class="pre">${e(d.raw + '\n' + d.more)}</p></details>
     <small>只需核对姓名、床号、性别。日期、诊断等从原文整理，未提供的不推测。</small>
     <div class="two meta">${['name','bed','gender'].map(k=>'<label>'+Cases.attrs[k]+'<input data-meta="'+k+'" value="'+e(meta[k])+'"></label>').join('')}</div>
     ${!course && keys().includes('admission') ? historyPanel(p) : ''}
     ${Coach.priorPanel(prior)}
     <details ${d.smart?'open':''}><summary>识别结果 · ${d.smart?'AI + 本地':'本地'} · 可修改</summary><small>请对照原文修正错分、漏项。修改后点击生成保存，编辑原文会重置回填。</small>${entries.map(([h,v])=>'<label class="field">'+e(h)+'<textarea rows="2" data-field="'+e(h)+'">'+e(v)+'</textarea></label>').join('')}<p>${keys()
       .map((k) => e(label(k)))
       .join('、')}</p></details>
     <small>模板：${e(chosen()?.name || '默认结构')}。缺项留空待核对。点击 AI 生成后自动解析并逐份生成，请先移除身份信息。</small>
     ${Store.get().apiEnabled ? bt('ai','AI 生成','primary full') : '<small>AI 未开启，可在设置中填写密钥。</small>'}
     ${bt('make','离线整理（只归类，不生成分析）',Store.get().apiEnabled?'full':'primary full')}`,
        (panel, close) => {
          Coach.priorInput(prior);
          bind(panel, async (a) => {
            if (!['make', 'ai'].includes(a) || busy) return;
            panel.querySelectorAll('[data-meta]').forEach(x=>meta[x.dataset.meta]=x.value.trim());
            if(!course && !targets && !(auto && d.raw.trim()) && (!meta.name || !meta.bed || !meta.gender)) return U.toast('请填写姓名、床号和性别');
            if(!course && p.base?.name && p.base.name!==meta.name && d.meta.name===meta.name)
              return U.toast('原文与上次核对的姓名不同，请确认是否需要新建病例');
            if(d.uid && db().records.some(r=>r.uid===d.uid && r.name && r.name!==meta.name))
              return U.toast('姓名与归档病例不一致，请核对或新建病例');
            const now=new Date();
            p.firstStamp=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16).replace('T',' ');
            p.confirmed=confirmedHistory(panel);
            d.fieldEdits={};
            const values={};
            panel.querySelectorAll('[data-field]').forEach(x=>{
              const h=x.dataset.field;
              values[h]=x.value.trim();
              if(values[h]!==String(extracted[h]??'').trim())d.fieldEdits[h]=values[h];
            });
            p.edits=d.fieldEdits;
            if('年龄' in p.edits)meta.age=p.edits.年龄;
            if('诊断' in p.edits)meta.diagnosis=p.edits.诊断;
            if('家族史' in p.edits)p.family=p.edits.家族史;
            const context=Coach.priorBlock(meta);
            if(context && d.meta.name && d.meta.name!==meta.name)
              return U.toast('姓名已更改，请先移除前序引用并核对患者');
            Object.assign(d.meta,meta);
            change();
            if(!flush())return;
            if (a === 'ai') {
              const settings={...Store.get()};
              const raw=d.raw;
              Assistant.check(settings);
              if(raw.trim()){
                const ctrl=new AbortController();
                const ob=new MutationObserver(()=>{if(!panel.isConnected)ctrl.abort()});
                ob.observe($('modal'),{childList:true});
                busy=true;
                const fields=panel.querySelectorAll('input,textarea,select,[data-do=ai],[data-do=make]');
                const unlocked=[...fields].filter(x=>!x.disabled);
                unlocked.forEach(x=>x.disabled=true);
                const parsing=document.createElement('p');
                parsing.setAttribute('role','status');
                parsing.textContent='正在智能回填 · 归类原文并匹配模板…关闭可取消';
                const header=panel.firstElementChild;
                const title=header.querySelector('h3'),original=title.textContent;
                title.textContent='AI 生成病历';
                const hidden=[...panel.children].filter(x=>x!==header);
                for(const node of hidden)node.style.display='none';
                panel.append(parsing);
                try{
                  const parsed=await Assistant.parseCase(raw,meta,ctrl,settings);
                  if(!panel.isConnected||!el.isConnected||raw!==d.raw||ctrl.signal.aborted)return;
                  inferred=inferTemplate(parsed,p.edits);
                  if(!course){
                    d.smart=parsed;
                    Object.assign(p,parsed);
                    if(!('年龄' in p.edits)&&parsed.base.age)meta.age=parsed.base.age;
                    if(!('诊断' in p.edits)&&parsed.explicitDx.length)meta.diagnosis=parsed.explicitDx.join('；');
                    if('家族史' in p.edits)p.family=p.edits.家族史;
                  }
                  const mapped=rows(parsed,false).filter(([h])=>h!=='基本信息');
                  for(const [h,v] of mapped)if(!(h in p.edits))values[h]=v;
                  for(const [k,h] of Object.entries({age:'年龄',admitTime:'入院时间',admitWay:'入院方式',job:'职业',marital:'婚姻',nation:'民族'}))
                    if(parsed.base[k]&&!(h in p.edits))values[h]=parsed.base[k];
                  Object.assign(d.meta,meta);change();
                  if(!flush())return;
                }catch(err){
                  if(panel.isConnected)U.toast('智能回填失败，未生成：'+err.message);
                  return;
                }finally{
                  ob.disconnect();busy=false;unlocked.forEach(x=>x.disabled=false);
                  parsing.remove();title.textContent=original;
                  for(const node of hidden)node.style.removeProperty('display');
                }
              }

              const payload = selected.map(k=>{
                const t=tplFor(k), spec=W.spec[k] || {};
                const x=specialty() || (base()?.dept!=='cardio' && chosen()?.dept!=='cardio'?general:null);
                if(x && (!t?.family || t.family==='generic' || t.family==='gx')){
                  return {文书:label(k),模板:x===general&&!t?.custom&&!t?.changed?label(k):templateName(k,t),小节:documentSections(k,t,p),...writingGuide(k,t,x)};
                }
                return {
                  文书:label(k), 模板:t?.name, 小节:documentSections(k,t,p),
                  书写提示:k==='admission' && chosen()?.dept!=='cardio'
                    ? spec.sys.replace('心内科入院记录','入院记录').replace(/专科情况汇总心血管[^；]+；/,'专科情况仅整理资料所载的相关体征；')
                    : spec.sys,
                  专病要点:k==='first'?diseaseFocus(t):undefined,
                  格式:k==='first'?firstInstructions(firstSections(t)):spec.fmt, 查体分项:spec.pexam,
                  模板要求及范文:t?.body,
                  注意事项:t?.family && !['generic','gx'].includes(t.family) && !t.changed
                    ? t.hint : t?.hint?.split('示例（不自动填入）')[0],
                };
              });
              const basicFacts = Object.entries(Cases.attrs)
                .filter(([key])=>['gender','age'].includes(key) && d.meta[key])
                .map(([key,title])=>title+'：'+d.meta[key]).join('\n');
              const describe=obj=>Object.entries(obj).map(([h,v])=>h+'：'+(v||'已撤回此字段，不据此补写')).join('\n');
              const facts=[basicFacts,'分类索引（可能错分，须与原文交叉核实，不是全部资料）：',
                describe(Object.fromEntries(Object.entries(values).filter(([h,v])=>v && !(h in p.edits)))),
                Object.keys(p.edits).length?'人工修正（冲突时优先）：\n'+Coach.redact(describe(p.edits),meta):''].filter(Boolean).join('\n');
              const jobs=payload.map((item,index)=>{
                const first=selected[index]==='first';
                const sections=item.小节 || [];
                const ctx=[
                  '核对资料：\n'+facts,
                  first && p.firstStamp?'【本份记录时间】'+p.firstStamp+'（优先于原文中历史记录时间，不作为入院时间）':'',
                  ...Object.entries(p.confirmed).map(([h,v])=>'已问诊核实的阴性记录：'+h+'：'+v),
                  '资料原文：\n'+raw,
                  d.addenda?.[selected[index]]?'【仅本份补充资料 · '+item.文书+'】\n'+d.addenda[selected[index]]:'',
                  first?'【首次病程】诊疗计划是前瞻性临床方案，不是医嘱摘录。根据已知病情主动起草，新增措施用拟行语气，逐条说明针对的问题与复评依据。不得写成已经执行。':'',
                  '最高优先级：人工修正优先，其次为原文；自动分类仅作交叉核对，未归类内容也须整理。保留时序、否定词、数值、单位和疗效。未记录不等于阴性、正常或未检查。勿输出身份信息。'
                ].filter(Boolean).join('\n\n');
                const template=[
                  '【旧版成文规则】沿用模板段落与文风，以本例事实替换示例。示例、病种不是患者事实，入院记录不混入处理方案。',
                  '病种参考：'+(specialty()?.name || inferred?.name || d.dx || linked()?.dx || '未指定'),
                  ...Object.entries(item).filter(([k,v])=>v&&!['格式','查体分项','书写提示'].includes(k)).map(([k,v])=>k+'：'+v)
                ].join('\n');
                let request=LegacyWriter.buildWritePrompt({
                  name:item.文书,sys:'书写提示：'+(item.书写提示||''),fmt:item.格式||sections.join(' / '),
                  required:sections,pexam:item.查体分项,day:/^daily/.test(selected[index])?item.文书:''
                },ctx,W.versions[d.ver],{
                  template,prior:context,more:d.more,style:db().writingStyle?.enabled?Coach.style():'',
                  output:'纯文本，标题单独成行，不用 HTML、Markdown、JSON。'+(first?'文末单列需核对项。':'只写本份正文，不附说明。')
                },selected[index]);
              if(d.meta.name && d.meta.name.length>1) request=request.replaceAll(d.meta.name,'【已脱敏】');
              request=Coach.redact(request,meta).replace(/((?:姓名或代号|床\s*号|住院号)\s*[:：])\s*[^，,；;\s]+/g,'$1【已脱敏】');
              return {name:item.文书,first,sections,prompt:request,examSource:selected[index]==='admission' && raw.trim()?raw+'\n'+facts+'\n'+context:''};
              });
              close();
              return Assistant.documents(jobs, (result,checks)=>{
                p.checks=checks;
                const local=['name','bed','gender'].filter(x=>d.meta[x]).map(x=>Cases.attrs[x]+'：'+d.meta[x]).join('　');
                for(const job of jobs){
                  if(local)result[job.name]=local+'\n\n'+result[job.name];
                }
                if (el.isConnected) generate(p, result,targets);
              },settings,auto);
            }
            close();generate(p);
          });
          if(auto){
            if(targets || course || d.raw.trim() || (meta.name && meta.bed && meta.gender))panel.querySelector('[data-do=ai]')?.click();
            else panel.querySelector('h3').textContent='补齐姓名、床号、性别后生成';
          }
        },
      );
    }
    async function generate(p, ai,targets=null) {
      busy = true;
      stopped = false;
      const docs = {},
        ks = targets||keys();
      el.innerHTML = `<div class="work panel"><h2>正在整理文书</h2><progress max="${ks.length}" value="0"></progress><p id="progress"></p>${bt('cancel', '取消生成')}</div>`;
      try {
        for (const [i, k] of ks.entries()) {
          if (stopped || !el.isConnected) return;
          $('progress').textContent = i + 1 + ' / ' + ks.length + '  ' + label(k);
          const t=tplFor(k);
          docs[k] = ai ? ai[label(k)] : build(d,k,p,course,{...t,sections:documentSections(k,t,p)});
          if(k==='first' && ai && p.firstStamp){
            const lines=docs[k].split('\n'),at=lines.indexOf('记录时间');
            if(at>=0){
              const titles=documentSections(k,t,p);
              let end=at+1;
              while(end<lines.length && !titles.includes(lines[end]))end++;
              lines.splice(at+1,end-at-1,p.firstStamp,'');
              docs[k]=lines.join('\n');
            }
          }
          el.querySelector('progress').value = i + 1;
          await new Promise((ok) => setTimeout(ok, 140));
        }
        if (!stopped && el.isConnected) {
          if(!targets)undo.clear();
          for(const k of ks)if(d.docs[k])undo.set(k,d.docs[k]);
          d.docs = course ? { ...docs } : { ...d.docs, ...docs };
          if(ks.includes('first'))d.firstReview=p.checks?.[label('first')] || '';
          d.sectionMap=course?{}:d.sectionMap||{};
          for(const k of ks)d.sectionMap[k]=documentSections(k,tplFor(k),p);
          d.sources = course ? {} : d.sources || {};
          for(const k of ks) d.sources[k]=(ai?'AI 草稿':'离线草稿')+' · '+templateName(k,tplFor(k));
          d.focus = targets?(targets.includes(d.focus)?d.focus:targets[0]):'';
          d.fold = !!d.raw.trim();
          next(3);
        }
      } catch (err) {
        if (el.isConnected) {
          paint();
          U.toast(err.message);
        }
      } finally {
        busy = false;
      }
    }
    const catalog=()=>[...new Set([...(course?[]:W.queue.flatMap(x=>x.ks)),...Object.keys(d.docs)])];
    const ready=k=>!!d.docs[k]?.trim();
    const sourceFor=k=>[d.raw,d.addenda?.[k]].filter(Boolean).join('\n');
    // 旧版速取区：跨文书按标题取整节，保留节内编号与段落。
    function quickZone(){
      const titles=['病例特点','诊断依据','诊疗计划'];
      const docs={...linked()?.docs,...d.docs};
      const sources=['first','admission','round','daily','postop','postop_first'];
      const found={};
      for(const key of sources){
        if(!docs[key])continue;
        const boundaries=new Set([...titles,'诊疗方案','拟诊讨论','鉴别诊断','初步诊断','记录时间','签名与审签','记录医师','医师签名','需核对项',
          ...(d.sectionMap?.[key]||[]),...(W.spec[key]?.required||[])]);
        let active='',body=[];
        function finish(){
          const value=body.join('\n').trim();
          if(active && !found[active] && value && !/^(?:资料未提供|未提供|待补充|【待补充[^】]*】|—)[。.]?$/.test(value))
            found[active]={value,key};
          active='';body=[];
        }
        for(const line of docs[key].split(/\r?\n/)){
          const clean=line.trim().replace(/^#+\s*/,'').replace(/\*\*/g,'')
            .replace(/^(?:[一二三四五六七八九十\d]+[、.．]|[（(][一二三四五六七八九十\d]+[）)])\s*/,'');
          const m=clean.match(/^([^：:]+)(?:[：:]\s*(.*))?$/);
          const h=m?.[1].replace(/\s/g,'');
          if(boundaries.has(h)||/^#{1,3}\s/.test(line.trim())){
            finish();
            if(h==='需核对项')break;
            if(h==='诊疗方案'||titles.includes(h))active=h==='诊疗方案'?'诊疗计划':h;
            if(active&&m?.[2])body.push(m[2]);
          }else if(active)body.push(line.trim());
        }
        finish();
      }
      const combined=titles.filter(h=>found[h]).map(h=>h+'\n'+found[h].value).join('\n\n');
      sheet('速取区',(combined?bt('copyGroup','一键复制速取内容（'+Object.keys(found).length+' 节）','primary full'):'')+titles.map((h,i)=>{
        const item=found[h];
        return '<section class="panel"><div class="line"><b>'+h+'</b><small>'+ (item?'取自'+e(label(item.key)):'暂无内容')+'</small></div>'+
          (item?'<p class="pre" style="max-height:22dvh;overflow:auto">'+e(item.value)+'</p>'+
            bt('plain:'+i,'一键复制'+h,'mini primary'):
            course?'<small>关联病例中未找到该小节</small>':bt('locate:'+i,'前往首次病程记录','mini'))+'</section>';
      }).join(''),(panel,close)=>bind(panel,act=>{
        const [action,n]=act.split(':'),h=titles[n];
        if(action==='copyGroup')return U.copy(combined,'速取内容已复制');
        if(action==='locate'){close();d.focus='first';return next(3)}
        if(found[h])return U.copy(found[h].value);
      }));
    }
    function read(){
      const names=Object.keys(d.docs),all=catalog(),missing=all.filter(k=>!ready(k));
      if(!all.includes(d.focus))d.focus='';
      const tabs=['',...all].map((k,n)=>{
        const status=ready(k)?'已生成':'未生成',name=k?label(k):'全部';
        return '<button type="button" data-do="docTab:'+n+'" aria-pressed="'+(d.focus===k)+'" aria-label="'+e(name+(k?' · '+status:''))+'">'+
          (k?'<i class="docDot '+(ready(k)?'done':'waiting')+'"></i>':'')+e(name)+'</button>';
      }).join('');
      const header='<div class="docBar">'+bt('entry','‹ 录入','mini link')+'<small id="saved">草稿 '+(all.length-missing.length)+'/'+all.length+'</small>'+
        bt('quick','速取','mini primary')+bt('word','导出','mini')+bt('copy','复制全部','mini')+'</div>'+
        '<div class="docNav"><div class="docRail" aria-label="文书列表">'+tabs+'</div>'+bt('slide','›','mini link')+'</div>';
      if(d.focus&&!ready(d.focus)&&!course){
        return header+'<section class="panel docPending"><b>'+e(label(d.focus))+'</b> · 未生成'+
          '<label class="field">补充资料（仅用于本份）<textarea rows="7" id="addendum" placeholder="如本次查房时间、病情变化、检验结果及处理意见">'+e(d.addenda?.[d.focus]||'')+'</textarea></label>'+
          '<small>沿用本病例原始资料及模板。请勿填写身份信息，切换标签会保留补充内容。</small>'+
          bt('completeOne','一键生成本份','primary full')+
          (missing.length>1?bt('completeRest','生成全部未完成文书 · '+missing.length+' 份','full'):'')+
          '</section>';
      }
      return header+all.filter(k=>names.includes(k)&&(!d.focus||d.focus===k)).map(k=>{
        const i=names.indexOf(k);
        return '<section class="panel docPage"><div class="docBar"><b>'+e(label(k))+'</b>'+
          bt('fix:'+i,'AI 优化','mini primary')+bt('copy:'+i,'复制','mini')+'</div>'+
          '<textarea aria-label="'+e(label(k))+'正文" data-doc="'+i+'" rows="18">'+e(d.docs[k])+'</textarea>'+
          '<div class="docBar"><small>'+e(d.sources?.[k]||'已有草稿')+'</small>'+
          bt('polish:'+i,'润色选段','mini')+'<button class="btn mini" id="undo'+i+'" data-do="undoFix:'+i+'" '+(undo.has(k)?'':'hidden')+'>撤销</button></div>'+
          (k==='first'&&d.firstReview?'<details><summary>需核对项</summary><p class="pre">'+e(d.firstReview)+'</p></details>':'')+
          '<details id="qc'+i+'">'+qc(d.docs[k],k,fieldsFor(k),sourceFor(k))+'</details></section>';
      }).join('')+'<small>草稿须经医师核实。</small>'+bt('finish','完成并归档','primary full');
    }
    function paint() {
      el.innerHTML = `<div class="work">${d.step !== 3 ? nav(r.name) : ''}${d.step===3?'':Coach.styleButton()}${d.step!==3&&specialty()?'<details class="panel"><summary>'+e(specialty().name)+' · 书写重点</summary>'+e(specialty().general+'；'+specialty().focus)+'</details>':''}${!course && d.step < 3 ? `<div class="steps">${['选择病种', '录入资料', '生成病历'].map((n, i) => `<span class="${d.step >= i + 1 ? 'done' : ''}"><b>${i + 1}</b>${n}</span>`).join('')}</div>` : ''}${d.step === 1 ? stepOne() : d.step === 2 ? entry() : read()}</div>`;
      const rail=el.querySelector('.docRail');
      if(rail){
        const active=rail.querySelector('[aria-pressed=true]');
        if(active)rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
        const arrow=el.querySelector('[data-do=slide]');
        const update=()=>{arrow.hidden=rail.scrollWidth<=rail.clientWidth;arrow.textContent=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2?'‹':'›'};
        rail.onscroll=update;update();
      }
    }
    el.oninput = (ev) => {
      const t = ev.target;
      if(t.id==='addendum'){d.addenda??={};d.addenda[d.focus]=t.value;change();return}
      if (t.id === 'raw') {inferred=null;d.raw=t.value;delete d.smart;delete d.fieldEdits;if($('recognized'))$('recognized').innerHTML=recognized();}
      else if (t.id === 'more') d.more = t.value;
      else if (t.hasAttribute('data-doc')) {
        const i = t.dataset.doc,
          k = Object.keys(d.docs)[i];
        d.docs[k] = t.value;
        const btn=el.querySelector('[data-do="docTab:'+(catalog().indexOf(k)+1)+'"]');
        if(btn){
          btn.querySelector('i').className='docDot '+(ready(k)?'done':'waiting');
          btn.setAttribute('aria-label',label(k)+(ready(k)?' · 已生成':' · 未生成'));
        }
        $('qc' + i).innerHTML = qc(t.value, k, fieldsFor(k),sourceFor(k));
      } else return;
      change();
    };
    el.onchange = (ev) => {
      const t = ev.target;
      if (t.type === 'checkbox') {
        d.pick = Array.from(el.querySelectorAll(':checked'), (x) => x.value);
        next(2, false);
      }
      if (t.id === 'tpl' || t.id === 'ctpl') {
        inferred=null;d.tpl = t.value;
        if (!course && chosen()) d.dx = chosen().name;
        next(d.step, false);
      }
      if(t.id==='courseDx'){
        d.courseDx=t.value;d.tpl='';next(2,false);return;
      }
      if (t.id === 'type') {
        d.type = t.value;
        d.tpl = '';
        next(2, false);
      }
      if (t.id === 'patient') {
        const r = db().records.find((x) => x.uid === t.value);
        const switchTo = () => {
          const n = start(true);
          if (r) {
            n.uid = r.uid;
            for (const k of [...Object.keys(Cases.attrs), 'status']) n.meta[k] = r[k] || '';
          }
          n.type = d.type;
          undo.clear();delete d.fieldEdits;delete d.smart;delete d.courseDx;delete d.sectionMap;delete d.sources;delete d.firstReview;
          delete d.uid;
          Object.assign(d, n);
          next(2);
        };
        if (d.raw || Object.keys(d.docs).length)
          U.confirm({ title: '切换病例并清空本次续写草稿？' }).then((ok) => (ok ? switchTo() : paint()));
        else switchTo();
      }
    };
    bind(el, async (act) => {
      const [a, i] = act.split(':'),
        k = i ? Object.keys(d.docs)[+i] : null,
        area = el.querySelector('[data-doc="' + i + '"]');
      if (a === 'cancel') {
        stopped = true;
        paint();
        return;
      }
      if (busy) return;
      if(a==='slide'){
        const rail=el.querySelector('.docRail');
        rail.scrollTo({left:rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2?0:rail.scrollLeft+rail.clientWidth*.8,behavior:'smooth'});
        return;
      }
      if(a==='docTab'){d.focus=catalog()[Number(i)-1]||'';return next(3)}
      if(a==='completeOne'||a==='completeRest'){
        if(!Store.get().apiEnabled)return U.toast('请先在设置中配置 AI 接口');
        if(course||!d.focus||ready(d.focus))return;
        if(!d.tpl)d.tpl='admission-generic';
        if(!flush())return;
        return review(true,a==='completeOne'?[d.focus]:catalog().filter(k=>!ready(k)));
      }
      if(a==='learn'){
        if(flush())Coach.learn(paint);
        return;
      }
      if(a==='fix' && area){
        return Coach.revise(area,fieldsFor(k),sourceFor(k),d.meta,
          [Coach.focus(specialty(),k),db().writingStyle?.enabled?Coach.style():''].join('\n'),
          old=>{undo.set(k,old);$('undo'+i).hidden=false;});
      }
      if(a==='undoFix' && area && undo.has(k)){
        if(!(await U.confirm({title:'恢复修订前的整份文书？',text:'之后的手动修改也将撤销。'})))return;
        area.value=undo.get(k);undo.delete(k);$('undo'+i).hidden=true;
        area.dispatchEvent(new Event('input',{bubbles:true}));return;
      }
      if (a === 'new') return move(start(course), key);
      if (a === 'dx') return pickDx();
      if (a === 'before') return next(1);
      if (a === 'entry' && !course && !chosen()) return next(1);
      if (a === 'next' && !chosen()) {
        const fallback = tpls.find(t=>t.id==='admission-generic');
        if(!fallback || d.tpl) return U.toast('请重新选择启用的模板');
        d.tpl=fallback.id;
        d.pick=['admission'];
      }
      if (a === 'next' || a === 'entry') return next(2);
      if (
        a === 'clear' &&
        (await U.confirm({
          title: '清空录入区？',
          text: '同时清空本次核对信息。已有文书不变，换患者请使用新患者。',
        }))
      ) {
        inferred=null;d.raw = '';delete d.addenda;delete d.smart;delete d.fieldEdits;
        if (!d.uid) d.meta = { status: '住院中' };
        next(2, false);
      }
      if (a === 'fold' || a === 'expand') {
        if (!d.raw.trim() && a === 'fold' && !course && keys().includes('admission')) return el.querySelector('[data-do=review]').click();
        if (!d.raw.trim() && a === 'fold') return U.toast('尚未录入资料');
        d.fold = a === 'fold';
        next(2, false);
      }
      if (a === 'all' || a === 'none') {
        d.pick = a === 'all' ? W.queue.map((x) => x.k) : [];
        next(2, false);
      }
      if (/^v[ABC]$/.test(a)) {
        d.ver = a[1];
        next(2, false);
      }
      if (a === 'review' || a==='direct') {
        if (
          a!=='direct' && Object.keys(d.docs).length &&
          (course || keys().some((k) => Object.hasOwn(d.docs, k))) &&
          !(await U.confirm({
            title: '重新生成选中文书？',
            text: '相同类型的手动修改会被替换。原归档不变。',
          }))
        )
          return;
        return review(a==='direct');
      }
      if (a === 'read') return next(3);
      if (a === 'copy')
        k
          ? U.copy(d.docs[k])
          : Documents.copyAll(course && d.docs.daily ? { 日常病程记录: d.docs.daily } : d.docs);
      if (a === 'word')
        Documents.choose(course && d.docs.daily ? { 日常病程记录: d.docs.daily } : d.docs, ready(d.focus)?d.focus:'');
      if(a==='quick')return quickZone();
      if (a === 'polish') Assistant.suggest(area, '只调整病历文字表述，不改变事实和数值。', true);
      if (a === 'finish') {
        if (!flush()) return;
        const prev = db().records.find((x) => x.uid === d.uid);
        if (!Object.values(d.docs).some((t) => t.trim())) return U.toast('暂无正文');
        sheet(
          '确认归档',
          `<label>姓名或病例代号<input id="caseName" value="${e(d.meta.name)}"></label><label>住院号<input id="caseNo" value="${e(d.meta.id)}"></label><select id="finalStatus">${['住院中', '已出院'].map((t) => opt(t, t, d.meta.status)).join('')}</select><p>${prev ? '将更新关联病例，保留其他文书。' : '新建本地病例。'}请先核对文书与患者信息。</p>${bt('commit', '确认归档', 'primary full')}`,
          (p, close) =>
            bind(p, (b) => {
              if (b !== 'commit') return;
              const name = $('caseName').value.trim(),
                id = $('caseNo').value.trim();
              if (!name) return U.toast('请输入姓名或代号');
              if (id && db().records.some((x) => x.id === id && x.uid !== d.uid))
                return U.toast('住院号已存在，请从病例页继续书写');
              const docs = { ...prev?.docs }, sectionMap={...prev?.sectionMap};
              for (const [k, v] of Object.entries(d.docs)) {
                let target = k;
                if (course && (k === 'daily' || Object.hasOwn(docs, k)))
                  target =
                    (W.course[k]?.name || title(k)) +
                    ' · ' +
                    new Date().toLocaleString() +
                    ' ' +
                    uid().slice(-4);
                docs[target] = v;
                sectionMap[target]=fieldsFor(k);
              }
              if (prev && course && prev.name && name !== prev.name)
                return U.toast('关联病例姓名不同，请先核对');
              const record = {
                ...prev,
                ...d.meta,
                name,
                id,
                status: $('finalStatus').value,
                uid: d.uid || uid(),
                docs,
                at: Date.now(),
                firstReview: Object.hasOwn(d.docs,'first') && !(course && prev?.docs?.first) ? d.firstReview || '' : prev?.firstReview || '',
                sectionMap,
                addenda: course ? prev?.addenda||{} : d.addenda||{},
                raw: course ? prev?.raw || '' : d.raw,
                dx: course ? prev?.dx || '' : d.dx,
                tpl: course ? prev?.tpl || '' : d.tpl,
              };
              if (
                save({ records: [record, ...db().records.filter((x) => x.uid !== record.uid)], [key]: null })
              ) {
                close();
                U.toast('已归档');
                Router.go(Router.make('archive', record.uid));
              }
            }),
        );
      }
    });
    paint();
  }
  App.register('write', render);
  App.register('course', render);
  return { use, resume, fromAssistant:raw=>move({...start(),raw}), fresh: () => move(start()), flush };
})();
