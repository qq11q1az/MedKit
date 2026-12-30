from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys,re
root=Path(__file__).resolve().parent
url=(next(root.parent.glob('*V11.0*.html')) if '--demo' in sys.argv else root/'assets/www/index.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge',headless=True)
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(8000)
 p.on('pageerror',lambda e:print('PAGE ERROR',e))
 requests=[]
 queue=[]
 reply='OK'
 def mock(route):
  if '资料提取助手' in route.request.post_data_json['messages'][0]['content']:
   route.fulfill(json={'choices':[{'message':{'content':'{"other":["模拟回填"]}'},'finish_reason':'stop'}]})
   return
  requests.append(route.request.post_data_json)
  content,reason=queue.pop(0) if queue else (reply,'stop')
  if content=='auto':
   headings=re.search(r'^小节：(.*)',requests[-1]['messages'][-1]['content'],re.M)[1]
   content='\n'.join('## '+h+'\n测试正文' for h in headings.split(','))+'\n未行检查，999 mg'
  route.fulfill(json={'choices':[{'message':{'content':content},'finish_reason':reason}]})
 p.route('https://api.deepseek.com/**',mock)
 def go(k):p.evaluate('k=>location.hash="#/"+k',k)
 def click(k):p.click('[data-do="'+k+'"]')
 p.goto(url+'#/hub')
 p.fill('#hubQ','zzzxxx000999')
 p.press('#hubQ','Enter')
 p.wait_for_function("document.querySelector('#hits').hidden && !document.querySelector('#board').hidden")
 assert p.is_hidden('#hits') and p.is_visible('#board')
 assert not p.locator('#hits section,#hits button').count()
 p.fill('#hubQ','阿莫西林')
 p.wait_for_selector('#hits section')
 print('search',p.inner_text('#hits')[:120])
 assert '共 0 条' not in p.inner_text('#hits')
 p.evaluate('''localStorage.setItem('g7.config',JSON.stringify({apiVendor:'deepseek',apiModel:'deepseek-reasoner'}))''')
 p.reload()
 go('settings')
 assert p.input_value('#models')=='deepseek-flash' and p.is_enabled('#models')
 assert p.evaluate('Store.get().apiModel')=='deepseek-flash'
 p.fill('#ak','mock-key')
 assert p.evaluate('Store.get().apiEnabled')
 assert not p.locator('#aiOn').count() and p.is_hidden('#ep')
 assert p.inner_text('#message')=='已启用 · 未测试'
 click('test')
 p.wait_for_selector('#message:has-text("已接通")')
 assert p.get_attribute('#message','data-state')=='ok'
 assert p.locator('#message').evaluate('el=>getComputedStyle(el).color')=='rgb(8, 99, 58)'
 click('tab:1');click('tab:0')
 assert '已接通' in p.inner_text('#message')
 assert requests[-1]['model']=='deepseek-flash'
 p.select_option('#models','deepseek-v4-pro')
 assert '已接通' not in p.inner_text('#message')
 p.reload()
 p.wait_for_selector('#models')
 assert p.input_value('#models')=='deepseek-v4-pro'
 p.fill('#ak','mock-key')
 click('test')
 p.wait_for_selector('#message:has-text("已接通")')
 assert requests[-1]['model']=='deepseek-v4-pro'
 p.select_option('#vendor','qwen')
 assert p.is_enabled('#models')
 p.select_option('#vendor','deepseek')
 assert p.is_enabled('#models') and p.input_value('#models')=='deepseek-flash'
 p.fill('#ak','mock-key')
 assert '已接通' not in p.inner_text('#message')
 reply='wrong'
 click('test')
 p.wait_for_selector('#message:has-text("测试失败")')
 assert p.input_value('#models')=='deepseek-flash'
 reply='OK'
 click('test')
 p.wait_for_selector('#message:has-text("已接通")')
 assert p.evaluate("JSON.parse(localStorage.getItem('g7.config')).apiKey==='mock-key'")
 print('settings OK')
 go('hub')
 click('ai')
 reply='## **示例回答：心排血量。**'
 p.fill('#ask','什么是心排血量？')
 click('chatSend')
 p.wait_for_selector('#chatLog .answerBubble')
 assert not p.locator('#request').count()
 assert len(requests[-1]['messages'])==2 and '通用 AI 助手' in requests[-1]['messages'][0]['content']
 assert requests[-1]['messages'][1]['content']=='什么是心排血量？'
 reply='第二轮回答'
 p.fill('#ask','用英语怎么说？')
 click('chatSend')
 p.wait_for_selector('#chatLog:has-text("第二轮回答")')
 assert len(requests[-1]['messages'])==4 and requests[-1]['messages'][2]['content']=='示例回答：心排血量。'
 click('resetChat')
 p.fill('#ask','帮我制定阅读计划')
 click('chatSend')
 p.wait_for_selector('#chatLog .answerBubble')
 assert len(requests[-1]['messages'])==2
 p.fill('#ask','姓名：测试患者')
 click('chatSend')
 p.wait_for_selector('#chatStatus:has-text("已遮盖")')
 assert len(requests)==7 and '测试患者' not in p.input_value('#ask')
 del requests[4:]
 print('direct chat, follow-up, reset, privacy PASS')
 p.fill('#ask','主诉：模拟头痛')
 click('toWriter')
 click('next')
 assert p.input_value('#raw')=='主诉：模拟头痛'
 p.fill('#raw','')
 assert len(requests)==4
 click('review')
 p.fill('[data-meta=name]','测试甲');p.fill('[data-meta=bed]','B08')
 assert p.locator('[data-meta]').count()==3
 p.fill('[data-meta=gender]','女')
 assert p.locator('[data-history]:checked').count()==0
 p.get_by_text('已问诊的阴性病史',exact=False).click()
 p.check('[data-history=family][value=冠心病]')
 p.check('[data-history=family][value=高血压]')
 click('make')
 p.wait_for_selector('[data-doc]')
 doc=p.input_value('[data-doc]')
 print('offline',doc[:160])
 assert '否认冠心病、高血压家族史。' in doc and '待补充' not in doc
 assert '否认冠心病、高血压病史' not in doc
 assert '需核对项' in p.locator('#qc0').text_content()
 assert '测试甲' in doc and 'B08' in doc and len(requests)==4
 click('finish');click('commit')
 p.wait_for_function('G.db().records.length===1')
 go('write')
 p.select_option('#tpl','dx:糖尿病与高血压')
 click('next')
 p.fill('#raw','姓名：测试乙\n床号：B09\n性别：男\n主诉：头痛3天\n现病史：昨天加重')
 p.fill('#more','按时间顺序整理')
 click('review')
 assert p.locator('[data-history]:checked').count()==0
 p.get_by_text('已问诊的阴性病史',exact=False).click()
 p.check('[data-history=past][value=冠心病]')
 queue.extend([('{}','stop'),('auto','stop'),('残缺','length'),('','stop'),('auto','stop'),('auto','stop')])
 click('ai')
 p.wait_for_selector('#reply:has-text("不完整")')
 req=requests[-1]['messages'][-1]['content']
 assert '既往史：否认冠心病病史。' in req and '家族史：否认' not in req
 assert '旧版成文规则' in req
 assert '赵某某' not in req and '通用文书' not in doc
 assert '测试乙' not in req and 'B09' not in req and '按时间顺序整理' in req
 assert '书写提示' in req and '模板要求及范文' in req and '头痛3天' in req
 assert not p.locator('[data-prompt]').count()
 for msg in ['不完整','长度限制','未返回正文']:
  if msg!='不完整':click('send')
  p.wait_for_selector('#reply:has-text("'+msg+'")')
  assert not p.locator('[data-do=use]').count()
  assert not p.evaluate('Object.keys(G.db().draft.docs).length')
 assert p.locator('#preview > details').count()==1
 assert '以下数值' in p.inner_text('#preview')
 assert '资料缺失不等同' in p.inner_text('#preview')
 click('send');click('use')
 p.wait_for_selector('[data-doc]')
 assert p.locator('[data-doc]').count()==3 and '测试正文' in p.input_value('[data-doc="0"]')
 assert '测试乙' in p.input_value('[data-doc="0"]') and 'B09' in p.input_value('[data-doc="0"]')
 assert all(r['model']=='deepseek-flash' and r['thinking']['type']=='disabled' for r in requests[4:])
 assert len(requests)==10 and requests[4]['messages'][-1]['content']==req.strip()
 assert requests[6]==requests[7]==requests[8]
 assert not any('测试乙' in str(r) or 'B09' in str(r) for r in requests)
 print('truncation, empty output and retry PASS')
 click('entry');click('all')
 click('review')
 p.wait_for_selector('#modal button')
 queue.extend([('auto','stop')]*9)
 p.click('[data-act=ok]');click('ai')
 p.wait_for_selector('[data-do=use]',timeout=10000)
 assert all('尚未行相关检查' not in str(f) and '近期无新增检查结果' not in str(f) for f in requests[-9:])
 assert p.locator('#preview > details').count()==9
 click('use')
 p.wait_for_selector('[data-doc]',timeout=8000)
 assert p.locator('[data-doc]').count()==9
 assert len(requests)==19
 click('finish');click('commit')
 p.wait_for_function('G.db().records.length===2')
 p.reload()
 p.wait_for_function('Object.keys(G.db().records[0].docs).length===9')
 print('9 docs regenerated and archived PASS')
 go('settings')
 p.fill('#ak','mock-key')
 go('course')
 p.fill('#raw','今日症状无变化')
 queue.append(('auto','stop'))
 click('review');click('ai');click('use')
 p.wait_for_selector('[data-doc]')
 assert '测试正文' in p.input_value('[data-doc]')
 print('course PASS')
 go('write')
 click('dx')
 p.fill('#dxq','不稳定型心绞痛')
 p.locator('#dxlist button').first.click()
 click('next')
 click('none')
 p.check('input[value=first]')
 p.fill('#raw','姓名：测试丙\n床号：A17\n性别：男\n年龄：62岁\n记录时间：2026-12-30 15:51\n主诉：反复活动后胸痛3个月，加重1周\n辅助检查：心电图ST-T改变，肌钙蛋白阴性，LDL-C升高，前降支中段狭窄约70%。')
 fixture='''# 首次病程记录
## 记录时间
2026-12-30 15:51
## 病例特点
1. 男，62岁。
2. 反复活动后胸痛3个月，加重1周。
3. 心电图ST-T改变。
4. 肌钙蛋白阴性。
职业：未提供。
（注：心绞痛加拿大心血管病学会分级、高血压分级与危险分层、糖尿病并发症情况原文未提供，暂不构成定论。）
既往无明确心肌梗死、血运重建史（原文未提供，需核实）。
既往高血压10年，既往无明确心肌梗死、血运重建史（原文未提供，需核实）。
胸痛，为本次就诊核心问题。
否认药物过敏史。检查结果待回报。
## 初步诊断
原文未明确，待核实。
## 诊断依据
1. 病史：测试
2. 主诉：测试
3. 症状：测试
4. 体征：测试
5. 辅助检查：前降支中段狭窄约70%。
## 鉴别诊断
1. 测试甲
2. 测试乙
3. 测试丙
4. 测试丁
5. 测试戊
## 诊疗计划
拟讨论（待医师确认）：测试
## 签名与审签
记录医师：
主治医师审签：
**需核对项**（下列内容请核实）
· 核对危险分层资料。'''
 queue.extend([(fixture.replace('## 诊断依据','## 拟诊讨论'),'stop'),(fixture,'stop')])
 click('review');click('ai')
 p.wait_for_selector('#reply:has-text("缺少：诊断依据")')
 first=requests[-1]['messages'][-1]['content']
 assert '将口语转换' in requests[-1]['messages'][0]['content']
 assert '小节：记录时间,病例特点,初步诊断,诊断依据,鉴别诊断,诊疗计划,签名与审签\n' in first
 assert '食管痉挛' in first and '抗栓管理' in first and '【计划维度】' in first
 assert '记录时间：2026-12-30 15:51' in first and '缺少医嘱、处方、诊疗计划' not in first

 assert not p.locator('[data-do=use]').count()
 click('send');click('use')
 p.wait_for_selector('[data-doc]')
 result=p.input_value('[data-doc]')
 assert re.search(r'记录时间\s*\n\d{4}-\d\d-\d\d \d\d:\d\d',result) and '2026-12-30 15:51' not in result.split('病例特点')[0]
 assert '5. 测试戊' in result and '核对危险分层资料' not in result
 p.get_by_text('需核对项',exact=True).click()
 assert '核对危险分层资料' in p.inner_text('#view')
 assert result.rstrip().endswith('主治医师审签：')
 assert '职业：未提供' not in result and '普通细项直接省略' in first
 assert not any(x in result for x in ['暂不构成定论','本次就诊核心问题','血运重建史','原文未提供'])
 assert all(x in result for x in ['既往高血压10年。','胸痛。','否认药物过敏史。检查结果待回报。'])
 assert '即使无既定计划也须起草' in first
 p.evaluate("()=>{U.copy=t=>window.copiedForTest=t}")
 click('docTab:1');click('quick')
 cards=p.locator('#modal section.panel')
 assert cards.count()==3
 assert '肌钙蛋白阴性' in cards.nth(0).inner_text() and '初步诊断' not in cards.nth(0).inner_text()
 assert '前降支中段狭窄' in cards.nth(1).inner_text() and '测试戊' not in cards.nth(1).inner_text()
 assert '拟讨论' in cards.nth(2).inner_text() and '记录医师' not in cards.nth(2).inner_text()
 click('copyGroup')
 copied=p.evaluate('window.copiedForTest')
 assert all(x in copied for x in ['病例特点','诊断依据','诊疗计划','前降支中段狭窄','拟讨论'])
 assert not any(x in copied for x in ['签名与审签','需核对项','鉴别诊断','初步诊断'])
 click('plain:1')
 assert p.evaluate('window.copiedForTest')==cards.nth(1).locator('p').inner_text()
 click('close');click('docTab:2')
 print('quick sections PASS')
 click('finish');click('commit')
 p.wait_for_function('G.db().records.length===3')
 assert '核对危险分层资料' in p.evaluate('G.db().records[0].firstReview')
 print('ACS first note: 7 sections, missing-section rejection, review split, archive PASS')
 p.reload()
 go('settings')
 p.wait_for_selector('#ak')
 assert p.evaluate('Store.get().apiEnabled') and p.input_value('#ak')=='mock-key'
 p.fill('#ak','')
 p.reload()
 assert not p.evaluate('Store.get().apiEnabled') and not p.input_value('#ak')
 print('PASS')
 b.close()

