import threading,requests,os,time,random,io
from pathlib import Path

from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def translate_path(self,path):
  if path=='/members.js':return str(Path('members.demo.js').resolve())
  return super().translate_path('/public'+path)
srv=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
root='http://127.0.0.1:'+str(srv.server_port)+'/'
with sync_playwright() as w:
 b=w.chromium.launch(channel='chrome',headless=True)
 def signup(name,width):
  p=b.new_page(viewport={'width':width,'height':880});p.set_default_timeout(12000)
  p.on('pageerror',lambda e:print('ERROR',e,flush=True));p.on('console',lambda m:print(m.text[:130]) if m.type=='error' else None)
  p.route('https://**/*',lambda route:route.fulfill(status=200,content_type='application/json',body='{}'));p.goto(root+'#profile');p.wait_for_selector('[data-v=new]')
  email='club'+str(random.randrange(1000000000))+'@example.test'
  p.click('[data-v=new]');p.fill('[name=email]',email);p.fill('[name=password]','Demo-Testing-Only123');p.click('form .btn')
  p.wait_for_selector('[data-cmd=verified]')
  for i in range(20):
   codes=requests.get('http://127.0.0.1:9197/emulator/v1/projects/demo-kinoclub/oobCodes').json().get('oobCodes',[])
   code=next((x for x in codes if x['email']==email),None)
   if code:break
   time.sleep(.15)
  r=requests.post('http://127.0.0.1:9197/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key',json={'oobCode':code['oobCode']});print('email verification',r.status_code)
  p.click('[data-cmd=verified]');p.fill('[name=nick]',name);assert p.input_value('[name=access]')=='public';p.click('form .btn');p.wait_for_selector('.who');return p
 def work(p):
  p.goto(root+'#films');p.fill('#query','Интерстеллар');p.click('#cards .film');p.wait_for_selector('[data-cmd=rate]');p.click('[data-cmd=rate][data-v="9"]');p.wait_for_selector('.half.gold[data-v="9"]')
  p.click('[data-cmd=toggle][data-v=views]');p.wait_for_selector('[data-cmd=repeat]')
 p=signup('Тест Анна',1440);work(p);p.click('[data-cmd=visit]');p.wait_for_selector('[data-cmd=visit].on')
 p.fill('#thread textarea','Хороший фильм!');p.click('#thread form button');p.wait_for_selector('article .post');p.keyboard.press('Escape');p.click('#profileLink');p.wait_for_selector('.numbers');print(p.inner_text('.numbers'))
 q=signup('Тест Иван',390);work(q);q.click('[data-cmd=like]');q.wait_for_selector('[data-cmd=unlike]');q.click('#thread summary');q.fill('#thread details textarea','Тоже понравилось');q.click('#thread details form button');q.wait_for_selector('#thread details .post',state='attached')
 q.keyboard.press('Escape');q.click('#profileLink');q.click('[data-v=people]');q.click('.person:has-text("Тест Анна") [data-cmd=invite]');q.wait_for_selector('[data-cmd=unlink]')
 p.click('[data-v=people]');p.wait_for_selector('.person');assert '100%' in p.inner_text('#personal');p.click('[data-v=friends]');p.click('.person:has-text("Тест Иван") [data-cmd=accept]');p.wait_for_selector('text=Удалить из друзей')
 p.click('[data-v=settings]');p.select_option('[name=access]','private');p.click('form .btn');p.wait_for_selector('.numbers')
 q.click('[data-v=people]');q.wait_for_selector('#personal h2');assert 'Тест Анна' not in q.inner_text('#personal')
 q.click('[data-v=mine]')
 q.goto(root+'#films');q.fill('#query','');q.select_option('#club','Книжный клуб');q.locator('#cards .film').first.click();q.click('#actions [data-v="views"]');q.wait_for_selector('[data-cmd=repeat]');q.keyboard.press('Escape');q.click('#profileLink');q.wait_for_selector('.numbers');assert '1\nПрочитано' in q.inner_text('.numbers')
 q.click('[data-v=settings]')
 with q.expect_download() as info:q.click('[data-cmd=export]')
 assert info.value.suggested_filename=='etv-profile.json'
 q.click('[data-v=mine]')
 p.reload();p.wait_for_selector('.numbers');print('reload',p.inner_text('.numbers'));assert '4,5' in p.inner_text('.numbers')
 for tab in [q,p]:
  tab.click('[data-v=settings]');tab.on('dialog',lambda d:d.accept());tab.click('[data-cmd=erase]');tab.wait_for_selector('[data-v=new]')
 print('Two-user checks passed')
 b.close()
