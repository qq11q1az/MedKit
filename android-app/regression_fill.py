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
 assert len(requests)==2 and '测试甲' not in str(requests) and 'B19' not in str(requests)
 assert '【同病种文风示例开始' in requests[1]['messages'][-1]['content']
 assert not p.locator('#request').count()
 assert '双下肢无水肿' not in p.input_value('[data-doc]')
 click('entry');click('review');p.click('[data-act=ok]')
 assert p.input_value('[data-field="主诉"]')=='咳嗽三天'
 p.fill('[data-field="主诉"]','咳嗽3日')
 click('ai');p.wait_for_selector('[data-do=use]')
 t=requests[-1]['messages'][-1]['content']
 assert all(x in t for x in ['主诉：咳嗽3日','现病史：入院前体温38.1℃',raw.split('\n')[3]]) and '测试甲' not in t and 'B19' not in t
 p.locator('[data-exam]').last.check()
 click('use');p.wait_for_selector('[data-doc]')
 assert '双下肢无水肿。' in p.input_value('[data-doc]') and '腹部无压痛。' not in p.input_value('[data-doc]')
 click('entry');click('expand');p.fill('#raw','主诉：新资料');click('review');p.click('[data-act=ok]')
 assert '咳嗽' not in p.input_value('[data-field="主诉"]')
 assert not errors and len(requests)==4
 print('persistent key + one-click smart fill PASS')
