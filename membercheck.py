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
 def signup(name,width,email=None):
  p=b.new_page(viewport={'width':width,'height':880});p.set_default_timeout(12000)
  p.on('pageerror',lambda e:print('ERROR',e,flush=True));p.on('console',lambda m:print(m.text[:130]) if m.type=='error' else None)
  p.route('https://**/*',lambda route:route.fulfill(status=200,content_type='application/json',body='{}'));p.goto(root+'#profile');p.wait_for_selector('[data-v=new]')
  email=email or 'club'+str(random.randrange(1000000000))+'@example.test'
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
  for step,score in [('-1','8'),('1','9')]:
   selector='#actions [data-cmd=adjust][data-v="'+step+'"]'
   p.focus(selector);p.keyboard.press('Enter')
   p.wait_for_selector('.half[aria-pressed=true][data-v="'+score+'"]')
   assert p.evaluate('s=>document.activeElement.matches(s)',selector)
  if p.get_attribute('#actions [data-v=views]','aria-pressed')=='true':p.click('[data-cmd=toggle][data-v=views]');p.wait_for_selector('[data-cmd=repeat]',state='detached')
  p.click('#actions [data-v=wish]');p.wait_for_selector('#actions [data-v=wish].on')
  p.click('[data-cmd=toggle][data-v=views]');p.wait_for_selector('[data-cmd=repeat]')
  assert p.get_attribute('#actions [data-v=wish]','aria-pressed')=='false'
 def sync_check(p,email):
  other=b.new_page(viewport={'width':390,'height':850});other.set_default_timeout(12000)
  other.route('https://**/*',lambda route:route.fulfill(status=200,content_type='application/json',body='{}'))
  other.goto(root+'#films');other.fill('#query','Гость')
  def login():
   other.goto(root+'#profile');other.fill('[name=email]',email);other.fill('[name=password]','Demo-Testing-Only123')
   other.click('form .btn');other.wait_for_selector('.who')
  login()
  other.focus('[data-v=library]');other.keyboard.press('Enter');other.wait_for_selector('#inClub')
  assert other.evaluate("document.activeElement.dataset.v==='library'")
  other.click('[data-v=mine]')
  p.goto(root+'#films');other.goto(root+'#films')
  p.fill('#query','Интерстеллар');p.select_option('#sort','title')
  other.wait_for_function("document.querySelector('#query').value==='Интерстеллар' && document.querySelector('#sort').value==='title'")
  other.click('#filterToggle');other.click('[data-site=reset]');p.wait_for_function("document.querySelector('#query').value===''")
  p.goto(root+'#stats');p.select_option('#period',index=1);p.click('#tabs [data-num="3"]')
  other.goto(root+'#photos');other.fill('#albumSearch','клуб');other.select_option('#order','old')
  p.wait_for_function("document.querySelector('#albumSearch').value==='клуб' && document.querySelector('#order').value==='old'")
  other.goto(root+'#stats');other.wait_for_selector('#tabs .active[data-num="3"]')
  assert other.input_value('#period')==p.input_value('#period')
  for device in [p,other]:
   device.goto(root+'#profile');device.click('[data-v=library]')
  p.click('#personal [data-v=readLater]');p.select_option('#inClub','Книжный клуб')
  other.wait_for_function("document.querySelector('#inClub')?.value==='Книжный клуб'")
  other.wait_for_selector('#personal [data-v=readLater].on')
  other.click('[data-v=settings]');other.click('[data-cmd=logout]');other.wait_for_selector('[data-v=new]')
  assert other.input_value('#query')=='Гость' and other.input_value('#albumSearch')==''
  login();other.wait_for_selector('#personal [data-v=readLater].on')
  assert other.input_value('#inClub')=='Книжный клуб' and other.input_value('#albumSearch')=='клуб'
  other.close();p.click('[data-v=mine]');print('Cross-device preferences passed')
 email='sync'+str(random.randrange(1000000000))+'@example.test'
 p=signup('Тест Анна',1440,email)
 assert p.is_visible('.welcome') and not p.locator('.numbers,.faces,.who small').count()
 sync_check(p,email)
 p.goto(root+'#films');p.fill('#query','Седьмая печать')
 ticket=p.locator('#cards .ticket[aria-haspopup]').first
 ticket.click();p.wait_for_selector('#visitDates')
 first=p.locator('#visitDates .visitItem').first
 first.click();p.wait_for_selector('#visitDates .on')
 assert ticket.get_attribute('aria-pressed')=='true'
 first.click();p.wait_for_selector('#visitDates .on',state='detached');p.keyboard.press('Escape')
 p.fill('#query','Интерстеллар');p.click('#cards .ticket');p.wait_for_selector('#cards .ticket[aria-pressed=true]')
 p.wait_for_selector('#cards [data-mark=views][aria-pressed=true]');assert not p.is_visible('#detail')
 work(p);p.wait_for_selector('#actions [data-cmd=visit].on')
 p.fill('#thread textarea','Хороший фильм!');p.click('#actions [data-v=favorite]');p.wait_for_selector('#actions [data-v=favorite].on');assert p.input_value('#thread textarea')=='Хороший фильм!';p.click('#thread form button');p.wait_for_selector('article .post');p.keyboard.press('Escape');p.click('#profileLink');p.wait_for_selector('.numbers');print(p.inner_text('.numbers'))
 p.wait_for_selector('#forYou .film');assert 'Интерстеллар' in p.inner_text('#personal section:first-of-type')
 assert 'Интерстеллар' not in p.inner_text('#forYou')
 for i,field in enumerate(['views','books','time','score','visits']):
  p.locator('.numbers button').nth(i).click();p.wait_for_selector('#personal .on[data-v='+field+']')
  if field!='books':assert 'Интерстеллар' in p.inner_text('#personal')
  if field=='visits':
   p.click('#personal .filmOpen');p.wait_for_selector('#actions [data-cmd=visit].on');p.keyboard.press('Escape')
  p.click('[data-v=mine]')
 p.click('.breakdown button[data-v="'+p.evaluate("films.find(f=>f.title==='Интерстеллар').club")+'"]')
 assert p.input_value('#inClub') and 'Интерстеллар' in p.inner_text('#personal')
 p.click('#personal [data-v=favorite]')
 original=p.wait_for_selector('#personal .film')
 p.click('#personal [data-mark=wish]');p.wait_for_selector('#personal [data-mark=wish][aria-pressed=true]')
 assert original.evaluate('node=>node.isConnected && !node.getAnimations().length')
 p.click('#personal [data-v=wish]');p.wait_for_selector('#personal [data-mark=views][aria-pressed=true]')
 p.click('#personal [data-mark=wish]');p.wait_for_selector('#personal .film',state='detached');p.click('[data-v=mine]')
 q=signup('Тест Иван',390);work(q);q.click('[data-cmd=like]');q.wait_for_selector('[data-cmd=unlike]');q.click('#thread summary');q.fill('#thread details textarea','Тоже понравилось');q.click('#thread details form button');q.wait_for_selector('#thread details .post',state='attached')
 q.keyboard.press('Escape');q.click('#profileLink');q.click('[data-v=community]');q.click('.person:has-text("Тест Анна") [data-cmd=invite]');q.wait_for_selector('[data-cmd=unlink]')
 p.click('[data-v=community]');p.wait_for_selector('.person');assert '100%' in p.inner_text('#personal');p.click('[data-v=requests]');p.click('.person:has-text("Тест Иван") [data-cmd=accept]');p.wait_for_selector('text=Удалить из друзей')
 p.click('[data-v=settings]');p.select_option('[name=access]','private');p.click('form .btn');p.wait_for_selector('.numbers')
 q.click('[data-v=people]');q.wait_for_selector('#personal h2');assert 'Тест Анна' not in q.inner_text('#personal')
 q.click('[data-v=mine]')
 q.goto(root+'#films');q.fill('#query','');q.click('#filterToggle');q.select_option('#club','Книжный клуб');book=q.locator('#cards .film').first
 book.locator('[data-mark=wish]').click();book.locator('[data-mark=wish][aria-pressed=true]').wait_for()
 book.evaluate("(node)=>node.querySelectorAll('[data-mark=views],[data-mark=favorite]').forEach(b=>b.click())")
 book.locator('[data-mark=views][aria-pressed=true]').wait_for();book.locator('[data-mark=wish][aria-pressed=false]').wait_for();book.locator('[data-mark=favorite][aria-pressed=true]').wait_for()
 assert not q.is_visible('#detail')
 book.locator('.filmOpen').click();q.wait_for_selector('#actions [data-v=favorite].on');q.wait_for_selector('[data-cmd=repeat]');q.keyboard.press('Escape');q.click('#profileLink');q.wait_for_selector('.numbers');assert '1\nПрочитано' in q.inner_text('.numbers')
 q.reload();q.wait_for_selector('.numbers');q.click('.numbers [data-v=books]');q.wait_for_selector('#personal [data-mark=favorite][aria-pressed=true]')
 q.select_option('#inClub','Книжный клуб');q.reload();q.wait_for_selector('#personal .on[data-v=books]')
 assert q.input_value('#inClub')=='Книжный клуб' and q.locator('#personal .film').count()==1
 q.click('#personal [data-v=readLater]');assert not q.locator('#personal .film').count()
 q.click('#personal [data-v=favorite]');q.wait_for_selector('#personal .coverbook')
 q.click('[data-v=settings]');assert not q.locator('[name=avatar]').count()
 with q.expect_download() as info:q.click('[data-cmd=export]')
 assert info.value.suggested_filename=='etv-profile.json'
 q.click('[data-v=mine]')
 p.reload();p.wait_for_selector('.numbers');print('reload',p.inner_text('.numbers'));assert '4,5' in p.inner_text('.numbers');assert 'Интерстеллар' in p.inner_text('#personal section:first-of-type')
 for tab in [q,p]:
  tab.click('[data-v=settings]');tab.on('dialog',lambda d:d.accept());tab.click('[data-cmd=erase]');tab.wait_for_selector('[data-v=new]')
 print('Two-user checks passed')
 b.close()
