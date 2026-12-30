# 源码测试，隔离浏览器环境，仅使用虚构资料和本地模拟接口
from pathlib import Path
from playwright.sync_api import sync_playwright
import re
url=(Path(__file__).resolve().parent/'assets/www/index.html').as_uri()
with sync_playwright() as w:
 b=w.chromium.launch(channel='msedge')
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(7000)
 errors=[]; requests=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 def mock(route):
  requests.append(route.request.post_data_json)
  route.fulfill(json={'choices':[{'finish_reason':'stop','message':{'content':'咳嗽3天。'}}]})
 p.route('https://api.deepseek.com/**',mock)
 p.goto(url+'#/settings')
 p.fill('#ak','mock-key')
 def go(k):p.evaluate('k=>location.hash="#/"+k',k)
 def click(k):p.click('[data-do="'+k+'"]')
 go('write')
 click('learn')
 p.fill('#styleExample','\n'.join(f'{i}. 示例代号唯一标记，仅用于统计书写习惯，不允许出现在模型的请求中。' for i in range(1,6)))
 click('collect')
 assert not p.evaluate("JSON.stringify(G.db()).includes('唯一标记')")
 assert p.evaluate('G.db().writingStyle.samples')==1
 p.reload();go('settings')
 p.fill('#ak','mock-key')
 go('write')
 p.wait_for_selector('#tpl')
 # 在测试环境截取请求，避免发出真实调用
 p.evaluate('''()=>{
 Assistant.parseCase=async raw=>({...Legacy.parseCaseText(raw),explicitDx:[]});
 Assistant.documents=jobs=>G.sheet('测试抓取',jobs.map(({prompt},i)=>'<textarea data-prompt id="request'+(i||'')+'">'+G.e(prompt)+'</textarea>').join(''))
 }''')
 # 逐个切换真实病种，执行生成前两次核对，检查每个请求，未发送给供应商
 stats=p.evaluate("""async ()=>{
  const tick=()=>new Promise(r=>setTimeout(r,0));
  const get=s=>document.querySelector(s);
  const act=async a=>{get('[data-do="'+a+'"]').click();await tick()};
  const input=(s,v)=>{const el=get(s);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))};
  const names=Object.keys(Data.med().tpl.tplAll.x);
  const seen=new Set();let count=0;
  for(const name of names){
    const el=get('#tpl');el.value='dx:'+name;el.dispatchEvent(new Event('change',{bubbles:true}));
    await act('next');
    if(!count)await act('all');
    input('#raw','主诉：模拟资料');
    await act('review');
    for(const [k,v] of Object.entries({name:'模拟己',bed:'B19',gender:'女'}))input('[data-meta='+k+']',v);
    await act('ai');
    const prompts=[...document.querySelectorAll('[data-prompt]')].map(el=>el.value);
    if(prompts.length!==9)throw Error(name+' '+prompts.length);
    for(const text of prompts){
      if(!text.includes(Specialties.profiles[name]) || !text.includes('【个人书写风格】') ||
        /唯一标记|模拟己|B19|必须来自心血管|来自心血管以外|抗心衰多药|冠脉造影|心内科入院/.test(text))
        throw Error(name+' prompt incorrect: '+JSON.stringify([text.includes(Specialties.profiles[name]),text.includes('【个人书写风格】'),text.match(/唯一标记|模拟己|B19|必须来自心血管|来自心血管以外|抗心衰多药|冠脉造影|心内科入院/),text.slice(190,600)]));
      count++;
    }
    if(!prompts[0].includes('专科情况')||prompts[0].includes('初步诊断,处理方案'))throw Error('sections '+name);
    seen.add(Data.med().tpl.tplAll.x[name][0]);
    await act('close');await act('before');
  }
  return [names.length,seen.size,count]
 }""")
 print('profile audit',stats,flush=True)
 assert stats==[109,28,981] and not requests
 click('learn');click('toggle')
 p.select_option('#tpl','dx:社区获得性肺炎')
 click('next');click('none');p.check('input[value=admission]')
 p.fill('#raw','主诉：咳嗽三天。')
 click('review');click('ai')
 assert '个人书写风格' not in p.input_value('#request')
 click('close');click('review');click('make')
 p.wait_for_selector('[data-doc]')
 before=p.input_value('[data-doc]')
 click('fix:0')
 p.select_option('#fixSection',label='主诉')
 p.fill('#fixNote','只处理本段')
 click('revise')
 assert '模拟己' not in p.input_value('#request')
 click('send');click('use')
 assert len(requests)==1
 print(repr(before),repr(p.input_value('[data-doc]')),errors)
 assert p.input_value('[data-doc]')==before.replace('咳嗽三天','咳嗽3天。') and '咳嗽3天。' in p.input_value('[data-doc]')
 click('undoFix:0');p.click('[data-act=ok]')
 assert p.input_value('[data-doc]')==before
 click('finish');click('commit')
 p.wait_for_function("G.db().records.length===1")
 uid=p.evaluate("G.db().records[0].uid")
 go('course')
 p.select_option('#courseDx','dx:小儿肺炎')
 p.fill('#raw','今日资料：模拟症状。')
 for kind in p.evaluate('Object.keys(WritingData.course)'):
  p.select_option('#type',kind)
  click('review');click('ai')
  prompt=p.input_value('#request')
  assert '呼吸频率及测量状态' in prompt and '冠脉造影' not in prompt and '心内科' not in prompt and '抗心衰' not in prompt,kind
  assert re.search(r'^小节：.+',prompt,re.M),kind
  click('close')
 print('19 course types PASS')
 p.select_option('#type','daily')
 p.fill('#raw','')
 p.select_option('#patient',uid)
 assert p.input_value('#courseDx')==''
 p.fill('#raw','今日资料：症状缓解')
 click('review')
 assert p.input_value('#prevDoc')==''
 p.locator('summary:has-text("引用前序文书")').click()
 p.select_option('#prevDoc','0')
 assert '咳嗽三天' in p.input_value('#prevText') and '模拟己' not in p.input_value('#prevText')
 click('ai')
 req=p.input_value('#request')
 assert '社区获得性肺炎' in req and '咳嗽三天' in req and '模拟己' not in req
 click('close')
 click('review');click('ai')
 assert '咳嗽三天' not in p.input_value('#request')
 click('close')
 click('learn');click('forget')
 assert not p.evaluate('G.db().writingStyle')
 checks=p.evaluate("ChartCoach.audit('体格检查\\n右眼 90 mmHg',['体格检查','主诉'],'左眼 70 mmHg')")
 assert all(x in str(checks) for x in ['侧别','90','缺少独立小节'])
 assert not errors,errors
 print('style / revision / prior context PASS')
 b.close()
