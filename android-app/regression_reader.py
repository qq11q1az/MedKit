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
  t=requests[-1]['messages'][-1]['content']
  answer='{"chief":"咳嗽三天","present":"入院前体温38.1℃","dx":["社区获得性肺炎"],"other":["复查结果未回"]}'
  if '【任务】' in t:
   answer='\n'.join(h+'\n模拟正文' for h in re.search(r'^小节：(.*)',t,re.M)[1].split(','))
  route.fulfill(json={'choices':[{'finish_reason':'stop','message':{'content':answer}}]})
 p.route('https://api.deepseek.com/**',mock)
 p.goto(url+'#/settings')
 p.fill('#ak','mock-key')
 def go(k):p.evaluate('k=>location.hash="#/"+k',k)
 def click(k):p.click('[data-do="'+k+'"]')

 p.reload()
 assert p.input_value('#ak')=='mock-key' and p.evaluate('Store.get().apiEnabled')
 assert not p.locator('[data-do=vault]').count()
 go('write');click('next')
 raw='姓名：测试甲\n床号：B19\n性别：女\n咳嗽三天，入院前体温38.1℃，复查结果未回\n诊断：社区获得性肺炎'
 p.fill('#raw',raw);click('direct')
 p.wait_for_selector('[data-doc]')

 assert p.locator('.docDot.done').count()==1 and p.locator('.docDot.waiting').count()==8
 assert '核对原文及附加要求' not in p.inner_text('#view')
 for width,height in [(775,781),(360,740)]:
  p.set_viewport_size({'width':width,'height':height})
  rect=p.locator('[data-doc]').bounding_box()
  print(width,rect)
  assert rect['y']<200 and rect['width']<=width
  assert p.evaluate("document.querySelector('.docRail').scrollWidth>document.querySelector('.docRail').clientWidth")
 p.fill('[data-doc]','人工修订，必须保留')
 click('docTab:3');p.fill('#addendum','补充标记甲')
 click('docTab:2');p.fill('#addendum','仅首次标记乙')
 click('docTab:3');assert p.input_value('#addendum')=='补充标记甲'
 click('completeOne')
 p.wait_for_selector('[data-doc]')
 assert p.locator('.docDot.done').count()==2
 assert '补充标记甲' in str(requests[-1]) and '仅首次标记乙' not in str(requests[-1])
 click('docTab:2');click('completeRest')
 p.wait_for_selector('[data-doc]',timeout=18000)
 assert p.locator('.docDot.done').count()==9
 assert sum('仅首次标记乙' in str(r) for r in requests)==1
 click('docTab:1')
 assert p.input_value('[data-doc]')=='人工修订，必须保留'
 click('fix:0');p.wait_for_selector('#fixSection')
 assert not errors,errors
 print('reader: 9 tabs, isolated supplements, single + batch without overwrite PASS')
