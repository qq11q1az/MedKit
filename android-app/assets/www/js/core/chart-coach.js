window.ChartCoach=(()=>{
  const {e,bt,bind,sheet,$}=G;
  const numbered=/^\s*(?:[（(]?\d{1,2}[.、．)）]|[一二三四五六七八九十]+、)/;
  const titles=[...new Set(WritingData.templates.flatMap(t=>t.sections.map(s=>s.h)))];
  function style(){
    const x=G.db().writingStyle;
    if(!x || !['samples','chars','lines','numbered','semis','inline'].every(k=>Number.isSafeInteger(x[k]) && x[k]>=0) || !x.lines)return '';
    const ratio=x.numbered/x.lines;
    return '【个人书写风格】'+(ratio>=.35?'习惯编号分条':ratio<=.15?'偏好连续叙述':'编号与段落并用')+
      '，正文平均每行约'+Math.round(x.chars/x.lines)+'字，'+(x.semis/x.lines>.25?'常用分号串联并列项':'优先自然分句')+
      (x.inline>=x.samples?'，习惯标签式归纳':'')+'。只调整措辞与排版，不改变固定标题、事实及必要内容。';
  }
  function styleButton(){
    return bt('learn','个人书写风格'+(style()?' · '+G.db().writingStyle.samples+' 份':''),'mini');
  }
  function learn(refresh){
    const current=style();
    sheet('个人书写风格','<small>只在本机统计行长、编号、分句和标题习惯，不保存或发送范文。请粘贴本人脱敏定稿，不要使用未核对的 AI 草稿。</small><p>'+e(current||'尚无样本')+'</p>'+
      '<textarea id="styleExample" rows="7" placeholder="每次粘贴一份定稿"></textarea>'+
      bt('collect','学习这份样本','primary full')+(current?bt('toggle',G.db().writingStyle.enabled?'暂停使用':'启用风格','full')+bt('forget','清除统计','full'):''),
      (p,close)=>bind(p,a=>{
        const old=current?G.db().writingStyle:null;
        let next;
        if(a==='collect'){
          const lines=$('styleExample').value.split(/\n+/).map(s=>s.trim().replace(/^#+\s*/,'' )).filter(Boolean);
          const body=lines.filter(s=>!titles.includes(s) && s.length>=4);
          if(body.join('').length<60)return U.toast('请提供至少60字正文');
          next={enabled:true,samples:1,lines:body.length,chars:body.join('').length,
            numbered:body.filter(x=>numbered.test(x)).length,semis:body.filter(x=>/[；;]/.test(x)).length,
            inline:body.filter(x=>titles.some(t=>x.startsWith(t+'：'))).length};
          if(old)for(const k of Object.keys(next))if(k!=='enabled')next[k]+=old[k];
        }else if(a==='forget')next=null;
        else if(a==='toggle')next={...old,enabled:!old.enabled};
        else return;
        if(G.save({writingStyle:next})){close();refresh();U.toast('风格设置已更新');}
      }));
  }
  function profile(t){
    const name=t?.id?.startsWith('dx:')?t.id.slice(3):'';
    if(!Object.hasOwn(Specialties.profiles,name))return null;
    const dept=Data.med().tpl.tplAll.x[name][0];
    const label=Data.med().tpl.tplAll.d.find(x=>x[0]===dept)?.[1]||'';
    return {name,dept,label,focus:Specialties.profiles[name],general:Specialties.groups[dept]};
  }
  const stages={
    admission:'按时间组织主诉和现病史；专科情况只整理已查明的相关表现，初步诊断后留签名，不写处理方案。',
    first:'列病例特点、诊断依据和与主诉相关的鉴别分析，原文无计划时也要结合本例起草拟行方案，与已确定计划分开。',
    round:'区分汇报与上级意见，未记录的意见不代拟。',
    daily:'对照前次与今日，逐项区分新发现、明确变化、待复查和未提供，勿沿用旧数值。',
    operation:'按实际术式、部位、操作时序、术中发现、处理及记录者整理，不套用其他术式。',
    postop_first:'按手术事实、术后即刻状态、已记录处理及观察重点分开。',
    postop:'仅记录本次术后变化、切口或相关部位情况、复查和已记录的调整。',
    discharge:'分别归纳入院情况、诊疗经过、转归与明确出院安排，不推测出院日期或医嘱。',
    difficult:'区分各发言人观点、尚存分歧和已确认结论。',
    transfer:'明确转出转入科室、原因、病情与交接事项。',
    handover:'概括交班前经过、当前状态、未决事项与已定安排。',
    takeover:'明确接班时点，区分交班信息与接班后重新评估。',
    rescue:'逐时点列病情、已执行处置及反应，不推算缺失的时间。',
    invasive:'按操作指征、部位、过程和实际结果记录，不代填知情同意。',
    preop_summary:'列术前依据、拟行方案和已记录风险，区分拟行与已行。',
    inout24h:'区分入院与出院时点，依次核对入院情况、诊疗经过、离院状态和交代内容。',
    death24h:'按入院、病情变化、抢救和死亡记录排序，不推算死亡时间、原因或诊断。',
    death_record:'分开记录救治经过、死亡时间、死亡原因和死亡诊断，缺失处留待核实。',
    death_discuss:'区分已记录的死亡事实、发言人意见与主持人总结，不代写参与人员或结论。',
    preop_discuss:'分别记录发言内容、争议及实际形成的意见，不代拟参与人员。'
  };
  function focus(x,k){
    if(!x)return '';
    const prior=window.CLIN_DX?.[x.name];
    return ['【科室】'+x.label+'：'+x.general,'【病种书写重点】'+x.name+'：'+x.focus,
      '【本次任务】'+(stages[k.replace(/^daily[34]$/,'daily')]||'按文书类型整理时点、事实与责任人，缺失项注明需核实。'),
      ['first','round','difficult'].includes(k) && Specialties.contrast[x.dept]?'【辨析重点】'+Specialties.contrast[x.dept]+'。结合本例证据，缺少鉴别信息时标明不确定性。':'',
      k==='first' && prior?.ddx?.length?'仅供鉴别方向筛选：'+prior.ddx.join('、'):'',
      '上述项目仅作核对提示；未提供不等于阴性或正常，不得填入模板示例中的数值或给药方案。'].filter(Boolean).join('\n');
  }
  function sections(k,t){
    if(t?.custom || t?.changed)return [...t.sections];
    return [...(WritingData.spec[k]?.required || t?.sections || [])];
  }
  function redact(s,meta){
    let v=String(s).replace(/(?:姓名或代号|患者姓名|姓名|住院号|床号|手机|电话|地址|身份证号?)\s*[:：]\s*[^，,；;\s]+/g,'【已脱敏】');
    for(const k of ['name','id','bed']){
      const val=String(meta[k]||'').trim();
      if(val.length>=2 && (k==='name'|| !/^\d+$/.test(val)||val.length>=6))v=v.replaceAll(val,'【已脱敏】');
    }
    return gxSanitize(v).text;
  }
  function previous(d,record,keys,course){
    const pool={...record?.docs,...(course?{}:d.docs)};
    return Object.entries(pool).reverse().filter(([k,v])=>v?.trim() && (course||!keys.includes(k)))
      .map(([k,v])=>({title:Documents.name(k),text:redact(v,d.meta)}));
  }
  function priorPanel(items){
    if(!items.length)return '';
    return '<details><summary>引用前序文书 · 同一病例（选填）</summary><small>只引用你选择并核实的内容。请确认日期与患者，删除身份信息；最多 3000 字。</small>'+
      '<select id="prevDoc"><option value="">不引用</option>'+items.map((x,i)=>'<option value="'+i+'">'+e(x.title)+'</option>').join('')+
      '</select><textarea rows="6" id="prevText" maxlength="3000" placeholder="可编辑历史摘要，不会改动原文"></textarea></details>';
  }
  function priorInput(items){
    if(!items.length)return;
    $('prevDoc').onchange=()=>{
      const item=items[$('prevDoc').value];
      $('prevText').value=item?(item.text.length>3000?item.text.slice(0,1250)+'\n【中段省略，发送前核实】\n'+item.text.slice(-1700):item.text):'';
    };
  }
  function priorBlock(meta){
    const t=$('prevText')?.value.trim().slice(0,3000);
    if(!t)return '';
    return '【前序文书·历史资料】仅供衔接，不把既往检查、医嘱或体征当成本次结果。明确时点，有可比资料才描述变化，矛盾列入核对项。\n'+redact(t,meta)+'\n【前序结束】';
  }
  function parts(text,fields){
    const found=[];
    let offset=0;
    for(const line of text.split('\n')){
      const clean=line.trim().replace(/^#+\s*/,'').replace(/^[一二三四五六七八九十\d]+[、.．]\s*/,'');
      const h=fields.find(x=>clean===x||clean.startsWith(x+'：')||clean.startsWith(x+':'));
      if(h)found.push({title:h,start:offset,body:offset+line.indexOf(h)+h.length});
      offset+=line.length+1;
    }
    return found.map((v,i)=>{
      const end=found[i+1]?.start??text.length;
      return {...v,end,value:text.slice(v.body,end).replace(/^\s*[:：]?\s*/,'').trim()};
    });
  }
  function audit(text,fields,raw){
    const list=parts(text,fields), issues=[];
    const measures=s=>s.match(/\d+(?:\.\d+)?(?:\/\d+)?\s*(?:mmHg|mg|μg|mmol\/L|次\/分|岁|年|天|℃|%|kg|mL|cm|mm)/gi)?.map(x=>x.replace(/\s/g,'').toLowerCase())||[];
    const known=new Set(measures(raw));
    for(const h of fields){
      const hits=list.filter(x=>x.title===h);
      if(!hits.length){issues.push({title:h,reason:'缺少独立小节'});continue;}
      if(hits.length>1)issues.push({title:h,reason:'标题重复，请手动合并'});
      const body=hits[0].value;
      if(body.length>24 && list.some(y=>y.title!==h && y.value===body))
        issues.push({title:h,reason:'与另一小节正文完全重复'});
      for(const [a,b] of [['左眼','右眼'],['左侧','右侧'],['左下肢','右下肢'],['左上肢','右上肢']]){
        if((raw.includes(a)&&!raw.includes(b)&&body.includes(b))||(raw.includes(b)&&!raw.includes(a)&&body.includes(a)))
          issues.push({title:h,reason:'侧别与原文可能不一致：'+a+' / '+b});
      }
      if(!body || /【待补充|资料未提供|尚待核实/.test(body))issues.push({title:h,reason:'有缺项，请回查原文'});
      const extra=[...new Set(measures(body).filter(v=>!known.has(v)))];
      if(extra.length)issues.push({title:h,reason:'原文未匹配数值：'+extra.join('、')});
      if(/否认|未见异常|未闻及|未行检查/.test(body))issues.push({title:h,reason:'核对阴性表述有无原始依据'});
      if(h==='鉴别诊断' && body.split('\n').filter(x=>numbered.test(x)).length<3)
        issues.push({title:h,reason:'鉴别分析较少，核对是否遗漏相关方向'});
      if(h==='诊断依据' && !['病史','主诉','症状','体征','辅助检查'].every(x=>body.includes(x)))
        issues.push({title:h,reason:'请核对五项诊断依据'});
      if(h==='诊疗计划' && body.length<18)issues.push({title:h,reason:'计划内容较少，请对照已记录安排'});
    }
    return issues;
  }
  function revise(area,fields,raw,meta,context,remember){
    const original=area.value;
    if(!fields.length)return U.toast('没有可定位的小节，请选中文字后优化');
    const issues=audit(original,fields,raw), list=parts(original,fields);
    const options=[...new Set([...issues.map(x=>x.title),...fields])];
    sheet('逐节核对与修订','<small>只修改选中的小节。提示来自格式和原文匹配，不代表医学结论。</small>'+
      (issues.map(x=>'<p>'+e(x.title)+' · '+e(x.reason)+'</p>').join('')||'<p>没有发现上述格式问题。</p>')+
      '<label>修订小节<select id="fixSection">'+options.map((h,i)=>'<option value="'+i+'">'+e(h)+'</option>').join('')+'</select></label>'+
      '<label>当前段落<textarea id="fixOld" readonly rows="4"></textarea></label>'+
      '<label>修订要求<textarea id="fixNote" rows="3" placeholder="如：补回原文中的时间线，删除重复内容"></textarea></label>'+
      bt('revise','核对修订请求','primary full'),(panel,close)=>{
        const selected=()=>options[+$('fixSection').value];
        const sync=()=>{$('fixOld').value=list.find(x=>x.title===selected())?.value||'';};
        $('fixSection').onchange=sync;sync();
        bind(panel,a=>{
          if(a!=='revise')return;
          const h=selected(), hit=list.filter(x=>x.title===h);
          if(hit.length>1)return U.toast('请先手动合并重复标题');
          const target=hit[0];
          const before=list.find(x=>fields.indexOf(x.title)>fields.indexOf(h));
          const start=target?.start??before?.start??original.length, end=target?.end??start;
          const prompt=['仅修订「'+h+'」小节。只返回该节正文，不含标题或解释；保留原文事实，不推断阴性结果、诊断或医嘱。资料不足直接说明，不签名。',
            context,'核对提示：'+issues.filter(x=>x.title===h).map(x=>x.reason).join('；'),
            '原始资料：'+raw,'待核对草稿（非事实依据）：'+(target?.value||'空'),
            '修订要求：'+$('fixNote').value].join('\n');
          if(!Store.get().apiEnabled)return U.toast('请先配置 AI 接口');
          close();
          Assistant.review(redact(prompt,meta),answer=>{
            if(!area.isConnected || area.value!==original)throw Error('原稿已变化，请重新核对');
            const body=answer.trim();
            if(!body||parts(body,fields).length||/<\/?[a-z]+[ >]/i.test(body))
              throw Error('返回含标题或其他小节，未修改原稿');
            if(/【已脱敏/.test(body))throw Error('回复含脱敏标记，请移除身份字段后重试，原文未改');
            const replacement=(start && !original.slice(0,start).endsWith('\n')?'\n\n':'')+h+'\n'+body+
              (end<original.length?'\n\n':'');
            remember(original);
            area.value=original.slice(0,start)+replacement+original.slice(end);
            area.dispatchEvent(new Event('input',{bubbles:true}));
          });
        });
      });
  }
  return {redact,style,styleButton,learn,profile,focus,sections,previous,priorPanel,priorInput,priorBlock,audit,revise};
})();
