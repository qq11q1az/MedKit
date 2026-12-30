window.Assistant = (() => {
  const { e, $, bt, bind, sheet } = G;
  const style={medical:'临床实用',summary:'简短回答',teaching:'教学详解'};
  const clinicalVoice=[
    '按住院病历的书面语书写，不出现对话、教学解释、写作说明或评价性套话。先忠实理解原意，再将口语转换为准确的临床术语。',
    '如“走快了胸口疼，歇一会就好”写作“快走时出现胸痛，休息后缓解”；“三天前开始咳嗽，昨天更厉害”写作“咳嗽3天，加重1天”。示例只说明措辞，禁止带入本例。',
    '保留部位、侧别、时序、持续时间、程度、诱因、缓解方式、否定范围、检查单位及信息来源。含义不明的患者自述应如实转述，不能靠改写增加症状、推断病因或升级为确诊。既往史、家族史与本次病情分开。'
  ].join('\n');
  function chatPrompt(s){
    const preference={summary:'优先用一两句话回答，保留关键条件。',teaching:'先讲结论，再结合问题解释判断依据和容易混淆之处。',medical:'用临床同行交流的简洁措辞。患者提问时换用易懂的表达。'};
    return [
      '你是通用 AI 助手，也能处理非医学问题，不要求提供病例。使用提问者的语言，直接回应具体问题。',
      '医学问题先答最影响当前决策的一点，再按需解释依据、鉴别方向、下一步和紧急情况。结合已有症状、时间线与检查，指出哪些信息会改变判断；只追问关键缺口。区分一般知识与个体判断，证据不足时说明局限。不得编造指南、文献或联网查询经历。',
      '默认用自然短段落，不复述问题、不寒暄、不加泛泛总结或邀请追问。不套固定提纲、不用装饰符号、表情、分隔线、Markdown 标题或加粗。只有确有并列步骤才用简短编号。用户明确要求的格式优先。',
      preference[s.aiStyle]||preference.medical,
      '仅在要求改写病历或病例简介时执行以下文书规则：'+clinicalVoice
    ].join('\n');
  }
  function plainChat(answer,question){
    if(/markdown|代码|原样|逐字|表格|保留格式/i.test(question)||answer.includes('\x60\x60\x60'))return answer;
    return answer.replace(/^\s{0,3}#{1,6}[ \t]+/gm,'').replace(/\*\*([^*\n]+)\*\*/g,'$1')
      .replace(/^[ \t]*(?:---+|\*\*\*+)[ \t]*$/gm,'').replace(/\n{3,}/g,'\n\n').trim()||answer;
  }
  function check(s) {
    let url;
    try {
      url = new URL(s.apiEndpoint);
    } catch {
      throw Error('请填写完整接口地址');
    }
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !(
        url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      )
    )
      throw Error('请用 HTTPS 或本机地址，不要在地址中填写密钥');
    if (!s.apiModel.trim()) throw Error('请填写模型名');
    if (!s.apiKey && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      throw Error('尚未填写密钥');
    if (/^\/$/.test(url.pathname)) url.pathname='/v1/chat/completions';
    else if (/\/v\d+\/?$/.test(url.pathname)) url.pathname=url.pathname.replace(/\/?$/,'/chat/completions');
    return url;
  }
  async function call(s, text, ctrl, test = false, documentMode = false, chat = null) {
    const url = check(s);
    const timer = setTimeout(() => ctrl.abort(), test ? 30000 : documentMode ? 180000 : 90000);
    try {
      const r = await fetch(url.href, {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: ctrl.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(s.apiKey ? { Authorization: 'Bearer ' + s.apiKey } : {}),
        },
        body: JSON.stringify({
          model: s.apiModel,
          stream: false,
          max_tokens: test ? 256 : 8000,
          ...((documentMode || test || chat) && url.hostname==='api.deepseek.com'
            ? {thinking:{type:'disabled'}} : {}),
          messages: [
            {
              role: 'system',
              content:
                test ? '仅回复 OK。' : chat ? chatPrompt(s) :
                documentMode==='parse' ? '你是资料提取助手。仅从输入逐字分类提取信息，保留时间、单位和否定词，不补全、不推断。只输出指定 JSON。' :
                documentMode==='first' ? clinicalVoice+'\n你是首次病程记录起草助手。用规范病历文体写有证据的分析，不是简单摘录。区分客观病情、鉴别分析和拟行计划。即使原文未列计划，仍须基于现有临床证据主动起草个体化诊疗计划，使用拟行语气，禁止把建议写成已执行的治疗。可讨论鉴别依据和验证方法，不得虚构患者表现、检验、评分、处方或已执行的医嘱。未提供的细项直接略去，禁止用括号、脚注或免责声明解释缺项。仅关键疑点放在文末需核对项，不写评论式总结。严格按标题清单分段，纯文本输出。' :
                documentMode ? clinicalVoice+'\n你是病历书写助手。用规范连贯的病历段落替换范文，依据原文和人工核实资料，绝不自行补写检查、阴性结论、诊断、处方、医嘱或查房意见。资料缺失不等于未检查。模板中的病例不是本患者。只输出中文纯文本正文。' :
                clinicalVoice+'\n仅辅助整理，不编造患者信息、诊断、数值或出处。',
            },
            ...(chat || []),
            { role: 'user', content: text },
          ],
        }),
      });
      if (!r.ok) {
        const reason = {400:'请求参数或输入长度不符合接口要求',401:'密钥无效',402:'账户余额不足',403:'无访问权限',404:'地址或模型不可用',429:'限流或额度不足'};
        throw Error('HTTP ' + r.status + ' · ' + (reason[r.status] || '请检查接口与模型'));
      }
      const j = await r.json(), choice=j?.choices?.[0], v=choice?.message?.content;
      if(j?.error) throw Error('接口返回错误，请核对模型、额度和请求参数');
      if(choice?.finish_reason==='length') throw Error(chat?'回答超出长度限制，请分段提问':'输出达到长度限制，已丢弃残缺正文。请缩短附加要求或改用缩略版');
      if(choice?.finish_reason==='content_filter') throw Error('接口过滤了本次输出');
      if(choice?.finish_reason && choice.finish_reason!=='stop') throw Error('接口未正常完成正文输出');
      if(typeof v!=='string' || !v.trim()) throw Error(choice?.message?.reasoning_content ?
        '模型只返回了推理过程，没有正文' : '接口未返回正文，请重试或切换模型');
      return v.trim();
    } catch (err) {
      if(ctrl.signal.aborted) throw Error('请求超时或已取消');
      if(err instanceof TypeError) throw Error('网络请求失败，请检查网络、接口地址及跨域权限');
      if(err instanceof SyntaxError) throw Error('接口未返回 JSON，请检查地址');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  // 对应旧版 validateDocHtml / splitReview：只解析纯文本，不渲染模型 HTML。
  function headingLines(text,sections){
    return text.split(/\r?\n/).map(line=>{
      const clean=line.trim().replace(/^(?:[一二三四五六七八九十\d]+[、.．]|[（(][一二三四五六七八九十\d]+[）)])\s*/,'');
      const title=sections.find(h=>clean===h||clean.startsWith(h+'：')||clean.startsWith(h+':'));
      if(!title)return line;
      const rest=clean.slice(title.length+1).trim();
      return rest?title+'\n'+rest:title;
    }).join('\n');
  }
  // 只处理 AI 返回的正文；保留用户原文、明确否认、待回报和需核对项。
  function clinicalLine(line){
    const value=line
      // 不只删括号：无依据的阴性结论必须同注释一起去掉。
      .replace(/(^|[，,；;。]|[：:])\s*(?:\d+[.、．]\s*)?(?:既往)?(?:无明确|否认|无)[^。；;，,（）()]{1,90}[（(](?:原文|资料|病史)(?:中)?未(?:提供|提及|记录)[^）)]*[）)]/g,'$1')
      .replace(/[（(]注[：:][^()（）\n]{0,140}(?:原文|资料)(?:中)?未(?:提供|记录|提及|说明)[^（）()\n]*[）)]/g,'')
      .replace(/(^|[，,；;。])\s*(?:此为|是|为|系)?本次就诊(?:的)?核心问题[。.]?$/,(m,sep)=>sep?'。':'')
      .replace(/^(?:注[：:])?[^。；，]{1,35}(?:原文|资料)未提供[，,]?(?:需核实|暂不构成定论)?[。.]?$/,'')
      .replace(/^[。；，]+|[，；。](?=。)/g,'').trim();
    return /^(?:\d+[.、．]\s*)?(?:(?:既往史|病史|症状|体征|主诉|查体|辅助检查)[：:])?[。.]?$/.test(value)?'':value;
  }
  function parseFirst(text,job){
    const lines=text.replace(/\\\./g,'.').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const marker=lines.findIndex(s=>/^需核对项(?:[：:（(]|$)/.test(s));
    const review=marker<0?[]:lines.splice(marker).slice(1);
    const headings=job.sections, blocks=new Map();
    let current='';
    for(const line of lines){
      const h=line.replace(/^[一二三四五六七八九十\d]+[、.．]\s*/,'').replace(/[：:]$/,'').trim();
      if(headings.includes(h)){
        if(blocks.has(h))throw Error('标题重复：'+h+'，请重试本份');
        current=h;blocks.set(h,[]);
      }else if(current){const value=clinicalLine(line);if(value)blocks.get(current).push(value);}
    }
    const missing=headings.filter(h=>!blocks.has(h));
    if(missing.length)throw Error('首次病程不完整，缺少：'+missing.join('、')+'。请重试本份');
    const notes=new Set(review);
    for(const [h,body] of blocks){
      for(let i=body.length-1;i>=0;i--){
        if(/^(?:\d+[.、．]\s*)?(?:(?:职业|婚姻|一般情况|个人史|婚育史|主诉|病史|症状|体征|辅助检查|查体)[：:]\s*)?(?:资料未提供|未提供|未记录|—)[。.]?$/.test(body[i]))body.splice(i,1);
      }
      const value=body.join('\n');
      if(!value && ['初步诊断','诊断依据','鉴别诊断','诊疗计划'].includes(h))notes.add(h+'：请核实依据并补充。');
      if(h==='签名与审签' && !value)body.push('记录医师：','主治医师审签：');
    }
    if(!headings.some(h=>!['记录时间','签名与审签'].includes(h)&&blocks.get(h).length))throw Error('首次病程无有效正文，请重试');
    if(notes.size>1)notes.delete('无');
    return {body:headings.map(h=>[h,...blocks.get(h)].join('\n')).join('\n\n'),
      review:[...notes].join('\n') || '请逐项核实诊断、鉴别分析与诊疗计划。'};
  }
  function narrative(text,sections){
    const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const out=[];
    for(const source of lines){
      const line=clinicalLine(source);
      if(!line)continue;
      if(/^(?:资料未提供|未提供|未记录|—)[。.]?$/.test(line))continue;
      if(sections.includes(line) && out.length)out.push('');
      out.push(line);
    }
    return out.join('\n').trim() || '资料未提供。';
  }
  // 候选只在本机预览。无查体段、已有相关描述或未逐项确认时不写入。
  const examOptions=[
    [/颈静脉|颈脉/,'颈静脉无怒张。'],
    [/啰音|罗音|湿鸣|水泡音|肺部听诊|呼吸音/,'双肺未闻及湿啰音。'],
    [/心脏听诊|心音|杂音|瓣膜/,'心脏各瓣膜听诊区未闻及杂音。'],
    [/腹痛|压痛|触痛|腹部|腹软/,'腹部无压痛。'],
    [/下肢|水肿|浮肿|腿肿|踝肿|肿胀/,'双下肢无水肿。']
  ];
  function candidates(job,text){
    if(!job.examSource || !job.sections.includes('体格检查') || !text.split('\n').includes('体格检查'))return [];
    return examOptions.filter(([pattern])=>!pattern.test(job.examSource+'\n'+text)).map(([,sentence])=>sentence);
  }
  function includeExam(job,text,panel,i){
    const selected=candidates(job,text).filter((_,n)=>panel.querySelector('[data-exam="'+i+'-'+n+'"]')?.checked);
    if(!selected.length)return text;
    const lines=text.split('\n'),start=lines.indexOf('体格检查')+1;
    let end=start;
    while(end<lines.length && !job.sections.includes(lines[end]))end++;
    const existing=lines.slice(start,end).filter(v=>v.trim()&&!/^资料未提供[。.]?$/.test(v));
    lines.splice(start,end-start,...existing,selected.join(''),'');
    return lines.join('\n').trim();
  }
  function documents(jobs, apply, s={...Store.get()}, immediate=false) {
    if(!s.apiEnabled) return U.toast('请先配置 AI 接口');
    const host=check(s).host;
    const prompts=jobs.map(job=>gxSanitize(job.prompt).text.trim());
    sheet('AI 生成病历','<small>'+e(host)+' · '+e(s.apiModel)+' · 共 '+jobs.length+
      ' 份。已完成资料整理，关闭将丢弃未应用结果。</small>'+
      bt('send','停止生成','primary full')+
      '<p id="reply" role="status"></p><div id="preview"></div><div id="docActions" class="actions"></div>',
      (panel,close)=>{
        const send=panel.querySelector('[data-do=send]');
        const out=$('reply'),preview=$('preview'),actions=$('docActions');
        let active=null, stopped=false;
        const results=new Map(), reviews=new Map();
        function reviewFlags(text,i){
          const raw=prompts[i].split('资料原文：').pop().split('最高优先级：')[0];
          const flags=[];
          const absent=jobs[i].sections.filter(h=>!text.includes(h));
          if(absent.length)flags.push('需核对项：'+absent.join('、'));
          if(/否认|无相关家族史|未闻及/.test(text))
            flags.push('请逐项确认否认史、阴性体征与原文或本次核实内容一致。');
          if(/(?:无新增|未行|未做|未进行|未接受|未查|未见异常|正常范围|均正常)/.test(text))
            flags.push('核对是否确有检查或阴性记录，资料缺失不等同于未检查。');
          const numbers=new Set(raw.match(/\d+(?:\.\d+)?/g)||[]);
          const extra=[...new Set(text.match(/\d+(?:\.\d+)?(?=\s*(?:mmHg|mg|μg|mmol|次\/分|岁|年|月|日|天|℃|%))/gi)||[])].filter(n=>!numbers.has(n));
          if(extra.length)flags.push('以下数值未在原文中匹配，请核对：'+extra.join('、'));
          if(/【已脱敏】/.test(text))flags.push('正文仍含脱敏标记，请核对。');
          return flags.map(x=>'<p><b>核对提示：</b>'+e(x)+'</p>').join('');
        }
        const ob=new MutationObserver(()=>{
          if(!panel.isConnected){active?.abort();ob.disconnect();}
        });
        ob.observe($('modal'),{childList:true});
        function pendingExam(i){
          const items=candidates(jobs[i],results.get(i));
          if(!items.length)return '';
          return '<details open><summary>未记录体征 · 候选句（未写入）</summary><small>仅勾选本次已查且确认阴性的项目。应用时写入体格检查，未勾选不写入。</small>'+
            items.map((v,n)=>'<label class="field"><input type="checkbox" data-exam="'+i+'-'+n+'">我已核实：'+e(v)+'</label>').join('')+'</details>';
        }
        function render(msg){
          const complete=results.size===jobs.length;
          out.textContent=msg+' · 已完成 '+results.size+'/'+jobs.length;
          preview.innerHTML=jobs.map(({name},i)=>results.has(i)?
            '<details open><summary>'+e(name)+' · 待核对</summary>'+reviewFlags(results.get(i),i)+'<p class="pre">'+e(results.get(i))+'</p>'+(complete&&!active?pendingExam(i):'')+
            (reviews.has(i)?'<b>需核对项（不进入正文）</b><p class="pre">'+e(reviews.get(i))+'</p>':'')+'</details>':'').join('');
          actions.innerHTML=complete && !active ? bt('use','核对后应用全部','primary full'):'';
          send.textContent=active?'停止生成':complete?'全部重新生成':results.size?'继续生成未完成文书':'重试生成';
        }
        bind(panel,async a=>{
          if(a==='close'){active?.abort();return;}
          if(a==='use' && !active && results.size===jobs.length){
            const docs=Object.fromEntries(jobs.map((job,i)=>[job.name,includeExam(job,results.get(i),panel,i)]));
            close();
            return apply(docs,Object.fromEntries([...reviews].map(([i,v])=>[jobs[i].name,v])));
          }
          if(a!=='send')return;
          if(active){stopped=true;active.abort();return;}
          if(prompts.some(x=>!x))return render('发送内容不能为空');
          if(results.size===jobs.length){results.clear();reviews.clear();}

          stopped=false;
          let msg='AI 草稿已生成，请核对', current='';
          try{
            for(const [i,job] of jobs.entries()){
              if(results.has(i))continue;
              current=job.name;
              active=new AbortController();
              render('正在生成：'+current);
              const raw=await call(s,prompts[i],active,false,job.first?'first':true);
              if(!panel.isConnected || stopped)return;
              const cleaned=raw.replace(/(?:患者)?床号、姓名由本机处理[，,；;　 ]*/g,'').replace(/^#+[ \t]*/gm,'').replace(/\*\*([^*\n]+)\*\*/g,'$1').trim();
              const text=headingLines(cleaned,job.first?[...job.sections,'需核对项']:job.sections);
              const headings=new Set(text.split('\n').map(v=>v.trim()));
              const matched=job.sections.filter(h=>headings.has(h));
              if(!job.first && matched.length!==job.sections.length)
                throw Error('小节不完整，缺少：'+job.sections.filter(h=>!headings.has(h)).join('、')+'。请重试本份');
              if(!text || /^[\[{]/.test(text) || /\x60{3}|<\/?[a-z]+[ >]/i.test(text) ||
                 matched.length<Math.min(job.sections.length,2))
                throw Error('正文格式或小节不完整，请核对模板后重试');
              if(job.first){
                const parsed=parseFirst(text,job);
                if(job.sections.includes('诊疗计划')){
                  const lines=parsed.body.split('\n'),at=lines.indexOf('诊疗计划');
                  const plan=[];
                  for(const v of lines.slice(at+1)){if(job.sections.includes(v))break;plan.push(v)}
                  if(!plan.join('').trim() || /^(?:原文)?(?:未提供诊疗计划|无诊疗计划|待补充|【待补充[^】]*】)[。.]?$/.test(plan.join('').trim()))
                    throw Error('未生成具体诊疗计划，请补充临床资料或重试本份');
                }
                results.set(i,parsed.body);
                reviews.set(i,parsed.review);
              }else results.set(i,narrative(text,job.sections));
            }
          }catch(err){
            msg=current+'：'+(stopped?'已停止生成':err.message)+'。未覆盖原草稿';
          }finally{
            active=null;
            if(panel.isConnected){
              if(immediate && !stopped && results.size===jobs.length){
                const docs=Object.fromEntries(jobs.map((job,i)=>[job.name,results.get(i)]));
                close();
                return apply(docs,Object.fromEntries([...reviews].map(([i,v])=>[jobs[i].name,v])));
              }
              render(msg);
              out.scrollIntoView({block:'nearest'});
            }
          }
        });
        send.click();
      });
  }
  function review(text, apply, parsing=false) {
    const s = { ...Store.get() };
    if (!s.apiEnabled) return U.toast('请先到设置中配置 AI 接口');
    const dest = check(s).host,
      red = gxSanitize(text);
    sheet(
      '核对后发送',
      `<p>目标：${e(dest)} · ${e(s.apiModel)}。${red.hits ? '已遮盖 '+red.hits+' 处，请复核身份信息。' : '发送前请确认内容不含身份信息。'}</p><textarea id="request" rows="10">${e(red.text)}</textarea>${bt('send', '确认发送', 'primary full')}<p id="reply" class="pre"></p>`,
      (p, close) => {
        let ctrl,answer='',previous='',stopped=false;
        const out=$('reply'), input=$('request'), send=p.querySelector('[data-do=send]');
        const actions=document.createElement('div');
        actions.className='actions';
        out.after(actions);
        out.setAttribute('aria-live','polite');
        const ob=new MutationObserver(()=>{
          if(!p.isConnected){ctrl?.abort();ob.disconnect()}
        });
        ob.observe($('modal'),{childList:true});
        function paint(status){
          out.textContent=[status,answer?(parsing?'解析结果 · 继续后可逐项修改\n\n':'AI 草稿 · 需人工核对\n\n')+answer:''].filter(Boolean).join('\n\n');
          actions.innerHTML=answer?bt('copy','复制回复')+(apply?bt('use',parsing?'回填并核对':'核对后应用','primary'):''):'';
          send.textContent=answer && previous===input.value.trim()?'重新生成':'确认发送';
        }
        input.oninput=()=>{send.textContent=answer && previous===input.value.trim()?'重新生成':'确认发送'};
        bind(p,async (a,b)=>{
          if(a==='close'){ctrl?.abort();return}
          if(a==='copy')return U.copy(answer);
          if(a==='use'){
            if(previous!==input.value.trim())return U.toast('发送内容已更改，请重新生成');
            try { await apply(answer);close(); }
            catch(err){paint(err.message)}
            return;
          }
          if(a!=='send')return;
          if(ctrl){stopped=true;ctrl.abort();return}
          const msg=input.value.trim();
          if(!msg)return input.focus();
          if(msg!==previous)answer='';
          const request=ctrl=new AbortController();
          stopped=false;
          input.readOnly=true;
          send.textContent='停止生成';
          actions.replaceChildren();
          out.textContent='正在生成…';
          try{
            const result=await call(s,msg,request,false,parsing?'parse':false);
            if(!p.isConnected)return;
            if(request.signal.aborted)return paint('已停止生成');
            answer=result;previous=msg;paint('');
            out.scrollIntoView({block:'nearest'});
          }catch(err){
            if(p.isConnected)paint((stopped?'已停止生成':request.signal.aborted?'请求超时，可重试':err.message)+(answer?' · 已保留上次回复':''));
          }finally{input.readOnly=false;ctrl=null}
        });
      },
    );
  }
  function suggest(area, hint, selection = false) {
    const a = selection ? area.selectionStart : 0,
      b = selection ? area.selectionEnd : area.value.length;
    if (a === b) return U.toast('请先选择需要优化的文字');
    const old = area.value;
    review(hint + '仅返回修订文本。\n' + old.slice(a, b), (s) => {
      if (area.value !== old || !area.isConnected) throw Error('正文已变化，请重新选择');
      area.setRangeText(s, a, b, 'end');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  function open() {
    sheet(
      'AI 助手',
      `<div id="chatLog" role="log" aria-live="polite"></div>
        <div class="composer"><textarea id="ask"  aria-label="提问内容" placeholder="医学、学习、生活……有什么想问的？"></textarea><div class="askGuide">${['用通俗的语言解释什么是心排血量。','如何读懂一篇随机对照研究？','帮我制定一周英语学习计划。'].map((q,i)=>`<button data-do="prompt" data-question="${q}" title="${q}">${['医学知识','论文解读','日常学习'][i]}</button>`).join('')}</div></div>
        <div class="aiFoot"><small id="chatStatus" role="status"></small>${bt('chatSend','发送','primary')}</div>
        <div class="aiFoot"><small>仅发送本次提问和最近 6 轮对话，不读取病例。请勿输入身份信息。</small></div>
        <div class="aiFoot"><button class="btn mini" data-do="toWriter">转入病历书写</button>${bt('resetChat','清空对话','mini')}</div>`,
      (p, close) => {
        p.classList.add('assistantSheet');
        p.querySelector('.line').innerHTML=`<svg width="32" height="32" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M14 4Q15 16 27 17Q15 18 14 30Q13 18 1 17Q13 16 14 4Z" fill="#b3ffef55"/><path d="M25 1v10M20 6h10"/></svg><h3>AI 助手</h3><button data-go="#/settings?panel=ai" aria-label="接口设置" title="接口设置"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg></button><button data-do="close" aria-label="关闭"><svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="m4 4 12 12M16 4 4 16"/></svg></button>`;
        const input=$('ask'), log=$('chatLog'), status=$('chatStatus');
        const send=p.querySelector('[data-do=chatSend]'), guide=p.querySelector('.askGuide');
        const s={...Store.get()}, history=[];
        let ctrl=null,stopped=false;
        try{
          status.textContent=s.apiEnabled ? check(s).host+' · '+s.apiModel : '请在右上角配置厂商和密钥';
        }catch(err){status.textContent=err.message;}
        const ob=new MutationObserver(()=>{
          if(!p.isConnected){ctrl?.abort();ob.disconnect();}
        });
        ob.observe($('modal'),{childList:true});
        function draw(){
          log.innerHTML=history.map(({role,content},i)=>role==='user'
            ? '<div class="askBubble">'+e(content)+'</div>'
            : '<div class="answerBubble">'+e(content)+'</div>'+bt('copyChat:'+i,'复制回答','mini')).join('');
          guide.hidden=!!history.length;
          p.classList.toggle('hasChat',!!history.length);
          log.scrollTop=log.scrollHeight;
        }
        input.onkeydown=ev=>{
          if(ev.key==='Enter' && !ev.isComposing && (ev.ctrlKey || ev.metaKey) && !ctrl){
            ev.preventDefault();send.click();
          }
        };
        bind(p,async(a,b)=>{
          if(a==='close'){ctrl?.abort();return;}
          if(a.startsWith('copyChat:'))return U.copy(history[+a.split(':')[1]].content);
          if(ctrl){
            if(a==='chatSend'){stopped=true;ctrl.abort();}
            return;
          }
          if(a==='resetChat'){
            history.length=0;input.value='';draw();status.textContent='已清空对话';return;
          }
          if(a==='toWriter'){
            const raw=input.value.trim();
            close();
            if(!raw)return Router.go('#/write');
            return Writer.fromAssistant(raw);
          }
          if(a==='prompt'){
            input.value=b.dataset.question;input.focus();return;
          }
          if(a!=='chatSend')return;
          if(!s.apiEnabled){status.textContent='请在右上角配置厂商和密钥';return;}
          const question=input.value.trim();
          if(!question)return input.focus();
          const red=gxSanitize(question);
          if(red.hits && red.text!==question){
            input.value=red.text;
            status.textContent='已遮盖可能的身份信息，请核对后再发送。';return;
          }
          ctrl=new AbortController();stopped=false;
          input.readOnly=true;send.textContent='停止';
          status.textContent=s.apiModel+' 正在回答…';
          try{
            const answer=plainChat(await call(s,question,ctrl,false,false,history.slice(-12)),question);
            if(!p.isConnected || ctrl.signal.aborted)return;
            history.push({role:'user',content:question},{role:'assistant',content:answer});
            input.value='';input.placeholder='继续追问，或提出新问题…';
            draw();
            status.textContent=s.apiModel+' · 可继续追问';
          }catch(err){
            status.textContent=stopped?'已停止，问题已保留':err.message;
          }finally{
            ctrl=null;input.readOnly=false;send.textContent='发送';
          }
        });
      },
    );
  }
  async function parseCase(raw, meta, ctrl, settings) {
    const local=Legacy.parseCaseText(raw);
    const input=ChartCoach.redact(raw,{...meta,name:local.base.name||meta.name});
    const rule=Legacy.AI_SYS_PARSE.replace('三甲医院心内科住院总医师','跨科室病历资料整理助手')
      .replace('姓名、床号等身份信息照实提取；资料中没有姓名则留空。','姓名、床号等身份信息留空；仅诊断栏目明确写出的诊断可入 dx，病史和鉴别项不可转入。');
    const reply=await call(settings,rule+'\n【资料原文】\n'+input,ctrl,false,'parse');
      const j=Legacy.pcFirstJson(reply);
      if(!j || (j.dx!=null&&!Array.isArray(j.dx)) || (j.other!=null&&!Array.isArray(j.other)))
        throw Error('解析格式错误，保留本地结果');
      const ai=Legacy.pcNormalizeAI(j);
      ai.base.name='';
      // 旧解析器会把包含“高血压”等词的未分类句子自动挪到诊断，禁止这样提升。
      ai.dx=(j.dx||[]).filter(v=>typeof v==='string' && v.trim() && raw.includes(v.trim()));
      ai.other=(j.other||[]).filter(v=>typeof v==='string'&&v.trim());
      if(!Legacy.pcRows(ai).length)throw Error('没有可回填的内容，已保留本地结果');
      const explicitDx=ai.dx.slice();
      const merged=Legacy.pcMergeParse(ai,local);
      merged.other=Array.from(new Set([...local.other,...ai.other]));
      merged.base.name=local.base.name;
      merged.explicitDx=explicitDx;
      return merged;
  }
  return { open, review, documents, suggest, call, style, check, parseCase };
})();
